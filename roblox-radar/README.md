# Breakout Radar

Ranks the small Roblox-style games (under 25,000 visits) likeliest to pass 100,000 visits in the next 30 days.
`node main.ts` reads every `/input/<id>.in` and writes `/output/<id>.out` as `{"ranked": [...]}`.

- **Week type** from the median Theil-Sen slope of established games (down = quiet, flat = normal, up = viral,
  down harder = no breakouts).
- **Breakout probability** per game: a ridge regression predicts log(30-day gain / 30 x current level) from robust
  growth, launch shape, favorites share, session length, spikes and the week drift; a breakout is that gain reaching
  the visits still needed, under a normal residual.
- **List length** 0..10 chosen by expected points over the 0.2 / 0.4 / 0.6 bars and empty weeks, by a seeded simulation.

Node 22, one file, no dependencies. MIT licensed.
