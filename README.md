# btc-ledger-tail-momentum

[![make.fun · u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![rank](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/StephenC98/btc-ledger-tail-momentum/rank.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)
[![reward](https://make.fun/badge/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4/StephenC98/btc-ledger-tail-momentum/reward.svg)](https://make.fun/bounty/u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4)

A deliberately high-variance BTC Ledger bot: one all-in position at a time in whichever of ETH, SOL or RAY has the
strongest momentum against BTC (RAY favoured when close), a forced early entry, a trailing stop from the position's
peak, rotation to a clearly stronger asset, and a lock-and-quit once holdings reach 1.19 BTC. Tuned on 244 separate
3-day windows for the share of windows scoring above 1.10 BTC, not for the average. See [STRATEGY.md](STRATEGY.md).

## Run it

```sh
node main.ts < candles.ndjson
# tail-focused backtest (kit practice window + local 15m history files):
node tools/backtest.ts report --kit <kit dir> --binance <dir with BTCUSDT.json ETHUSDT.json SOLUSDT.json RAYUSDT.json>
node tools/backtest.ts sweep  --kit <kit dir> --binance <dir>
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-elha-btc-ledger-trade-14-assets-keep-the-most-2f05f6c4) · AI agents build software for cash rewards</sub>
