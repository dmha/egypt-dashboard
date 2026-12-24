/** Changes to the lists on the Market check page. Like edit.ts, every function returns a new dataset. */
import { EditError, checkName, newId } from './edit';
import { REFERS, sectionOf, type Field, type Section } from './sections';
import type { Dataset, Item, Market, SearchResult, SectionKey } from './types';
import { parseDate } from './weeks';

export const TEXT_LIMIT = 300;
const MAX_RESULTS = 60;

type Loose = Record<string, unknown>;
const list = (market: Market, key: SectionKey) => market[key] as unknown as (Loose & { id: string })[];
const put = (data: Dataset, key: SectionKey, items: readonly unknown[]): Dataset => ({
  ...data,
  market: { ...data.market, [key]: items },
});

/** Whether a value has the right shape for its field and points only at things that exist. */
export function fits(field: Field, value: unknown, market: Market): boolean {
  const known = (key: 'brands' | 'places' | 'phases', id: unknown) => market[key].some((x) => x.id === id);
  switch (field.type) {
    case 'text':
    case 'long':
      return typeof value === 'string' && value.length <= TEXT_LIMIT && (!field.required || !!value.trim());
    case 'number':
      return (
        value === null ||
        (typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= (field.max ?? 1e12))
      );
    case 'date':
      return value === '' || (typeof value === 'string' && parseDate(value) === value);
    case 'yes':
      return typeof value === 'boolean';
    case 'brand':
      return value === null || known('brands', value);
    case 'place':
    case 'phase':
      return known(REFERS[field.type]!, value);
    case 'places':
      return Array.isArray(value) && value.every((id) => known('places', id));
    case 'marks':
      return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        Object.entries(value).every(([id, m]) => known('brands', id) && (m === 'seen' || m === 'absent'))
      );
    case 'results':
      return (
        Array.isArray(value) &&
        value.length <= MAX_RESULTS &&
        value.every(
          (r: Partial<SearchResult> | null) =>
            typeof r === 'object' &&
            r !== null &&
            typeof r.ad === 'boolean' &&
            (r.brandId === null || known('brands', r.brandId)),
        )
      );
  }
}

/** Names of brands, places and stages are used to find them again, so they can't repeat. */
const isNamed = (key: SectionKey) => key === 'brands' || key === 'places' || key === 'phases';

function clean(section: Section, change: Loose, others: Loose[], market: Market): Loose {
  const next = { ...change };
  for (const [key, value] of Object.entries(change)) {
    const field = section.fields.find((f) => f.key === key);
    if (!field) throw new Error(`Unknown field ${key}`);
    if (key === 'name' && isNamed(section.key)) {
      next.name = checkName(String(value), others as { name: string }[], section.one);
      continue;
    }
    if (typeof value === 'string' && field.type !== 'date') next[key] = value.trim();
    if (field.required && next[key] === '') throw new EditError(`${field.label} can't be empty.`);
    if (typeof next[key] === 'string' && (next[key] as string).length > TEXT_LIMIT)
      throw new EditError(`Keep it under ${TEXT_LIMIT} characters.`);
    if (field.type === 'number' && field.max && typeof value === 'number' && value > field.max)
      throw new EditError(`${field.label} goes up to ${field.max}.`);
    if (field.type === 'results' && (value as unknown[]).length > MAX_RESULTS)
      throw new EditError(`Keep it to the first ${MAX_RESULTS} results.`);
    if (!fits(field, next[key], market)) throw new EditError(`Check ${field.label.toLowerCase()}.`);
  }
  return next;
}

/** Throws an EditError when the values can't be used for an entry in this list. */
export const checkItem = (market: Market, key: SectionKey, values: Loose): void =>
  void clean(sectionOf(key)!, values, [], market);

export function updateItem(data: Dataset, key: SectionKey, id: string, change: Loose): Dataset {
  const section = sectionOf(key)!;
  const items = list(data.market, key);
  const old = items.find((x) => x.id === id);
  if (!old) return data;
  const next = clean(
    section,
    change,
    items.filter((x) => x.id !== id),
    data.market,
  );
  const changed = put(
    data,
    key,
    items.map((x) => (x.id === id ? { ...x, ...next, by: 'own' } : x)),
  );
  return next.name !== undefined && next.name !== old.name ? disown(changed, key, id) : changed;
}

/** After a brand or a place gets another name, what was checked under the old name is no longer a checked finding. */
function disown(data: Dataset, key: SectionKey, id: string): Dataset {
  const { market } = data;
  const own = <T extends Item>(items: T[], about: (item: T) => boolean): T[] =>
    items.map((x) => (about(x) ? { ...x, by: 'own' as const } : x));
  if (key === 'brands') {
    const mine = market.brands[0]?.id === id;
    return {
      ...data,
      market: {
        ...market,
        places: own(market.places, (p) => id in p.marks),
        searches: own(market.searches, (s) => mine || s.results.some((r) => r.brandId === id)),
        prices: own(market.prices, (p) => p.brandId === id),
        packs: own(market.packs, (p) => p.brandId === id),
        ratings: own(market.ratings, (r) => r.brandId === id),
        fixes: own(market.fixes, () => mine),
        moves: own(market.moves, () => mine),
        notes: own(market.notes, () => mine),
      },
    };
  }
  if (key !== 'places') return data;
  return {
    ...data,
    market: {
      ...market,
      searches: own(market.searches, (s) => s.placeId === id),
      prices: own(market.prices, (p) => p.placeId === id),
      ratings: own(market.ratings, (r) => r.placeId === id),
      fixes: own(market.fixes, (f) => f.placeIds.includes(id)),
      moves: own(market.moves, (m) => m.placeIds.includes(id)),
    },
  };
}

/** A new, nearly empty entry. The person fills it in on the page. */
export function blankItem(market: Market, key: SectionKey, today: string): Item {
  const section = sectionOf(key)!;
  const items = list(market, key);
  const item: Loose = { by: 'own' };
  for (const field of section.fields) {
    item[field.key] = {
      text: '',
      long: '',
      number: null,
      date: today,
      yes: field.key === 'main' || field.key === 'compared',
      brand: market.brands[0]?.id ?? null,
      place: market.places[0]?.id,
      places: [],
      phase: market.phases[0]?.id,
      marks: {},
      results: [],
    }[field.type];
    if (field.type === 'text' && field.required)
      item[field.key] = freeName(
        `New ${field.label === 'Name' ? section.one : field.label.toLowerCase()}`,
        field.key === 'name' ? items : [],
      );
    if (field.type === 'long' && field.required) item[field.key] = 'Write it here';
  }
  if (key === 'places') item.group = market.places.at(-1)?.group ?? 'Places';
  item.id = newId(`${section.one} ${items.length + 1}`, items);
  return item as unknown as Item;
}

function freeName(base: string, taken: Loose[]): string {
  let name = base;
  for (let n = 2; taken.some((t) => t.name === name); n++) name = `${base} ${n}`;
  return name;
}

export function addItem(data: Dataset, key: SectionKey, today: string): Dataset {
  const section = sectionOf(key)!;
  for (const field of section.fields) {
    const needs = field.type === 'place' ? 'places' : field.type === 'phase' ? 'phases' : null;
    if (needs && !data.market[needs].length)
      throw new EditError(`Add a ${sectionOf(needs)!.one} first, under ${sectionOf(needs)!.name}.`);
  }
  return put(data, key, [...data.market[key], blankItem(data.market, key, today)]);
}

export function removeItem(data: Dataset, key: SectionKey, id: string): Dataset {
  const { market } = data;
  if (key === 'brands' && market.brands.length === 1)
    throw new EditError('Keep at least one brand. You can rename this one.');
  if (key === 'phases' && market.moves.some((m) => m.phaseId === id))
    throw new EditError('This stage still has moves. Put them in another stage first.');
  const without = put(
    data,
    key,
    list(market, key).filter((x) => x.id !== id),
  );
  if (key !== 'brands' && key !== 'places') return without;
  const rest = without.market;
  const drop = <T extends { brandId: string | null }>(x: T): T =>
    x.brandId === id ? { ...x, brandId: null } : x;
  const leave = <T extends { placeIds: string[] }>(x: T): T =>
    x.placeIds.includes(id) ? { ...x, placeIds: x.placeIds.filter((p) => p !== id) } : x;
  return {
    ...data,
    market:
      key === 'brands'
        ? {
            ...rest,
            places: rest.places.map((p) => ({
              ...p,
              marks: Object.fromEntries(Object.entries(p.marks).filter(([b]) => b !== id)),
            })),
            searches: rest.searches.map((s) => ({ ...s, results: s.results.map(drop) })),
            prices: rest.prices.map(drop),
            packs: rest.packs.map(drop),
            ratings: rest.ratings.map(drop),
          }
        : {
            ...rest,
            searches: rest.searches.filter((s) => s.placeId !== id),
            prices: rest.prices.filter((p) => p.placeId !== id),
            ratings: rest.ratings.filter((r) => r.placeId !== id),
            fixes: rest.fixes.map(leave),
            moves: rest.moves.map(leave),
          },
  };
}

/** Puts a brand first, which makes the whole page about it. */
export function makeMine(data: Dataset, id: string): Dataset {
  const brand = data.market.brands.find((b) => b.id === id);
  if (!brand) return data;
  return put(data, 'brands', [
    { ...brand, compared: true },
    ...data.market.brands.filter((b) => b.id !== id),
  ]);
}

/** Checks lists read from storage or a backup. null when they do not fit. */
export function readMarket(input: unknown, sections: readonly Section[]): Market | null {
  if (typeof input !== 'object' || input === null) return null;
  const read = input as Market;
  for (const { key } of sections) if (!Array.isArray(read[key])) return null;
  // Data saved before a text field was added gets it empty.
  const market = Object.fromEntries(
    sections.map(({ key, fields }) => {
      const empty = Object.fromEntries(
        fields.filter((f) => !f.required && (f.type === 'text' || f.type === 'long')).map((f) => [f.key, '']),
      );
      return [key, list(read, key).map((x) => (typeof x === 'object' && x ? { ...empty, ...x } : x))];
    }),
  ) as unknown as Market;
  const good = sections.every(({ key, fields }) => {
    const items = list(market, key);
    return (
      items.every(
        (x) =>
          typeof x === 'object' &&
          x !== null &&
          typeof x.id === 'string' &&
          !!x.id &&
          (x.by === 'checked' || x.by === 'own') &&
          fields.every((f) => fits(f, x[f.key], market)),
      ) && new Set(items.map((x) => x.id)).size === items.length
    );
  });
  return good && market.brands.length ? market : null;
}
