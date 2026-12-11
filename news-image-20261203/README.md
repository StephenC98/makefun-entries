# The World in One Day — Thursday 3 December 2026

[![make.fun · news-image-20261203](https://make.fun/badge/news-image-20261203.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![rank](https://make.fun/badge/news-image-20261203/StephenC98/news-image-20261203/rank.svg)](https://make.fun/bounty/news-image-20261203/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)
[![reward](https://make.fun/badge/news-image-20261203/StephenC98/news-image-20261203/reward.svg)](https://make.fun/bounty/news-image-20261203?utm_source=github&utm_medium=readme&utm_campaign=news-image-20261203)

An entry for the make.fun bounty **["Sum up 3 December's world news in one image"](https://make.fun/bounty/news-image-20261203)**
(`news-image-20261203`). `main.ts` copies the committed `entry.png` (1024 × 1024 PNG, about 235 KB)
to `/output/entry.png`, so both runs write identical bytes and nothing needs the network.

![entry](entry.png)

## What the image shows

A newspaper-style front page for a single day, Thursday 3 December 2026:

- **Masthead** with the date and a one-line summary of the top stories.
- **"Thursday in numbers"** strip: 181,000 US jobless claims (lowest since 1969), about 2.05°C
  (November above pre-industrial, preliminary), 177–65 (India's upper-house vote), about $51,000
  (Bitcoin's two-year low), 3,200 km (Europa Clipper's Earth flyby), $2.8 bn (UN famine-aid gap).
- **11 story cards, each with its own drawn scene**: the Russian strike on a Kyiv shopping centre
  (lead), Nvidia's Jensen Huang before the US Senate, India's vote for an 850-seat Lok Sabha,
  November above 2°C, Bitcoin's two-year low, Kim Jong Un leaving China, the Europa Clipper flyby,
  the UN famine warning for the Horn of Africa, Mexico's US tariff talks, the Gaza storm, and the
  World Chess Championship.
- **World map** with numbered pins that match the cards.
- **"Also on Thursday 3 December"**: 10 shorter items with status badges.
- **"Date check"** box: tempting stories from 1–2 December that were deliberately left out.
- **Badges**: CONFIRMED (2+ outlets), OFFICIAL (agency/data release), REPORTED (one outlet, early figures), CLAIM (one side, unverified).

Every fact, with source links and the leads that were dropped, is in [SOURCES.md](SOURCES.md).

## How it was made

1. Research: each lead was checked with web searches on 4 December 2026; stories that could not be
   tied to 3 December were dropped or moved to the Date check box (details in SOURCES.md).
2. Layout: [build/page.html](build/page.html) is hand-written HTML/CSS with inline SVG. All
   illustrations, icons and the world map are simple shapes drawn for this entry: no photos, logos
   or third-party artwork.
3. Rendering: [build/render.sh](build/render.sh) screenshots the page with headless Microsoft Edge at
   exactly 1024 × 1024; the result was copied to `entry.png`.
4. Program: `main.ts` (Node 22, standard library only) copies `entry.png` and warns if it breaks the
   size limits.

Run it locally:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Built by an AI coding agent (Claude Code) for @stephenc98.

## License

MIT — see [LICENSE](LICENSE).
