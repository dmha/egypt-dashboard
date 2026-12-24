/**
 * The what-if. A simple estimate with every assumption visible, not a forecast.
 *
 *   sales after = sales x stock x volume x price
 *     stock  = target / in-stock today, for rows below the target
 *     volume = 1 + sensitivity x price change (never below 0)
 *     price  = 1 + price change
 *   new channels = how many x average sales of a channel today x their share of it
 */
import { marginOf, sum } from './metrics';
import type { Dataset, SalesRow } from './types';

export interface Assumptions {
  /** Lift every row below this in-stock level up to it. 0 to 100. */
  inStockTarget: number;
  /** 10 means prices go up 10%. */
  pricePct: number;
  /** Change in units for each 1% of price. -1 means a 10% higher price sells 10% fewer units. */
  sensitivity: number;
  newChannels: number;
  /** Sales of one new channel, as a percentage of an average channel today. */
  newChannelShare: number;
}

export const NO_CHANGE: Assumptions = {
  inStockTarget: 0,
  pricePct: 0,
  sensitivity: -1,
  newChannels: 0,
  newChannelShare: 50,
};

export interface ScenarioResult {
  before: number;
  fromStock: number;
  fromPrice: number;
  fromNewChannels: number;
  after: number;
  marginBefore: number | null;
  /** New channels are taken to earn the same margin rate as the rest. */
  marginAfter: number | null;
}

export function runScenario(data: Dataset, rows: readonly SalesRow[], a: Assumptions): ScenarioResult {
  const price = 1 + a.pricePct / 100;
  const volume = Math.max(0, 1 + (a.sensitivity * a.pricePct) / 100);
  const before = sum(rows, (r) => r.sales);

  const stocked = rows.map((row) => {
    const short = row.inStockPct !== null && row.inStockPct > 0 && row.inStockPct < a.inStockTarget;
    const lift = short ? a.inStockTarget / row.inStockPct! : 1;
    return {
      ...row,
      sales: row.sales === null ? null : row.sales * lift,
      units: row.units === null ? null : row.units * lift,
    };
  });
  const priced = stocked.map((row) => ({
    ...row,
    sales: row.sales === null ? null : row.sales * volume * price,
    units: row.units === null ? null : row.units * volume,
  }));

  const afterStock = sum(stocked, (r) => r.sales);
  const afterPrice = sum(priced, (r) => r.sales);
  const selling = new Set(rows.filter((r) => (r.sales ?? 0) > 0).map((r) => r.channelId)).size;
  const fromNewChannels = selling ? (afterPrice / selling) * (a.newChannelShare / 100) * a.newChannels : 0;
  const margin = marginOf(data, priced);
  return {
    before,
    fromStock: afterStock - before,
    fromPrice: afterPrice - afterStock,
    fromNewChannels,
    after: afterPrice + fromNewChannels,
    marginBefore: marginOf(data, rows).value,
    marginAfter:
      margin.value === null || margin.rate === null ? null : margin.value + fromNewChannels * margin.rate,
  };
}
