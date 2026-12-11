# Tidefire — neon sea-battle shooter: endless waves, IRONMAW boss, 5 power-ups

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/StephenC98/tidefire-sea-battle/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/StephenC98/tidefire-sea-battle/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

**Tidefire: hold the shoreline in a neon gunboat against wave after wave of warships, bombers and the IRONMAW dreadnought.**

![IRONMAW boss fight, phase 2](screenshots/1-boss.jpg)

## Features

- **Five enemy designs.** Skiffs, gunboats, U-Ray subs that dive under your shells, destroyers firing three-shell spreads, and sky bombers. Every ship that crosses the sea comes back one lane closer, so a wave you let slide gets more dangerous.
- **IRONMAW, every fifth wave.** A dreadnought boss with an armoured "WARNING: IRONMAW APPROACHING" entrance, a phase-marked health bar and three attack phases: Broadside (aimed bursts), Fan of Flame (sweeping fans you weave through) and Torpedo Wall (a spinning spiral plus torpedo walls with one gap).
- **Power-ups.** Spread Shot (five barrels), Homing Torpedoes (magenta darts that curve onto ships), Shield (absorbs one hit), +1 Hull and +1 Salvo, each with its own icon and an on-screen timer.
- **Chain scoring that rewards risk.** Consecutive hits build a chain up to x8, and a miss breaks it. Far-lane ships pay double, grazing enemy shells pays a bonus, and every wave clear pays out, with an extra bonus for a perfect wave. The game-over card shows your rank, accuracy and stats, and names what sank you.
- **Pincer waves.** From wave 6, squadrons arrive from both sides at once.
- **Built from code.** All art is drawn with canvas code and every sound is synthesised with Web Audio. There are no image, font or audio files, and the game makes no network requests.

| | |
|---|---|
| ![Wave 9](screenshots/2-battle.jpg) | ![Title](screenshots/3-title.jpg) |
| ![Game over](screenshots/4-over.jpg) | |

## Controls

| Key | Action |
|---|---|
| A / D or ← / → | steer the gunboat |
| Mouse | aim the cannon |
| Left click or Space | fire |
| Right click or Shift | tidal salvo (clears enemy fire) |
| P / Esc | pause |
| M | mute |

## Code

The game's source is in `game/src`, one job per file: `state` (run flow), `player`, `enemies`, `boss`, `waves`, `powerups`, `projectiles`, `combat`, `particles`, `sea`, `sprites`, `hud`, `render`, `audio`, `input`, `autopilot` (the attract-mode captain) and `shots` (screenshot scenes replayed from one seeded run).

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

To produce the hand-in output: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
