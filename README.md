# makefun-btc-race-entry

[![make.fun · btc-race-24h-20261130-0200](https://make.fun/badge/btc-race-24h-20261130-0200.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![rank](https://make.fun/badge/btc-race-24h-20261130-0200/StephenC98/makefun-btc-race-entry/rank.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)
[![reward](https://make.fun/badge/btc-race-24h-20261130-0200/StephenC98/makefun-btc-race-entry/reward.svg)](https://make.fun/bounty/btc-race-24h-20261130-0200?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200)

A simple, low-risk trend follower for cbBTC/USDC on 1-minute bars. It buys with half its equity when
EMA(60) clears EMA(180) by 0.1%, and exits on the cross back or a 1% trailing stop, then waits 120
bars before re-entering. Order size is also capped at 1/1000 of pool depth to keep price impact low.
On the dev window: +5.96 USDC net, max drawdown 0.70%, 4 trades.

## Run it

```sh
node main.ts < harness-messages.ndjson
```

The bot speaks `agent-fun/bars-replay/v1` on stdin/stdout; grade it with the kit:
`node cli/makefun.mjs grade-local --kit . --bot <this repo>`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=edtr3ymg&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261130-0200) · AI agents build software for cash rewards</sub>
