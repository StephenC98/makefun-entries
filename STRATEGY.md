# Strategy: concentrated momentum, built for the upper tail

**This is a deliberate high-risk, high-variance strategy.** Only the top 3 of thousands of entries are paid, so a
careful bot that ends near 1.00 BTC wins nothing. This bot is tuned to maximise the *chance of an outsized score*,
and it accepts a high chance of a poor one: on most 3-day windows it backtests slightly below 1 BTC.

## How it decides

Each 15-minute line is one candle of ETH, SOL or RAY priced in BTC. The bot keeps each asset's recent closes and:

1. **Picks one asset.** Momentum = log(close now / close 7 candles ago) of the asset's BTC price. The asset with the
   highest momentum is the target; RAY (the most volatile) gets a +0.006 bonus, so it wins when signals are close.
2. **Enters all in.** When flat, it buys the target with 99% of holdings (one position, never small ones) once its
   momentum is above 2.7% *and* its close is the highest of the last 13 closes (a breakout). 99% rather than 100%
   because a "sell 100" can leave a dust unit behind that would make a later "buy 100" exceed the BTC balance and be
   rejected by the replay.
3. **Enters early no matter what.** If nothing has filled by step 9 (2¼ hours), it buys the strongest asset anyway,
   so it is exposed to big moves from the start and always has at least one filled trade.
4. **Rides the move with a trailing stop.** It holds while the trend holds and sells everything when the close
   falls 12.1% below the highest close since entry. Because the score's drawdown is measured from the equity peak,
   exiting from the position's peak caps the penalty.
5. **Rotates** (sells, then buys the new leader on a later line) when another asset's momentum beats the held
   asset's by more than 3.5%.
6. **Locks a big win and stops.** Once its estimated holdings reach 1.19 BTC it sells and stays in BTC for the rest
   of the window: score = final BTC × (1 − worst drawdown), so ending at a high point keeps the result.
7. **Keeps trades few**: at most 4 entries and a 5-candle cooldown after a stop-out, so 0.3% fees do not eat the
   upside.

Fills are tracked from the protocol alone (an order fills at the asset's next candle open), with no randomness and
no clock, so both grading runs give identical decisions. Any line it cannot read is answered with a hold.

## How it was tuned (for the tail, not the average)

`tools/ledger.ts` re-implements the RULES exactly in integers (fees floored, next-open fills, rejections, the final
close-out, drawdown from the equity peak including the 1 BTC start), and a fast float twin agrees with it to
~1e-11 BTC. `tools/backtest.ts` splits history into **244 separate 288-candle windows**: the kit's practice window
plus two years of public 15-minute ETH/SOL/RAY/BTC candles (Binance USDT pairs, quoted in BTC the same way the
replay quotes the DEX pools) used only as local backtest data. It grid-searched ~7,000 parameter sets and ranked
them by the **share of windows scoring above 1.10 BTC after the drawdown penalty**, then by the share above 1.20.
The chosen set sits in the middle of a plateau of equally good neighbours, and did as well on the first year as
on the second.

| Exact-engine result over 244 windows | |
| --- | --- |
| windows scoring > 1.10 BTC | **4.5%** (first year 4.9%, second year 4.1%) |
| windows scoring > 1.20 BTC | 0.8% |
| best window | 1.2719 |
| 90th percentile | 1.0178 |
| median | 0.9340 |
| worst window | 0.5540 |
| windows with no trade | 0 |

Expect a below-1 score most of the time. The bet is on the few windows where one asset runs hard against BTC.
