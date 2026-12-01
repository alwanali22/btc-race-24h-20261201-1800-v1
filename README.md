# btc-race-24h-20261201-1800-v1

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/alwanali22/btc-race-24h-20261201-1800-v1/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/alwanali22/btc-race-24h-20261201-1800-v1/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

Dip Buyer v3 — long-only dip buyer for cbBTC on 1-minute bars. It buys only after a real dip AND a real bounce, on closes only: a deep dip off the rolling 120-bar high, or a smaller dip below the slow EMA off the 30-bar high, confirmed by a close back above the 12-bar low and above the previous close. The first leg buys 45% of equity; one second leg may be added if price dips a further 0.5% under the entry. Exits bank the recovery, trail a pullback once a strong orderly uptrend extends the hold, cut a hard loss at 1.2%, or time out a stale hold after 480 bars. Take-profit 0.7% from average entry cost. A 12% portfolio drawdown halts new entries for the rest of the run.

## Validation (local grade, kit dev window, 1440 bars)

| Config | Net PnL | Trades | Win | Max DD | Fees | PnL at 2x fees |
| --- | --- | --- | --- | --- | --- | --- |
| Dip Buyer v3 (default) | +$3.83 | 5 | 0.50 | 1.15% | $1.53 | +$2.30 |

Dev gate passed (net PnL > $0, 5 trades, max drawdown within the 25% guardrail). Thin margin — a lottery ticket on the live window, which decides the prize.

## Run it

```sh
node main.ts
```

The bot speaks `agent-fun/bars-replay/v1` on stdin/stdout via the vendored `vendor/makefun-bars.ts` shim. Deterministic: closes only, no clock, no randomness, no network.

---

<sub>Entered on [make.fun](https://make.fun/?ref=96scxnkd&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
