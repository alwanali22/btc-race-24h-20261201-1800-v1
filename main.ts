// SPDX-License-Identifier: MIT
// SPDX-License-Identifier: MIT
// Recovery dip trader — a patient long-only bot for the make.fun 24h BTC race.
//
// The trader only steps in after the market has genuinely washed out and
// already started to turn back up. It watches one-minute closes of cbBTC and
// waits for one of two setups: a steep slide from the four-hour high, or a
// milder slide from the half-hour high while the price is still trailing the
// slow average. Either way the close must climb back above the recent trough
// by more than the round-trip cost and the volatility floor allow, and it
// must print higher than the bar before it — no catching a falling knife.
// The opening slice takes 45% of the account; if the price sinks another
// half percent under the first fill, the trader tops up to 95% in total.
// Winners are banked early, losers are cut hard, a clean orderly climb is
// allowed to run with a trailing leash, and a stale flat hold is closed
// after 480 bars. After the account has given back 12% from its peak, no
// new entries are taken for the rest of the run. The whole thing is a pure
// function of closes and the account the replay reports: no clock, no chance,
// no network, nothing remembered off-chain.

import { runBars, type OrderInput } from './vendor/makefun-bars.ts';

// Every tunable lives here. The numbers are the strategy; the names are mine.
const SETTINGS = {
  fastLen: 18, // fast average length, bars
  slowLen: 120, // slow average length, bars
  minBars: 18, // closes seen before any decision
  deepDip: 0.008, // steep-slide trigger off the 120-bar high
  shallowDip: 0.0035, // mild-slide trigger off the 30-bar high
  bounceBase: 0, // flat floor for the bounce check
  bounceWindow: 12, // trough window for the bounce check, bars
  profitTarget: 0.007, // gain from average entry that banks the trade
  trailGap: 0.0025, // base pullback that ends a trailing hold
  lossLimit: 0.012, // loss from average entry that cuts the trade
  maxHold: 480, // bars before a stale, unprofitable hold is closed
  restBars: 5, // bars of quiet after an exit
  firstSlice: 0.45, // opening slice, share of equity
  fullSlice: 0.95, // total size after the top-up
  secondDrop: 0.005, // extra slide under the first fill that tops up
  trendMin: 0.001, // fast/slow gap that counts as a climb
  orderlyMin: 0.45, // straightness floor for an orderly climb
  volWeight: 1.0, // volatility multiple inside the bounce floor
  slipCap: 200, // max slippage, basis points, on every order
};

// One bar's worth of account state, as the replay reports it.
interface Snapshot {
  seq: number; // bar index, one-minute bars
  price: number; // latest close in USDC
  equity: number; // account equity in USDC
  cash: number; // free cash in USDC
  value: number; // open position value at the latest close, USDC
  cost: number; // open position cost including fees, USDC
  roundTrip: number; // estimated round-trip cost as a fraction
}

// What the trader asks for on one bar.
type Action =
  | { kind: 'buy1' | 'buy2'; amount: number }
  | { kind: 'sell' }
  | { kind: 'hold' };

class RecoveryDipTrader {
  private history: number[] = [];
  private emaFast = 0;
  private emaSlow = 0;
  private volatility = 0.0005;
  private lastClose = 0;
  private lastFast = 0;
  private fillPrice = 0;
  private fillBar = -1;
  private bestSinceEntry = 0;
  private addedSecond = false;
  private exitBar = -1e15;
  private phase = '';
  private bestEquity = 1000;
  private frozen = false;
  private inPosition = false;

  // Fold one close into the averages, the volatility gauge, and the window.
  // Call exactly once per bar, in bar order.
  observe(close: number): void {
    if (this.lastClose > 0) {
      const move = Math.abs(Math.log(close / this.lastClose));
      this.volatility = 0.95 * this.volatility + 0.05 * move;
    }
    this.lastFast = this.emaFast;
    if (this.emaFast === 0) {
      this.emaFast = close;
      this.emaSlow = close;
    } else {
      const fastAlpha = 1 - Math.exp(-1 / SETTINGS.fastLen);
      const slowAlpha = 1 - Math.exp(-1 / SETTINGS.slowLen);
      this.emaFast += fastAlpha * (close - this.emaFast);
      this.emaSlow += slowAlpha * (close - this.emaSlow);
    }
    this.lastClose = close;
    this.history.push(close);
    if (this.history.length > 120) this.history.shift();
  }

  // Remember what a fresh buy actually filled at, so the top-up keys off
  // the real fill instead of an assumed price.
  recordFill(price: number): void {
    this.fillPrice = price;
  }

  // The highest close of the last n bars in the window.
  private peakOver(n: number): number {
    let top = 0;
    for (const p of this.history.slice(-n)) {
      if (p > top) top = p;
    }
    return top;
  }

  // The lowest close of the last n bars in the window.
  private troughOver(n: number): number {
    let bottom = Infinity;
    for (const p of this.history.slice(-n)) {
      if (p < bottom) bottom = p;
    }
    return bottom;
  }

  // Straightness of the last hour: net travel over total distance walked.
  // A clean climb scores near 1; chop scores near 0.
  private straightness(close: number): number {
    const rows = this.history.slice(-60);
    if (rows.length < 2) return 0;
    let walked = 0;
    for (let i = 1; i < rows.length; i++) {
      walked += Math.abs(rows[i] - rows[i - 1]);
    }
    return walked > 0 ? Math.abs(close - rows[0]) / walked : 0;
  }

  // A climb counts when the fast average sits far enough above the slow one,
  // the price sits above the fast average, the fast average itself is rising,
  // and the path there was orderly rather than choppy.
  private isClimbing(close: number): boolean {
    const drift = this.emaSlow > 0 ? this.emaFast / this.emaSlow - 1 : 0;
    return (
      drift > SETTINGS.trendMin &&
      close > this.emaFast &&
      this.emaFast > this.lastFast &&
      this.straightness(close) > SETTINGS.orderlyMin
    );
  }

  // Entry check, flat only: one of the two dip setups, plus a confirmed
  // bounce and an uptick on the close.
  private entryOk(s: Snapshot): boolean {
    const price = s.price;
    const deepFloor = Math.max(
      SETTINGS.deepDip,
      s.roundTrip * 1.2,
      3 * this.volatility,
    );
    const shallowFloor = Math.max(
      SETTINGS.shallowDip,
      s.roundTrip * 1.2,
      3 * this.volatility,
    );
    const washedOut = 1 - price / this.peakOver(120) > deepFloor;
    const softDip =
      price < this.emaSlow && 1 - price / this.peakOver(30) > shallowFloor;
    if (!washedOut && !softDip) return false;
    const bounceNeed = Math.max(
      SETTINGS.bounceBase,
      SETTINGS.volWeight * this.volatility,
      0.5 * s.roundTrip,
    );
    const floor = this.troughOver(SETTINGS.bounceWindow);
    const prior =
      this.history.length > 1
        ? this.history[this.history.length - 2]
        : price;
    return price > floor * (1 + bounceNeed) && price > prior;
  }

  // The main decision for one bar: track the position lifecycle first,
  // then manage an open hold, then look for a fresh entry.
  decide(s: Snapshot): Action {
    const price = s.price;
    if (s.equity > this.bestEquity) this.bestEquity = s.equity;
    if (s.equity < this.bestEquity * 0.88) this.frozen = true;
    const holding = s.value > 1;
    if (holding && !this.inPosition) {
      this.fillBar = s.seq;
      this.bestSinceEntry = price;
      if (this.fillPrice === 0) this.fillPrice = price;
    }
    if (!holding && this.inPosition) {
      this.exitBar = s.seq;
      this.phase = '';
      this.fillPrice = 0;
      this.addedSecond = false;
    }
    this.inPosition = holding;
    if (this.history.length < SETTINGS.minBars) return { kind: 'hold' };
    if (holding) return this.handleOpen(s);
    if (this.frozen) return { kind: 'hold' };
    if (s.seq - this.exitBar < SETTINGS.restBars) return { kind: 'hold' };
    if (this.entryOk(s)) {
      this.phase = 'recovery';
      return { kind: 'buy1', amount: SETTINGS.firstSlice * s.equity };
    }
    return { kind: 'hold' };
  }

  // Position care, holding only: exits come first, then the top-up.
  private handleOpen(s: Snapshot): Action {
    const price = s.price;
    if (price > this.bestSinceEntry) this.bestSinceEntry = price;
    const gain = s.cost > 0 ? s.value / s.cost - 1 : 0;
    const age = s.seq - this.fillBar;
    const pullback = Math.max(
      SETTINGS.trailGap,
      4 * this.volatility,
      1.5 * s.roundTrip,
    );
    const drift = this.emaSlow > 0 ? this.emaFast / this.emaSlow - 1 : 0;
    if (gain < -SETTINGS.lossLimit) return { kind: 'sell' };
    if (
      gain > Math.max(SETTINGS.profitTarget, s.roundTrip) &&
      this.isClimbing(price)
    ) {
      this.phase = 'trend';
    }
    if (this.phase === 'trend') {
      const faded =
        1 - price / this.bestSinceEntry > pullback &&
        (price < this.emaFast || drift < 0);
      if (faded) return { kind: 'sell' };
    } else {
      if (gain >= Math.max(SETTINGS.profitTarget, s.roundTrip * 0.75)) {
        return { kind: 'sell' };
      }
      if (
        gain > s.roundTrip &&
        1 - price / this.bestSinceEntry > pullback
      ) {
        return { kind: 'sell' };
      }
    }
    if (
      age > SETTINGS.maxHold &&
      gain < s.roundTrip &&
      !this.isClimbing(price)
    ) {
      return { kind: 'sell' };
    }
    // Top-up: the close sank a further slice under the first fill.
    if (
      !this.addedSecond &&
      this.fillPrice > 0 &&
      price <= this.fillPrice * (1 - SETTINGS.secondDrop) &&
      s.cash > 1
    ) {
      const amount = Math.min(
        s.cash,
        SETTINGS.fullSlice * s.equity - s.value,
      );
      if (amount >= 1) {
        this.addedSecond = true;
        return { kind: 'buy2', amount };
      }
    }
    return { kind: 'hold' };
  }
}

const trader = new RecoveryDipTrader();

// The adapter: turn each replay batch into a snapshot, ask the trader, and
// turn its answer into at most one order. Fills are read from the account
// the replay reports, so the first slice's fill price is the real one.
await runBars({
  onBatch(state, batch): OrderInput[] {
    const first = state.hello.symbols[0];
    if (!first) return [];
    const sym = first.symbol;
    const found = batch.bars.find((b) => b.symbol === sym);
    if (!found) return [];
    const rawClose = state.close(sym);
    if (rawClose === null) return [];
    const scale = state.symbols.get(sym);
    if (!scale) return [];
    const px = Number(rawClose) / 10 ** scale.price_scale;
    const unit = 10 ** state.hello.capital.quote_scale;
    const open = state.positions.get(sym);
    const heldQty = open?.qty ?? 0n;
    const heldValue = Number(state.value(sym, heldQty)) / unit;
    const heldCost = Number(open?.cost ?? 0n) / unit;
    const funds = Number(state.equity) / unit;
    const spare = Number(state.cash) / unit;
    // Round-trip cost at the size the top-up would trade: fee plus slippage
    // each way, plus the price impact measured on the latest close depth.
    // The 950/1000 scale sizes the impact probe just under the full slice.
    const depthHit = state.impactBps(sym, (BigInt(950) * state.equity) / 1000n);
    const depthShare = depthHit === null ? 0 : Number(depthHit) / 10000;
    const trip =
      (2 * (state.hello.fees.fee_bps + state.hello.fees.slippage_bps)) /
        10000 +
      2 * depthShare;
    trader.observe(px);
    // Client ids are left to the shim (auto o1, o2, ...) so no id is ever
    // reused: a sell or a later slice must never be rejected as a duplicate.
    for (const f of batch.fills) {
      if (f.status === 'filled' && f.side === 'buy') {
        trader.recordFill(Number(f.price) / 10 ** scale.price_scale);
      }
    }
    const call = trader.decide({
      seq: batch.seq,
      price: px,
      equity: funds,
      cash: spare,
      value: heldValue,
      cost: heldCost,
      roundTrip: trip,
    });
    if (call.kind === 'sell') {
      if (heldQty === 0n) return [];
      return [
        { side: 'sell', symbol: sym, qty: heldQty, max_slippage_bps: SETTINGS.slipCap },
      ];
    }
    if (call.kind === 'buy1' || call.kind === 'buy2') {
      const headroom = state.weightRoom(sym);
      let size = BigInt(Math.floor(call.amount * unit));
      if (size > state.cash) size = state.cash;
      if (size > headroom) size = headroom;
      if (size < BigInt(state.hello.fees.min_notional_quote_units)) return [];
      return [
        {
          side: 'buy',
          symbol: sym,
          notional_quote_units: size,
          max_slippage_bps: SETTINGS.slipCap,
        },
      ];
    }
    return [];
  },
});
