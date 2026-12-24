/** Lists on the Market check page as CSV files, one file for each list. Names stand in for ids. */
import Papa from 'papaparse';
import { heading, readName, safeName, type RowError } from './csv';
import { EditError, sameName } from './edit';
import { addItem, blankItem, checkItem, removeItem, updateItem } from './market';
import { parseNumber } from './numbers';
import { REFERS, nameOf, sectionOf, type Field } from './sections';
import type { Dataset, Item, Mark, Market, Place, SearchResult, SectionKey } from './types';
import { parseDate } from './weeks';

const MAX_LINES = 2000;
const MARK_WORDS: Record<string, Mark | null> = {
  seen: 'seen',
  yes: 'seen',
  'not found': 'absent',
  no: 'absent',
  'not checked': null,
  '': null,
};

const columnsOf = (key: SectionKey) => sectionOf(key)!.fields.filter((f) => f.type !== 'marks');
const compared = (market: Market) => market.brands.filter((b) => b.compared);

function toText(field: Field, value: unknown, market: Market): string {
  switch (field.type) {
    case 'number':
      return value === null ? '' : String(value);
    case 'yes':
      return value ? 'yes' : 'no';
    case 'brand':
    case 'place':
    case 'phase':
      return nameOf(market[REFERS[field.type]!], value);
    case 'places':
      return (value as string[]).map((id) => nameOf(market.places, id)).join('; ');
    case 'results':
      return (value as SearchResult[])
        .map((r) => (nameOf(market.brands, r.brandId) || 'other') + (r.ad ? ' (ad)' : ''))
        .join('; ');
    default:
      return value as string;
  }
}

export function toSectionCsv(market: Market, key: SectionKey, items: readonly Item[] = market[key]): string {
  const fields = columnsOf(key);
  const brands = key === 'places' ? compared(market) : [];
  return (
    Papa.unparse(
      {
        fields: [...fields.map((f) => f.label), ...brands.map((b) => safeName(b.name))],
        data: items.map((item) => [
          ...fields.map((f) =>
            safeName(toText(f, (item as unknown as Record<string, unknown>)[f.key], market)),
          ),
          ...brands.map(
            (b) => ({ seen: 'seen', absent: 'not found', none: '' })[(item as Place).marks[b.id] ?? 'none'],
          ),
        ]),
      },
      { newline: '\n' },
    ) + '\n'
  );
}

/** The headings and one example line. */
export const sectionTemplate = (market: Market, key: SectionKey, today: string): string =>
  toSectionCsv(market, key, [blankItem(market, key, today)]);

export interface SectionImport {
  fatal: string | null;
  /** One change for each good line. */
  lines: Record<string, unknown>[];
  errors: RowError[];
  /** Headings that fit no field. */
  unused: string[];
}

export function readSectionCsv(market: Market, key: SectionKey, text: string): SectionImport {
  const fail = (fatal: string): SectionImport => ({ fatal, lines: [], errors: [], unused: [] });
  if (!text.trim()) return fail('This file is empty.');
  const parsed = Papa.parse<string[]>(text, { delimitersToGuess: [',', ';', '\t'], skipEmptyLines: false });
  if (parsed.errors.some((e) => e.type === 'Quotes'))
    return fail('A quote mark in this file is never closed.');
  const rows = parsed.data;
  if (rows.length > MAX_LINES) return fail(`This file has more than ${MAX_LINES} lines.`);

  const heads = (rows[0] ?? []).map((h) => h.replace(/^\ufeff/, '').trim());
  const at = new Map(
    columnsOf(key).map((f) => [
      f,
      heads.findIndex((h) => heading(h) === heading(f.label) || heading(h) === heading(f.key)),
    ]),
  );
  const marks =
    key === 'places'
      ? market.brands.map((b) => [b, heads.findIndex((h) => sameName(readName(h), b.name))] as const)
      : [];
  const missing = [...at].filter(([f, i]) => f.required && i < 0).map(([f]) => f.label);
  if (missing.length)
    return fail(
      `The first line needs a column called ${missing.join(' and one called ')}. The template has them all.`,
    );
  const used = new Set([...at.values(), ...marks.map(([, i]) => i)]);

  const lines: SectionImport['lines'] = [];
  const errors: RowError[] = [];
  const names: string[] = [];
  rows.slice(1).forEach((cells, index) => {
    if (cells.every((c) => !c.trim())) return;
    const problems: string[] = [];
    const line: Record<string, unknown> = {};
    const find = (list: 'brands' | 'places' | 'phases', name: string) => {
      const hit = market[list].find((x) => sameName(x.name, name));
      if (!hit) {
        const where = sectionOf(list)!;
        problems.push(`there is no ${where.one} called ${name}. Add it under ${where.name} first`);
      }
      return hit?.id ?? null;
    };
    for (const [field, i] of at) {
      if (i < 0) continue;
      const cell = readName(cells[i] ?? '');
      if (!cell && field.required) {
        problems.push(`${field.label.toLowerCase()} is empty`);
        continue;
      }
      switch (field.type) {
        case 'number': {
          const number = parseNumber(cell);
          if (number.ok) line[field.key] = number.value;
          else problems.push(`${field.label.toLowerCase()} “${cell}” ${number.reason}`);
          break;
        }
        case 'date': {
          const date = cell ? parseDate(cell) : '';
          if (date === null) problems.push(`“${cell}” is not a date. Write it like 2026-12-13`);
          else line[field.key] = date;
          break;
        }
        case 'yes':
          line[field.key] = /^(yes|y|true|1)$/i.test(cell);
          break;
        case 'brand':
          line[field.key] = cell ? find('brands', cell) : null;
          break;
        case 'place':
        case 'phase':
          line[field.key] = find(REFERS[field.type]!, cell);
          break;
        case 'places':
          line[field.key] = parts(cell).map((name) => find('places', name));
          break;
        case 'results':
          line[field.key] = parts(cell).map((part) => {
            const name = part.replace(/\s*\(ad\)$/i, '');
            return { brandId: sameName(name, 'other') ? null : find('brands', name), ad: name !== part };
          });
          break;
        default:
          line[field.key] = cell;
      }
    }
    if (marks.length) {
      const found: Record<string, Mark> = {};
      const before = market.places.find((p) => sameName(p.name, String(line.name ?? '')));
      for (const [brand, i] of marks) {
        if (i < 0) {
          // The file says nothing about this brand, so what was noted stays.
          const kept = before?.marks[brand.id];
          if (kept) found[brand.id] = kept;
          continue;
        }
        const word = (cells[i] ?? '').trim().toLowerCase();
        const mark = MARK_WORDS[word];
        if (mark === undefined)
          problems.push(`write seen, not found or not checked for ${brand.name}, not “${word}”`);
        else if (mark) found[brand.id] = mark;
      }
      line.marks = found;
    }
    if (typeof line.name === 'string') {
      if (names.some((n) => sameName(n, line.name as string)))
        problems.push(`${line.name} is already in this file`);
      names.push(line.name);
    }
    if (!problems.length) {
      // The same checks as typing it in.
      try {
        checkItem(market, key, line);
      } catch (error) {
        if (!(error instanceof EditError)) throw error;
        problems.push(error.message.replace(/\.$/, ''));
      }
    }
    if (problems.length) errors.push({ line: index + 2, message: problems.join('; ') });
    else lines.push(line);
  });
  return { fatal: null, lines, errors, unused: heads.filter((h, i) => h && !used.has(i)) };
}
const parts = (text: string) =>
  text
    .split(';')
    .map((p) => p.trim())
    .filter(Boolean);

const isNamed = (key: SectionKey): key is 'brands' | 'places' | 'phases' =>
  key === 'brands' || key === 'places' || key === 'phases';

/**
 * replace: the file becomes the whole list. update: its lines are added to what is there.
 * Brands, places and stages are matched by name, so what points at them keeps working.
 */
export function applySection(
  data: Dataset,
  key: SectionKey,
  lines: SectionImport['lines'],
  mode: 'replace' | 'update',
): Dataset {
  let next = data;
  const order: string[] = [];
  if (mode === 'replace' && !isNamed(key)) next = { ...data, market: { ...data.market, [key]: [] } };
  for (const line of lines) {
    const old = isNamed(key) && next.market[key].find((x) => sameName(x.name, line.name as string));
    if (!old) next = addItem(next, key, '');
    const id = old ? old.id : next.market[key].at(-1)!.id;
    next = updateItem(next, key, id, line);
    order.push(id);
  }
  if (mode === 'replace' && isNamed(key)) {
    for (const { id } of next.market[key]) if (!order.includes(id)) next = removeItem(next, key, id);
    const items = [...next.market[key]].sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
    next = { ...next, market: { ...next.market, [key]: items } };
  }
  return next;
}
