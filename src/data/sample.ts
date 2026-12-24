/** The built-in sample. Invented numbers, read through the same importer as a person's own file. */
import { applyImport, readSalesCsv } from '../model/csv';
import type { Dataset } from '../model/types';
import text from './sample.csv?raw';

const FEES: Record<string, number> = { noon: 20, Breadfast: 25, Rabbit: 25, 'Amazon Egypt': 18 };
const UNIT_COST = 60;

export function sampleDataset(): Dataset {
  const empty: Dataset = { schema: 1, weeks: [], channels: [], products: [], rows: [] };
  const data = applyImport(empty, readSalesCsv(text).entries, 'replace', 'sample');
  return {
    ...data,
    channels: data.channels.map((c) => ({ ...c, feePct: FEES[c.name] ?? null })),
    products: data.products.map((p) => ({ ...p, unitCost: UNIT_COST })),
  };
}
