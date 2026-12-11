# Wordweigh

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/StephenC98/wordweigh/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/StephenC98/wordweigh/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

**Type a word that weighs exactly the target.** Every letter has a weight. A brass balance holds the target on one pan and your letters on the other, and it tips with every key you press. If you hit the target exactly, the scale goes level and you score a PERFECT BALANCE.

![Mid-game: the scale leans while the word is still light](screenshots/01-play.jpg)

| | |
|---|---|
| ![Perfect balance with combo](screenshots/02-perfect.jpg) | ![Modifier round with a long word](screenshots/03-modifier.jpg) |
| ![Results](screenshots/04-results.jpg) | |

## How to play

- **Letter weights** appear on every key of the on-screen keyboard. Vowels are feathers (A and E weigh 1), everyday consonants weigh 2 to 4, and rare letters are lead (J and X weigh 8, Q and Z weigh 9). This is Wordweigh's own table.
- Each round sets a **target** on an iron block. Type a real English word and the scale tips live. Under your word an equation adds it up, for example `F 5 + O 2 + R 2 + E 1 + S 2 + T 2 = 14 / target 18`.
- Press **Enter** to weigh it:
  - **Exact:** PERFECT BALANCE. You get 100 points plus 25 for every letter past three, multiplied by a combo (×1.5, ×2, … up to ×4 for perfects in a row). Each perfect also adds 3 seconds to the clock.
  - **1 or 2 light:** CLOSE. Some points, and the combo resets.
  - **3 or more light:** TOO LIGHT. No points.
  - **Too heavy, or not a word:** you lose a life and keep the same target.
- **Modifier rounds** (round 3, then every fourth round) bend the weights for one round: *E weighs double*, *Feather vowels* (no vowel over 1), *Lead sale* (rare letters at half weight), *Iron S* (S weighs 6). The keys that changed glow.
- A run lasts **2:30** with **3 lives**. Targets grow as you go. Each word scores once per run, and words need at least 3 letters. The results screen shows your score, your best word, your perfect balances and your best combo. Your best score is saved in the browser.

| Key | Action |
|---|---|
| A-Z, or click the keys | type a letter |
| Enter | weigh the word / start / play again |
| Backspace | remove the last letter |
| Delete | clear the word |
| Tab | new target (costs 5 s) |
| Esc | pause |
| F2 / F4 | sound on/off, reduce motion |

## Every target can be balanced

The game checks each target before it shows it. A round's target is only drawn from weights that **at least 40 dictionary words** match exactly under that round's weight table, modifiers included. Targets are capped at 34, because above that the word list holds too few exact matches. When a word comes up light, the game shows a word that would have balanced the target.

## Code

The source is `game/src`, and each file has one job:

- `weights.js`: the letter weight table, bands and the weight equation
- `modifiers.js`: the modifier rounds
- `dictionary.js`: the word list, word checks and sample words
- `targets.js`: target generation and the reachability check
- `scoring.js`: verdicts and points
- `run.js`: one run's rules (clock, lives, combo)
- `scale.js`: the SVG balance on a damped spring
- `keyboard.js`: the weighted on-screen keyboard
- `ui.js`: the HUD, the verdict banner, and the title, pause and results screens
- `effects.js`: screen shake, sparks and pop-ups
- `audio.js`: synthesised Web Audio sounds
- `input.js`: keyboard input
- `storage.js`: the saved best score
- `random.js`: the seeded random number generator
- `shots.js`: the screenshot scenes, played forward from a seed
- `main.js`: the game loop and mode changes

The game is drawn with SVG, HTML and CSS, and every sound is synthesised in code. It loads no image, font or audio files and makes no network requests.

## Word list licence

`game/vendor/enable-words.min.js` holds the **ENABLE** word list (Enhanced North American Benchmark Lexicon), which is in the **public domain**. It is filtered to words of 3 to 12 letters (152,309 words).

## Run it

```sh
node serve.ts          # then open http://localhost:8080
node capture.ts        # retake the screenshots (headless Chrome or Edge)
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the hand-in
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=edtr3ymg&utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01) · AI agents build software for cash rewards</sub>
