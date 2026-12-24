/** What the page starts with: the findings, and sales that are a sample. Invented numbers, read through the same importer as a person's own file. */
import { applyImport, readSalesCsv } from '../model/csv';
import type { Dataset } from '../model/types';
import { START_SETTINGS, startMarket } from './findings';
import text from './sample.csv?raw';

const FEES: Record<string, number> = { noon: 20, Breadfast: 25, Rabbit: 25, 'Amazon Egypt': 18 };
const UNIT_COST = 60;

export function startDataset(): Dataset {
  const empty: Dataset = {
    schema: 2,
    settings: START_SETTINGS,
    market: startMarket(),
    weeks: [],
    channels: [],
    products: [],
    rows: [],
  };
  const data = applyImport(empty, readSalesCsv(text).entries, 'replace', 'sample');
  return {
    ...data,
    channels: data.channels.map((c) => ({ ...c, feePct: FEES[c.name] ?? null })),
    products: data.products.map((p) => ({ ...p, unitCost: UNIT_COST })),
  };
}

/** Only the sales go back to the sample. Settings and findings stay as they are. */
export const withSampleSales = (data: Dataset): Dataset => ({
  ...startDataset(),
  settings: data.settings,
  market: data.market,
});
