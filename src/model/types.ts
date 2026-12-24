/**
 * The data model. Everything the pages show is worked out from one Dataset.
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
  /** What one unit costs the brand. */
  unitCost: number | null;
  costSource: Source;
}

export interface SalesRow {
  /** First day of the week (a Sunday), as YYYY-MM-DD. */
  week: string;
  channelId: string;
  productId: string;
  /** Amounts are in the currency of the settings. */
  sales: number | null;
  plan: number | null;
  units: number | null;
  /** 0 to 100. */
  inStockPct: number | null;
  adSpend: number | null;
  /** The measures in this row that the person entered or imported. The rest are sample numbers. */
  own: Measure[];
}

export interface Settings {
  /** Shown at the top of every page. */
  title: string;
  /** Three-letter code, such as EGP. */
  currency: string;
  /** Day 1 of the plan on the Market check page, as YYYY-MM-DD. */
  planStart: string;
  /** When a figure counts as needing attention, all in percent. */
  limits: { behindPlan: number; inStock: number; margin: number };
}

export interface Dataset {
  schema: 2;
  settings: Settings;
  market: Market;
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

/**
 * Where a finding came from: checked on public pages and apps before the page was made, or entered or
 * changed here since. Any change turns an entry into "own", so an edited one never reads as checked.
 */
export type By = 'checked' | 'own';
interface Entry {
  id: string;
  by: By;
}

export interface Brand extends Entry {
  name: string;
  /** Has a column in the table of places. Others can still show up in searches and prices. */
  compared: boolean;
}
/** A brand that is not in the marks has not been checked there. */
export type Mark = 'seen' | 'absent';
export interface Place extends Entry {
  name: string;
  group: string;
  marks: Record<string, Mark>;
  /** YYYY-MM-DD, or empty. */
  date: string;
  note: string;
  target: string;
}
/** null is a brand that is not in the list, or was not noted. */
export interface SearchResult {
  brandId: string | null;
  ad: boolean;
}
export interface Search extends Entry {
  placeId: string;
  words: string;
  date: string;
  results: SearchResult[];
  /** The results are rows of products, not single products. */
  byRow: boolean;
  /** The positions are approximate. */
  approx: boolean;
  note: string;
}
export interface Price extends Entry {
  placeId: string;
  brandId: string | null;
  item: string;
  amount: number | null;
  /** The price without the offer, when there is one. */
  before: number | null;
  date: string;
}
export interface Pack extends Entry {
  brandId: string | null;
  item: string;
  amount: number | null;
  date: string;
}
export interface Rating extends Entry {
  placeId: string;
  brandId: string | null;
  item: string;
  count: number | null;
  average: number | null;
  date: string;
}
export interface Fix extends Entry {
  label: string;
  text: string;
  placeIds: string[];
  /** Also shown when no single place is chosen. */
  main: boolean;
  date: string;
}
export interface Move extends Entry {
  phaseId: string;
  label: string;
  text: string;
  /** What someone has to decide first. */
  decide: string;
  /** What was seen that makes it matter. */
  why: string;
  placeIds: string[];
  main: boolean;
}
export interface Phase extends Entry {
  name: string;
  from: number | null;
  to: number | null;
}
export interface Note extends Entry {
  text: string;
}

/** The first brand is the one the dashboard is about. The rest are its rivals. */
export interface Market {
  brands: Brand[];
  places: Place[];
  searches: Search[];
  prices: Price[];
  packs: Pack[];
  ratings: Rating[];
  fixes: Fix[];
  moves: Move[];
  phases: Phase[];
  notes: Note[];
}
export type SectionKey = keyof Market;
export type Item = Market[SectionKey][number];
