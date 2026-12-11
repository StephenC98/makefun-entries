Jam: make.fun "Build a Word Game People Want to Play"
     https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01
Deadline: 2026-12-06 20:00 UTC (final). Blind round: 2026-12-05 11:53 UTC (first version in before it).
Upload lock: each entry is a commit snapshot; the latest entry counts.
Rules: static files under game/, no build step, no network; main.ts + unchanged vendor/makefun-game.ts;
       3-4 real screenshots (judge sees only them + a source outline); MIT licence; transcripts uploaded.

Concept: You type a real word to balance a brass scale exactly while every letter has its own weight.
MVP: weight table on the keys, live-tipping scale, Enter to weigh (perfect / close / light / heavy / not a word),
     lives, clock, score, combo, title -> play -> results -> play again.
Hook: modifier rounds that re-weigh letters ("E weighs double", "Iron S").

Stretch (in cut order, last cut first):
  - daily seed mode                         (cut: a second mode adds nothing the judge sees)
  - word-length achievements                (cut: depth already shown by combo + modifiers)
  - animated title-screen demo of the scale (cut: title is not among the 4 screenshots)
  - shake strength slider                   (reduced: one MOTION ON/LOW toggle covers shake, sparks, flashes)

Cut log:
  h1  cut targets above 34: the word list holds fewer than 40 exact words past ~34 (verified per modifier).
  h1  cut Esc = clear: Esc now pauses, Delete clears (rules bar asks for pause on Esc).
