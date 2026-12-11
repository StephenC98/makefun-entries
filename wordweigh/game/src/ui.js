// Every piece of on-screen text: the HUD (score, combo, round, clock, lives), the modifier strip,
// the live readout and weight equation, the typed word tiles, the best word so far, the verdict
// banner, and the title, pause and results panels.
import { weightClass, weightEquation } from './weights.js';
import { comboMultiplier } from './scoring.js';
import { START_LIVES } from './run.js';

const $ = (id) => document.getElementById(id);

/** The HUD and play-area text. */
export function createHud() {
  const els = {
    score: $('hud-score'), combo: $('hud-combo'), streak: $('hud-streak'), time: $('hud-time'),
    lives: $('hud-lives'), round: $('hud-round'), modifier: $('modifier-strip'),
    weight: $('readout-weight'), target: $('readout-target'), status: $('readout-status'),
    word: $('word-line'), equation: $('equation'), bestWord: $('best-word'), verdict: $('verdict'),
  };
  let shownScore = 0;
  let verdictTimer = 0;

  function formatTime(s) {
    const t = Math.ceil(s);
    return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
  }

  /** Draw the numbers that change every frame. The score counts up toward the real value. */
  function update(state, dt) {
    shownScore += (state.score - shownScore) * Math.min(1, dt * 10);
    if (Math.abs(state.score - shownScore) < 1) shownScore = state.score;
    els.score.textContent = String(Math.round(shownScore));
    els.time.textContent = formatTime(state.timeLeft);
    els.time.classList.toggle('urgent', state.timeLeft <= 15 && !state.over);
    els.combo.textContent = `×${comboMultiplier(state.streak).toFixed(1)}`;
    els.combo.parentElement.classList.toggle('hot', state.streak > 0);
    els.streak.textContent = state.streak > 0 ? `combo: ${state.streak} perfect in a row` : 'perfects in a row multiply';
    els.round.textContent = String(state.round.number);
    let html = '';
    for (let i = 0; i < START_LIVES; i += 1) html += `<span class="life ${i < state.lives ? 'on' : 'off'}"></span>`;
    if (els.lives.dataset.html !== html) {
      els.lives.innerHTML = html;
      els.lives.dataset.html = html;
    }
    const best = state.bestWord;
    const bestHtml = best ? `<b>${best.word}</b> +${best.points}` : '<b>-</b> weigh a word';
    if (els.bestWord.dataset.html !== bestHtml) {
      els.bestWord.innerHTML = bestHtml;
      els.bestWord.dataset.html = bestHtml;
    }
    if (verdictTimer > 0) {
      verdictTimer -= dt;
      if (verdictTimer <= 0) els.verdict.classList.remove('show');
    }
  }

  /** Show the round's modifier, or hide the strip. */
  function setModifier(mod) {
    els.modifier.classList.toggle('show', !!mod);
    els.modifier.innerHTML = mod ? `<b>MODIFIER ROUND: ${mod.name}</b> ${mod.note}` : '';
  }

  /** The live readout: the word's weight against the target and what that means. */
  function setReadout(weight, target, typed) {
    const diff = weight - target;
    els.weight.textContent = String(weight);
    els.target.textContent = String(target);
    let tone;
    let text;
    if (!typed) [tone, text] = ['idle', `Type a word that weighs exactly ${target}`];
    else if (diff === 0) [tone, text] = ['level', 'LEVEL! Press Enter to weigh it'];
    else if (diff >= -2 && diff < 0) [tone, text] = ['near', `${-diff} light: close, but ${-diff} more is PERFECT`];
    else if (diff < 0) [tone, text] = ['under', `${-diff} more to balance`];
    else [tone, text] = ['over', `${diff} too heavy! Backspace to lighten`];
    els.status.textContent = text;
    els.status.dataset.tone = tone;
    els.weight.dataset.tone = tone;
  }

  /** The typed word as big tiles, each with its weight, and the sum written out under it. */
  function setWord(typed, table, target) {
    if (!typed) {
      els.word.innerHTML = '<span class="word-hint">start typing a word…</span>';
      els.equation.innerHTML = '<span class="tip">TIP: heavy letters Q Z X J (8-9) · light vowels A E (1) · fine-tune with S T N R L (2)</span>';
      return;
    }
    els.word.innerHTML = typed
      .split('')
      .map((ch, i) => `<span class="tile w-${weightClass(table[ch])}${i === typed.length - 1 ? ' fresh' : ''}"><b>${ch}</b><i>${table[ch]}</i></span>`)
      .join('');
    els.equation.innerHTML = `${weightEquation(typed, table)} <span class="eq-target">/ target ${target}</span>`;
  }

  /** Squash-and-stretch pop of the word tiles (a perfect balance). */
  function celebrateWord() {
    els.word.classList.remove('celebrate', 'wiggle');
    void els.word.offsetWidth;
    els.word.classList.add('celebrate');
  }

  /** Wiggle the word line (a rejected entry). */
  function shakeWord() {
    els.word.classList.remove('wiggle');
    void els.word.offsetWidth;
    els.word.classList.add('wiggle');
  }

  /** The big verdict banner: `info` from describeVerdict plus an optional detail line. */
  function showVerdict(info, detail = '', seconds = 1.8) {
    els.verdict.dataset.tone = info.tone;
    els.verdict.innerHTML = `<div class="v-title">${info.title}</div><div class="v-reason">${info.reason}</div>${detail ? `<div class="v-detail">${detail}</div>` : ''}`;
    els.verdict.classList.remove('show');
    void els.verdict.offsetWidth;
    els.verdict.classList.add('show');
    verdictTimer = seconds;
  }

  function hideVerdict() {
    els.verdict.classList.remove('show');
    verdictTimer = 0;
  }

  function resetScore(value = 0) {
    shownScore = value;
  }

  return { update, setModifier, setReadout, setWord, celebrateWord, shakeWord, showVerdict, hideVerdict, resetScore };
}

/** The title, pause and results panels. `onStart` runs when a start / play-again button is clicked. */
export function createScreens(onStart) {
  const title = $('title-screen');
  const results = $('results-screen');
  const pause = $('pause-screen');
  for (const b of document.querySelectorAll('[data-action="start"]')) {
    b.addEventListener('click', (e) => {
      e.preventDefault();
      onStart();
    });
  }

  function showTitle(best) {
    $('title-best').textContent = best.score > 0 ? `Your best: ${best.score}${best.word ? ` · best word ${best.word}` : ''}` : 'No best score yet: set one!';
    results.classList.remove('show');
    title.classList.add('show');
  }

  /** Fill and show the results panel for a finished run. */
  function showResults(state, best, isNewBest) {
    $('res-reason').textContent = state.overReason.toUpperCase();
    $('res-score').textContent = String(state.score);
    $('res-best-word').innerHTML = state.bestWord ? `${state.bestWord.word} <small>+${state.bestWord.points}</small>` : '-';
    $('res-perfects').textContent = String(state.perfects);
    $('res-combo').textContent = state.bestStreak > 0 ? `${state.bestStreak} in a row` : '-';
    $('res-rounds').textContent = String(state.rounds);
    $('res-best').textContent = isNewBest ? 'NEW BEST SCORE!' : `Best score: ${best.score}`;
    $('res-best').classList.toggle('new', isNewBest);
    title.classList.remove('show');
    results.classList.add('show');
  }

  function setPaused(on) {
    pause.classList.toggle('show', on);
  }

  function hideAll() {
    title.classList.remove('show');
    results.classList.remove('show');
    pause.classList.remove('show');
  }

  return { showTitle, showResults, setPaused, hideAll };
}
