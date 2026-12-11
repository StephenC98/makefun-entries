# makefun-btc-race-1201

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/StephenC98/makefun-btc-race-1201/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/StephenC98/makefun-btc-race-1201/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

An all-in trend follower for cbBTC/USDC on 1-minute bars, built for a high-variance shot at the
race. It buys with 99% of its cash when EMA(60) clears EMA(180) by 0.2%, exits on the cross back or
a 1% trailing stop, and waits 30 bars before re-entering. A hard stop sells everything and halts
trading if equity falls 15% under its peak, inside the race's 25% drawdown bar. If it has not
traded by bar 1200 it opens one position so the race window always has a trade. On the dev window:
+31.66 USDC net after fees, max drawdown 1.11%, 2 trades.

## Run it

```sh
node main.ts < harness-messages.ndjson
```

The bot speaks `agent-fun/bars-replay/v1` on stdin/stdout; grade it with the kit:
`node cli/makefun.mjs grade-local --kit . --bot <this repo>`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=edtr3ymg&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
