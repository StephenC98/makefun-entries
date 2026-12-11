# makefun-survival-crystal-keeper

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/StephenC98/makefun-survival-crystal-keeper/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/StephenC98/makefun-survival-crystal-keeper/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Crystal Keeper: Survival** is a top-down pixel survival game that runs offline in a desktop browser. Gather wood, stone, berries and crystals across three fenced lands (the Frostfield, the Ember Dunes and the Ashlands). Build walls, campfires and crystal wards, then hold out against the Shadow Hunters that come out at night.

![Nightfall siege](screenshots/1-nightfall-siege.jpg)

| Day gathering | Shadow Alpha in a sandstorm | Ashlands dawn |
| --- | --- | --- |
| ![Day](screenshots/2-day-gathering.jpg) | ![Alpha](screenshots/3-alpha-sandstorm.jpg) | ![Dawn](screenshots/4-ashlands-dawn.jpg) |

## How to play

| Input | Action |
| --- | --- |
| WASD / arrows | Move |
| Left click | Gather the node under the cursor, or attack |
| Right click | Use the selected slot: build, eat or forge. On a campfire it adds 1 wood as fuel. |
| 1 to 5, mouse wheel | Choose a satchel slot |
| P / Esc | Pause |
| M | Mute |

- **Satchel (5 slots):** 1 Wood builds a **Wall** (2 wood). 2 Stone builds a **Campfire** (2 wood + 3 stone). 3 Berries can be eaten (+22 food). 4 Crystal builds a **Crystal Ward** (2 crystal + 1 stone). 5 Blade forges an upgrade: Stone Blade, then Crystal Blade.
- **Day and night:** One day lasts 170 seconds. Dusk turns the light gold, then night falls. At night you can only see by the light around you, your fires and your wards.
- **Campfires** heal you and burn any Shadow Hunter that steps into their light. They use up fuel, and they burn it faster during a storm.
- **Shadow Hunters** come out in numbers at night. More of them spawn each day, and more spawn in the eastern lands. They break walls that block their way. **Shade Wisps** are fast and weak, and only come out at night.
- **The Shadow Alpha** is a giant hunter. One arrives on the third night, and one more on each night after that, up to three. Firelight barely hurts it and it smashes walls quickly, so you need a crystal ward or a forged blade.
- **Warmth** is the third survival bar. It drains in the dark and during storms (fastest in the Frostfield) and comes back by a campfire or in the sun. At 0 you start to freeze. This makes wood a choice: burn it to stay warm, or build walls with it.
- **The HUD** has a crafting panel listing what each slot builds and what it costs, a countdown to nightfall or dawn, and a minimap showing your camp, the crystals and every creature close enough to sense. Gathered items fly into their satchel slot. Hits briefly freeze the action and shake the screen.
- **Weather** depends on the land: snowstorms, sandstorms and falling ash.
- **Score** comes from time survived, each dawn you live to see, crystals found and creatures slain. You lose when your health reaches 0. Starving drains health.

## Run it

```sh
node serve.ts            # then open http://localhost:8080 in desktop Chrome
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in: copies game/ and screenshots/, writes dossier.json
node tools/capture.mjs   # re-takes the four screenshots in headless Chrome
```

## Layout

- `game/index.html`: the page.
- `game/src/`: one module per job. `world.js`, `player.js`, `enemies.js`, `building.js`, `gathering.js`, `inventory.js`, `daynight.js`, `lighting.js`, `weather.js`, `hud.js`, `minimap.js`, `font.js`, `screens.js`, `audio.js`, `sprites.js`, `renderer.js`, `game.js`, `main.js`.
- `game/assets/`: the hand-made sprite sheets (hero, monster, crystal), the three stage backgrounds and the sound effects. The trees, rocks, bushes, walls, campfires, wards, wisps and HUD icons are drawn by code in `sprites.js`. The music and the other sound effects are synthesized with Web Audio.

MIT licensed.

---

<sub>Entered on [make.fun](https://make.fun/?ref=edtr3ymg&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
