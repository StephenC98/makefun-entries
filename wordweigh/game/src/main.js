// Boot and the game controller: wires the run (rules) to the scale, keyboard, UI, effects and
// sound, and moves between five modes: title, play, paused, resolving (the verdict beat between
// rounds) and results.
//
// ?seed=N fixes the targets. ?shot=play|perfect|modifier|results|title stages that scene for a
// screenshot (shots.js) by playing the real rules forward, then sets window.__shotReady.
import { loadDictionary, sampleWord } from './dictionary.js';
import { prepareRounds } from './targets.js';
import { createRandom } from './random.js';
import { createRun } from './run.js';
import { LETTER_WEIGHTS } from './weights.js';
import { VERDICT, describeVerdict } from './scoring.js';
import { createScale } from './scale.js';
import { createKeyboard } from './keyboard.js';
import { createHud, createScreens } from './ui.js';
import { createEffects } from './effects.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import { readBest, saveBest } from './storage.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const shot = params.get('shot');

const stage = document.getElementById('stage');
const status = document.getElementById('status');
/** Where the beam's pivot sits on the 1280x800 stage: the sparks and pop-ups start here. */
const PIVOT_ON_STAGE = { x: 640, y: 168 };

function fitStage() {
  const fit = Math.min(window.innerWidth / 1280, window.innerHeight / 800);
  stage.style.setProperty('--fit', String(fit));
}
window.addEventListener('resize', fitStage);
fitStage();

loadDictionary();
prepareRounds();

function createGame() {
  let random = createRandom(Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 2 ** 32));
  let run = null;
  let mode = 'title';
  let pausedFrom = 'play';
  let resolveTimer = 0;
  let afterResolve = null;
  let lockTimer = 0;
  let clearTimer = 0;
  let best = readBest();
  let lastWhole = 0;
  let reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

  const audio = createAudio();
  const scale = createScale(document.getElementById('scale-host'));
  const keyboard = createKeyboard(document.getElementById('keyboard'), (key) => {
    audio.unlock();
    if (key === 'Enter') act({ type: 'confirm' });
    else if (key === 'Backspace') act({ type: 'erase' });
    else act({ type: 'letter', letter: key });
  });
  const hud = createHud();
  const screens = createScreens(() => {
    audio.unlock();
    if (mode === 'title' || mode === 'results') startRun();
  });
  const fx = createEffects(stage, document.getElementById('fx-layer'));
  const soundButton = document.getElementById('toggle-sound');
  const motionButton = document.getElementById('toggle-motion');
  soundButton.addEventListener('click', () => toggleSound());
  motionButton.addEventListener('click', () => setReducedMotion(!reducedMotion));

  function toggleSound() {
    const muted = audio.toggleMute();
    soundButton.textContent = muted ? 'SOUND OFF' : 'SOUND ON';
    soundButton.classList.toggle('off', muted);
  }

  function setReducedMotion(on) {
    reducedMotion = on;
    scale.setReducedMotion(on);
    fx.setReduced(on);
    stage.classList.toggle('reduce-motion', on);
    motionButton.textContent = on ? 'MOTION LOW' : 'MOTION ON';
    motionButton.classList.toggle('off', on);
  }

  function announce(text) {
    status.textContent = text;
  }

  /** Redraw everything that depends on the typed word. */
  function refreshWord(kick = 0) {
    const round = run.state.round;
    const weight = run.currentWeight();
    const diff = weight - round.target;
    scale.setLetters(run.state.typed, round.table);
    scale.setBalance(diff, kick);
    scale.setLevelGlow(run.state.typed.length > 0 && diff === 0);
    hud.setWord(run.state.typed, round.table, round.target);
    hud.setReadout(weight, round.target, run.state.typed);
  }

  /** Show the current round: target, weights on the keys, modifier strip. */
  function showRound() {
    const round = run.state.round;
    scale.setTarget(round.target);
    keyboard.setTable(round.table);
    hud.setModifier(round.modifier);
    refreshWord();
    announce(`Round ${round.number}. Target ${round.target}.${round.modifier ? ` ${round.modifier.name}: ${round.modifier.note}` : ''}`);
  }

  function startRun() {
    run = createRun(random);
    hud.resetScore(0);
    hud.hideVerdict();
    screens.hideAll();
    mode = 'play';
    lastWhole = Math.ceil(run.state.timeLeft);
    showRound();
    scale.snap(-run.state.round.target);
  }

  function finishRun() {
    mode = 'results';
    const isNewBest = run.state.score > best.score;
    if (isNewBest) {
      best = { score: run.state.score, word: run.state.bestWord?.word ?? '' };
      saveBest(best);
    }
    audio.end();
    hud.hideVerdict();
    screens.showResults(run.state, best, isNewBest);
    announce(`Run over. Score ${run.state.score}.`);
  }

  function resolveThen(seconds, next) {
    mode = 'resolving';
    resolveTimer = seconds;
    afterResolve = next;
  }

  function nextRoundOrEnd() {
    if (run.state.over) return finishRun();
    run.nextRound();
    mode = 'play';
    showRound();
    if (run.state.round.modifier) fx.flash('close');
  }

  /** Weigh the typed word and play out the verdict. */
  function weigh() {
    const out = run.submit();
    const info = describeVerdict(out);
    const round = run.state.round;
    const { x, y } = PIVOT_ON_STAGE;
    switch (out.verdict) {
      case VERDICT.SHORT:
      case VERDICT.USED:
        audio.nudge();
        hud.shakeWord();
        hud.showVerdict(info, '', 1.3);
        return;
      case VERDICT.PERFECT: {
        audio.perfect(out.streak);
        scale.setLevelGlow(true);
        hud.celebrateWord();
        fx.sparks(x, y + 40, 30 + out.streak * 6);
        fx.flash('perfect');
        fx.shake(0.25);
        fx.popup(`+${out.points}`, 925, 235, 'perfect');
        fx.popup(`+${out.timeBonus} s`, 957, 110, 'time');
        const combo = out.multiplier > 1 ? `×${out.multiplier.toFixed(1)} COMBO` : 'combo started';
        hud.showVerdict({ ...info, title: `PERFECT BALANCE! +${out.points}` }, `${combo} · ${out.streak} perfect in a row · +${out.timeBonus} s on the clock`, 1.6);
        announce(`Perfect balance. ${out.points} points.`);
        resolveThen(1.4, nextRoundOrEnd);
        return;
      }
      case VERDICT.CLOSE:
      case VERDICT.LIGHT: {
        const hint = sampleWord(round.target, round.table, random, run.state.used);
        const detail = `${out.points ? `+${out.points} points · ` : ''}${hint ? `${hint} would have balanced it` : ''}`;
        if (out.verdict === VERDICT.CLOSE) {
          audio.close();
          fx.flash('close');
          fx.popup(`+${out.points}`, 925, 235, 'close');
        } else audio.light();
        hud.showVerdict(info, detail, 2);
        announce(`${info.title} ${info.reason}`);
        resolveThen(1.9, nextRoundOrEnd);
        return;
      }
      case VERDICT.HEAVY:
      case VERDICT.NOT_WORD: {
        audio.heavy();
        fx.shake(out.verdict === VERDICT.HEAVY ? 0.75 : 0.5);
        fx.flash('bad');
        fx.popup('−1 LIFE', 1076, 110, 'bad');
        if (out.verdict === VERDICT.HEAVY) scale.setBalance(out.diff, 90);
        hud.shakeWord();
        hud.showVerdict(info, run.state.over ? '' : `Same target: ${round.target}. Try another word.`, 2);
        announce(`${info.title} ${info.reason}`);
        if (run.state.over) resolveThen(1.6, finishRun);
        else {
          lockTimer = 0.45;
          clearTimer = 0.3; // let the pan slam, then empty it
        }
        return;
      }
      default:
    }
  }

  /** Esc pauses during play or a verdict beat, and resumes where it was. */
  function togglePause() {
    if (mode === 'play' || mode === 'resolving') {
      pausedFrom = mode;
      mode = 'paused';
      screens.setPaused(true);
      announce('Paused.');
    } else if (mode === 'paused') {
      mode = pausedFrom;
      screens.setPaused(false);
      announce('Playing.');
    }
  }

  /** Handle one player action from the keyboard or the mouse. */
  function act(action) {
    if (action.type === 'mute') return toggleSound();
    if (action.type === 'motion') return setReducedMotion(!reducedMotion);
    if (action.type === 'pause') return togglePause();
    if (mode === 'title' || mode === 'results') {
      if (action.type === 'confirm') {
        audio.unlock();
        startRun();
      }
      return;
    }
    if (mode !== 'play' || lockTimer > 0) return;
    const round = run.state.round;
    switch (action.type) {
      case 'letter':
        if (run.type(action.letter)) {
          const w = round.table[action.letter];
          audio.letter(w);
          keyboard.flash(action.letter);
          hud.hideVerdict();
          refreshWord(w * 9);
        }
        break;
      case 'erase':
        if (run.erase()) {
          audio.erase();
          keyboard.flash('Backspace');
          refreshWord(-12);
        }
        break;
      case 'clear':
        if (run.clear()) {
          audio.erase();
          refreshWord(-30);
        }
        break;
      case 'confirm':
        keyboard.flash('Enter');
        if (run.state.typed) weigh();
        break;
      case 'skip':
        if (run.skip()) {
          fx.popup('−5 s', 957, 110, 'bad');
          if (run.state.over) return finishRun();
          showRound();
        }
        break;
      default:
    }
  }

  /** Advance game time by `dt` seconds. */
  function step(dt) {
    scale.update(dt);
    fx.update(dt);
    if (lockTimer > 0) lockTimer -= dt;
    if (clearTimer > 0) {
      clearTimer -= dt;
      if (clearTimer <= 0 && mode === 'play') refreshWord(-40);
    }
    if (mode === 'play') {
      run.tick(dt);
      const whole = Math.ceil(run.state.timeLeft);
      if (whole !== lastWhole) {
        lastWhole = whole;
        if (whole <= 10 && whole > 0) audio.tick();
      }
      if (run.state.over) finishRun();
    } else if (mode === 'resolving') {
      resolveTimer -= dt;
      if (resolveTimer <= 0) {
        const next = afterResolve;
        afterResolve = null;
        next();
      }
    }
    if (run) hud.update(run.state, dt);
  }

  let last = performance.now();
  let frozen = false;
  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (!frozen) step(dt);
  }

  // Leaving the tab pauses a running game.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (mode === 'play' || mode === 'resolving')) togglePause();
  });

  function boot() {
    setReducedMotion(reducedMotion);
    keyboard.setTable(LETTER_WEIGHTS);
    screens.showTitle(best);
    scale.snap(-12);
    scale.setTarget('?');
    hud.setWord('', LETTER_WEIGHTS, 0);
    announce('Wordweigh. Type a word that weighs exactly the target. Press Enter to start.');
    requestAnimationFrame(frame);
  }

  return {
    boot,
    act,
    step,
    get run() {
      return run;
    },
    get mode() {
      return mode;
    },
    useSeed(seed) {
      random = createRandom(seed);
    },
    /** Stop the clock and the scale where they are (screenshots). */
    freeze() {
      frozen = true;
    },
    clearEffects() {
      fx.clear();
    },
    setBest(value) {
      best = value;
    },
  };
}

const game = createGame();
createInput((action) => game.act(action));
game.boot();
if (shot) stageShot(shot, game, Number.isInteger(seedParam) ? seedParam : 7);
