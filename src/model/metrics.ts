/**
 * Every figure on the Sales page comes from this file. The functions are pure:
 * the same dataset and filter always give the same answer.
 */
import type { Channel, Dataset, Filter, Measure, Origin, Product, SalesRow } from './types';
import { addWeeks } from './weeks';

export const sum = <T>(list: readonly T[], pick: (item: T) => number | null): number =>
  list.reduce((total, item) => total + (pick(item) ?? 0), 0);

const ratio = (top: number, bottom: number): number | null => (bottom > 0 ? top / bottom : null);

export function selectRows(data: Dataset, filter: Filter): SalesRow[] {
  const visible = new Set(data.channels.filter((c) => !c.hidden).map((c) => c.id));
  const wanted = filter.channelIds ? new Set(filter.channelIds) : null;
  return data.rows.filter(
    (row) =>
      visible.has(row.channelId) &&
      (!wanted || wanted.has(row.channelId)) &&
      (!filter.productId || row.productId === filter.productId) &&
      row.week >= filter.from &&
      row.week <= filter.to,
  );
}

/** Says whether the inputs behind a figure are the person's own, sample numbers, or some of each. */
export function originOf(rows: readonly SalesRow[], measures: readonly Measure[]): Origin {
  let own = 0;
  let sample = 0;
  for (const row of rows) {
    for (const measure of measures) {
      if (row[measure] === null) continue;
      if (row.own.includes(measure)) own++;
      else sample++;
    }
  }
  if (!own && !sample) return 'none';
  return !sample ? 'own' : !own ? 'sample' : 'mixed';
}

const join = (a: Origin, b: Origin): Origin => (a === 'none' ? b : b === 'none' || a === b ? a : 'mixed');

export interface Margin {
  /** What is left after platform fees, product cost and ads. null when an input is missing. */
  value: number | null;
  /** The same, as a share of sales. */
  rate: number | null;
  /** What has to be filled in before the margin can be worked out. */
  missing: string[];
  origin: Origin;
}

export function marginOf(data: Dataset, rows: readonly SalesRow[]): Margin {
  const channels = new Map(data.channels.map((c) => [c.id, c]));
  const products = new Map(data.products.map((p) => [p.id, p]));
  const missing = new Set<string>();
  let origin = originOf(rows, ['sales', 'units', 'adSpend']);
  let sales = 0;
  let value = 0;
  for (const row of rows) {
    if (row.sales === null) {
      value -= row.adSpend ?? 0;
      continue;
    }
    const channel = channels.get(row.channelId);
    const product = products.get(row.productId);
    if (row.units === null) missing.add('units sold');
    if (channel?.feePct == null) missing.add(`the fee for ${channel?.name ?? 'a channel'}`);
    else origin = join(origin, channel.feeSource);
    if (product?.unitCost == null) missing.add(`the unit cost of ${product?.name ?? 'a product'}`);
    else origin = join(origin, product.costSource);
    sales += row.sales;
    value +=
      row.sales * (1 - (channel?.feePct ?? 0) / 100) -
      (row.units ?? 0) * (product?.unitCost ?? 0) -
      (row.adSpend ?? 0);
  }
  const known = missing.size === 0 && sales > 0;
  return { value: known ? value : null, rate: known ? value / sales : null, missing: [...missing], origin };
}

export interface Summary {
  sales: number | null;
  salesOrigin: Origin;
  /** 0.05 means 5% above plan. Only rows that hold both a sale and a plan count. */
  againstPlan: number | null;
  planGap: number | null;
  planOrigin: Origin;
  margin: Margin;
  /** Simple average of the in-stock figures entered. 0 to 100. */
  inStockPct: number | null;
  inStockOrigin: Origin;
  /** Total sales for each 1 of ad spend. Not only the sales that ads brought in. */
  salesPerAd: number | null;
  adOrigin: Origin;
}

export function summarise(data: Dataset, rows: readonly SalesRow[]): Summary {
  const sold = rows.filter((r) => r.sales !== null);
  const planned = sold.filter((r) => r.plan !== null);
  const stocked = rows.filter((r) => r.inStockPct !== null);
  const sales = sum(sold, (r) => r.sales);
  const plannedSales = sum(planned, (r) => r.sales);
  const plan = sum(planned, (r) => r.plan);
  const planRatio = ratio(plannedSales, plan);
  return {
    sales: sold.length ? sales : null,
    salesOrigin: originOf(rows, ['sales']),
    againstPlan: planRatio === null ? null : planRatio - 1,
    planGap: planRatio === null ? null : plannedSales - plan,
    planOrigin: originOf(planned, ['sales', 'plan']),
    margin: marginOf(data, rows),
    inStockPct: stocked.length ? sum(stocked, (r) => r.inStockPct) / stocked.length : null,
    inStockOrigin: originOf(rows, ['inStockPct']),
    salesPerAd: ratio(
      sales,
      sum(rows, (r) => r.adSpend),
    ),
    adOrigin: originOf(rows, ['sales', 'adSpend']),
  };
}

/** The period just before the one in the filter, of the same length. null when the data starts later. */
export function previousPeriod(data: Dataset, filter: Filter): Filter | null {
  const length = data.weeks.filter((w) => w >= filter.from && w <= filter.to).length;
  const from = addWeeks(filter.from, -length);
  return length && data.weeks[0] && from >= data.weeks[0]
    ? { ...filter, from, to: addWeeks(filter.from, -1) }
    : null;
}

/** Growth over the previous period, counting only when both periods hold sales. */
export function growth(data: Dataset, filter: Filter): number | null {
  const before = previousPeriod(data, filter);
  if (!before) return null;
  const now = summarise(data, selectRows(data, filter)).sales;
  const then = summarise(data, selectRows(data, before)).sales;
  return now === null || !then ? null : now / then - 1;
}

export interface WeekPoint {
  week: string;
  sales: number | null;
  plan: number | null;
}

export function byWeek(data: Dataset, filter: Filter): WeekPoint[] {
  const rows = selectRows(data, filter);
  return data.weeks
    .filter((week) => week >= filter.from && week <= filter.to)
    .map((week) => {
      const list = rows.filter((r) => r.week === week);
      const total = (measure: 'sales' | 'plan') =>
        list.some((r) => r[measure] !== null) ? sum(list, (r) => r[measure]) : null;
      return { week, sales: total('sales'), plan: total('plan') };
    });
}

export interface ChannelResult {
  channel: Channel;
  summary: Summary;
  plan: number | null;
}

export function byChannel(data: Dataset, filter: Filter): ChannelResult[] {
  const rows = selectRows(data, filter);
  return data.channels
    .filter((c) => !c.hidden && (!filter.channelIds || filter.channelIds.includes(c.id)))
    .map((channel) => {
      const list = rows.filter((r) => r.channelId === channel.id);
      return {
        channel,
        summary: summarise(data, list),
        plan: list.some((r) => r.plan !== null) ? sum(list, (r) => r.plan) : null,
      };
    })
    .sort((a, b) => (b.summary.sales ?? -1) - (a.summary.sales ?? -1));
}

export interface StockCell {
  product: Product;
  channel: Channel;
  inStockPct: number | null;
}

export function stockGrid(data: Dataset, filter: Filter): StockCell[][] {
  const rows = selectRows(data, filter);
  const channels = data.channels.filter(
    (c) => !c.hidden && (!filter.channelIds || filter.channelIds.includes(c.id)),
  );
  return data.products
    .filter((p) => !filter.productId || p.id === filter.productId)
    .map((product) =>
      channels.map((channel) => ({
        product,
        channel,
        inStockPct: summarise(
          data,
          rows.filter((r) => r.productId === product.id && r.channelId === channel.id),
        ).inStockPct,
      })),
    );
}

/** The limits from the settings, as the calculations use them. */
export const limitsOf = ({ settings: { limits } }: Dataset) => ({
  behindPlan: -limits.behindPlan / 100,
  inStockPct: limits.inStock,
  marginRate: limits.margin / 100,
});

export interface Alert {
  kind: 'plan' | 'stock' | 'margin';
  channelId: string;
  productId: string | null;
  where: string;
  /** Used to put the most serious first, within money or points of its own kind. */
  size: number;
  value: number;
}

export function alerts(data: Dataset, filter: Filter): Alert[] {
  const list: Alert[] = [];
  const limits = limitsOf(data);
  for (const { channel, summary } of byChannel(data, filter)) {
    if (summary.againstPlan !== null && summary.againstPlan <= limits.behindPlan) {
      list.push({
        kind: 'plan',
        channelId: channel.id,
        productId: null,
        where: channel.name,
        value: summary.againstPlan,
        size: -(summary.planGap ?? 0),
      });
    }
    if (summary.margin.rate !== null && summary.margin.rate < limits.marginRate) {
      list.push({
        kind: 'margin',
        channelId: channel.id,
        productId: null,
        where: channel.name,
        value: summary.margin.rate,
        size: 1 - summary.margin.rate,
      });
    }
  }
  for (const cell of stockGrid(data, filter).flat()) {
    if (cell.inStockPct !== null && cell.inStockPct < limits.inStockPct) {
      list.push({
        kind: 'stock',
        channelId: cell.channel.id,
        productId: cell.product.id,
        where: `${cell.product.name} on ${cell.channel.name}`,
        value: cell.inStockPct,
        size: 100 - cell.inStockPct,
      });
    }
  }
  const order = { plan: 0, stock: 1, margin: 2 };
  return list.sort((a, b) => order[a.kind] - order[b.kind] || b.size - a.size);
}
