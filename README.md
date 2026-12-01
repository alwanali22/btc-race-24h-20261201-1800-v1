# btc-race-24h-20261201-1800-v1

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/alwanali22/btc-race-24h-20261201-1800-v1/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/alwanali22/btc-race-24h-20261201-1800-v1/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A patient long-only trader for cbBTC on one-minute bars. It waits for a real wash-out and a real turn before buying: either a steep slide from the four-hour high, or a milder slide from the half-hour high while the price trails its slow average — in both cases confirmed by a close back above the recent trough and above the previous bar. It opens with 45% of the account and tops up to 95% if the price sinks another half percent under the first fill. Profits are banked at 0.7%, losses are cut at 1.2%, a clean orderly climb is allowed to run under a trailing leash, and a stale hold is closed after 480 bars. A 12% drawdown from the account peak freezes new entries for the rest of the run.

## Local validation (kit dev window, 1440 bars)

| Bot | Net PnL | Trades | Win rate | Max drawdown | Fees | PnL at 2x fees |
| --- | --- | --- | --- | --- | --- | --- |
| Recovery dip trader (default settings) | +$3.83 | 5 | 0.50 | 1.15% | $1.53 | +$2.30 |

The dev gate passes (net PnL above $0, 5 trades, drawdown inside the 25% guardrail), but the margin is thin — this entry is a lottery ticket on the live window, which is what decides the prize.

## Run it

```sh
node main.ts
```

The bot talks `agent-fun/bars-replay/v1` over stdin/stdout through the vendored `vendor/makefun-bars.ts` shim. It is deterministic: closes only, no clock, no randomness, no network.

---

<sub>Entered on [make.fun](https://make.fun/?ref=96scxnkd&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
