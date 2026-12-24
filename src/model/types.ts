/**
 * The data model. Everything on the Sales page is worked out from one Dataset.
 *
 * One SalesRow is one product, on one channel, in one week. An empty number is
 * null, never 0, so "not entered" and "nothing sold" stay different things.
 */

export const MEASURES = ['sales', 'plan', 'units', 'inStockPct', 'adSpend'] as const;
export type Measure = (typeof MEASURES)[number];

/** Where a number came from: the built-in sample, or the person using the page. */
export type Source = 'sample' | 'own';

export interface Channel {
  id: string;
  name: string;
  /** Platform fee, as a percentage of sales. */
  feePct: number | null;
  feeSource: Source;
  /** Hidden channels keep their numbers but are left out of every total. */
  hidden: boolean;
}

export interface Product {
  id: string;
  name: string;
  /** What one unit costs the brand, in EGP. */
  unitCost: number | null;
  costSource: Source;
}

export interface SalesRow {
  /** First day of the week (a Sunday), as YYYY-MM-DD. */
  week: string;
  channelId: string;
  productId: string;
  /** EGP. */
  sales: number | null;
  /** EGP. */
  plan: number | null;
  units: number | null;
  /** 0 to 100. */
  inStockPct: number | null;
  /** EGP. */
  adSpend: number | null;
  /** The measures in this row that the person entered or imported. The rest are sample numbers. */
  own: Measure[];
}

export interface Dataset {
  schema: 1;
  /** Every week the dataset covers, in order, also those with no numbers yet. */
  weeks: string[];
  channels: Channel[];
  products: Product[];
  rows: SalesRow[];
}

export interface Filter {
  /** null means every visible channel. */
  channelIds: string[] | null;
  /** null means every product. */
  productId: string | null;
  from: string;
  to: string;
}

/** What a figure rests on. "mixed" means some of its inputs are still sample numbers. */
export type Origin = 'sample' | 'mixed' | 'own' | 'none';
