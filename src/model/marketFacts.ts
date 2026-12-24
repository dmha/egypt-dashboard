/** What the Market check page says, worked out from the lists. No sentence here is written for one brand. */
import { nameOf } from './sections';
import type { Brand, Dataset, Market, Move, Phase, Place, Price, Search } from './types';
import { longDate, shortDate } from './weeks';

export type Money = (value: number) => string;

export const mineOf = (market: Market): Brand => market.brands[0]!;
export const comparedBrands = (market: Market): Brand[] =>
  market.brands.filter((b, i) => i === 0 || b.compared);

/** A place that sells a rival and was checked for yours without finding it. */
export const isGap = (market: Market, place: Place): boolean =>
  place.marks[mineOf(market).id] === 'absent' &&
  comparedBrands(market).some((b, i) => i > 0 && place.marks[b.id] === 'seen');

export interface Tally {
  brand: Brand;
  seen: number;
  checked: number;
}
export const tally = (market: Market): Tally[] =>
  comparedBrands(market).map((brand) => ({
    brand,
    seen: market.places.filter((p) => p.marks[brand.id] === 'seen').length,
    checked: market.places.filter((p) => p.marks[brand.id]).length,
  }));

export function groupsOf(places: readonly Place[]): { name: string; places: Place[] }[] {
  const groups: { name: string; places: Place[] }[] = [];
  for (const place of places) {
    const group = groups.find((g) => g.name === place.group);
    if (group) group.places.push(place);
    else groups.push({ name: place.group, places: [place] });
  }
  return groups;
}

/** Places that have more to show than a line in the table, so they get a button of their own. */
export const detailedPlaces = (market: Market): Place[] =>
  market.places.filter((p) =>
    [market.searches, market.prices, market.ratings].some((l) => l.some((x) => x.placeId === p.id)),
  );

export function ordinal(n: number): string {
  const tens = n % 100;
  const end = tens > 10 && tens < 14 ? 'th' : (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
  return `${n}${end}`;
}

/** Where your brand stands in the results, counting from 1. */
export const positions = (search: Search, brandId: string): number[] =>
  search.results.flatMap((r, i) => (r.brandId === brandId ? [i + 1] : []));

export function positionText(search: Search, brandId: string): string {
  const at = positions(search, brandId);
  if (!at.length) return 'Not found';
  const text = search.byRow ? `${ordinal(at[0]!)} row` : at.slice(0, 3).map(ordinal).join(', ');
  return search.approx ? `About ${text}` : text;
}

export const listNames = (names: string[]): string =>
  names.length < 2 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

/** A paid ad of another brand that comes before yours, or anywhere when yours is not there. */
function adAhead(market: Market, search: Search): string | null {
  const mine = mineOf(market).id;
  const first = positions(search, mine)[0] ?? Infinity;
  const ad = search.results.find((r, i) => r.ad && r.brandId !== mine && i + 1 < first);
  return ad ? nameOf(market.brands, ad.brandId) || 'another brand' : null;
}

export function headline(market: Market, place: Place | null): string {
  const mine = mineOf(market);
  if (!place) {
    const [own, ...rivals] = tally(market) as [Tally, ...Tally[]];
    const top = [...rivals].sort((a, b) => b.seen - a.seen)[0];
    if (!own.checked && !top?.checked) return 'No places checked yet';
    if (!top?.checked) return `${mine.name} is in ${own.seen} of ${own.checked} places.`;
    return top.seen > own.seen
      ? `${top.brand.name} is in ${top.seen} of ${top.checked} places. ${mine.name} is in ${own.seen}.`
      : `${mine.name} is in ${own.seen} of ${own.checked} places. ${top.brand.name} is in ${top.seen}.`;
  }
  const mark = place.marks[mine.id];
  const search = market.searches.find((s) => s.placeId === place.id);
  const ad = search && adAhead(market, search);
  if (!mark) return `On ${place.name}, ${mine.name} is not checked yet`;
  if (mark === 'absent') {
    const rivals = comparedBrands(market).filter((b, i) => i && place.marks[b.id] === 'seen');
    if (!rivals.length) return `On ${place.name}, ${mine.name} was not found, and neither were its rivals`;
    const sold = rivals.length === 1 ? `${rivals[0]!.name} is sold` : `${rivals.length} rivals are sold`;
    return ad
      ? `On ${place.name}, ${mine.name} was not found, and ${ad} buys ads`
      : `On ${place.name}, ${sold} and ${mine.name} was not found`;
  }
  if (!search) return `On ${place.name}, ${mine.name} is on sale`;
  const at = positions(search, mine.id)[0];
  if (!at) return `On ${place.name}, ${mine.name} is on sale but was not seen for “${search.words}”`;
  if (ad) return `On ${place.name}, a paid ${ad} ad comes before ${mine.name} for “${search.words}”`;
  return foundText(market, place, search);
}

/** Where your brand first shows in a search that found it. */
export function foundText(market: Market, place: Place, search: Search): string {
  const mine = mineOf(market);
  const at = positions(search, mine.id)[0]!;
  if (at === 1) return `On ${place.name}, ${mine.name} comes first for “${search.words}”`;
  const about = search.approx ? 'about ' : '';
  return search.byRow
    ? `On ${place.name}, the first ${mine.name} is in ${about}row ${at} for “${search.words}”`
    : `On ${place.name}, the first ${mine.name} is ${about}${ordinal(at)} for “${search.words}”`;
}

/** The parts of the Market check page, so a figure can lead to what is behind it. */
export type Part = 'where' | 'gaps' | 'moves' | 'searches' | 'serving' | 'first' | 'ratings';

export interface Fact {
  /** Where the page shows what this figure is made of. */
  part: Part;
  label: string;
  value: string;
  detail: string;
  bad?: boolean;
}

const lowest = <T extends { amount: number | null }>(list: T[]): T | undefined =>
  list.filter((x) => x.amount !== null).sort((a, b) => a.amount! - b.amount!)[0];
const dated = (text: string, date: string) => [text, date && shortDate(date)].filter(Boolean).join(', ');

function priceFact(market: Market, prices: Price[], money: Money, everywhere: boolean): Fact {
  const mine = mineOf(market);
  const own = lowest(prices.filter((p) => p.brandId === mine.id));
  const rival = lowest(prices.filter((p) => p.brandId !== mine.id));
  const on = (p: Price) => (everywhere ? ` on ${nameOf(market.places, p.placeId)}` : '');
  if (!own)
    return {
      part: 'serving',
      label: 'Lowest price per serving',
      value: rival ? money(rival.amount!) : 'No data',
      detail: rival ? `${rival.item}${on(rival)}` : 'Add prices to compare',
    };
  return {
    part: 'serving',
    label: 'Price per serving',
    value: money(own.amount!),
    detail: rival ? `${rival.item} is ${money(rival.amount!)}${on(rival)}` : 'No rival price noted',
  };
}

function ratingFact(market: Market, placeId: string | null): Fact {
  const mine = mineOf(market);
  const list = market.ratings
    .filter((r) => r.count !== null && (!placeId || r.placeId === placeId))
    .sort((a, b) => b.count! - a.count!);
  const own = list.find((r) => r.brandId === mine.id);
  const rival = list.find((r) => r.brandId !== mine.id);
  const on = (id: string) => (placeId ? '' : ` on ${nameOf(market.places, id)}`);
  return {
    part: 'ratings',
    label: `${mine.name} ratings`,
    value: own ? own.count!.toLocaleString('en') : 'No data',
    detail: rival
      ? `${rival.item} has ${rival.count!.toLocaleString('en')}${on(rival.placeId)}`
      : own?.average != null
        ? `${own.average.toFixed(1)} on average`
        : 'No rival ratings noted',
  };
}

/** The search where your brand is found furthest down. */
export function lowestSearch(market: Market): Search | undefined {
  const mine = mineOf(market).id;
  return market.searches
    .filter((s) => positions(s, mine).length)
    .sort((a, b) => positions(b, mine)[0]! - positions(a, mine)[0]!)[0];
}

function searchFact(market: Market): Fact {
  const mine = mineOf(market);
  const total = market.searches.length;
  const found = market.searches.filter((s) => positions(s, mine.id).length).length;
  const low = lowestSearch(market);
  return {
    part: 'searches',
    label: `Searches that show ${mine.name}`,
    value: total ? `${found} of ${total}` : 'No data',
    detail: low
      ? `Lowest: ${low.approx ? 'about ' : ''}${ordinal(positions(low, mine.id)[0]!)}${low.byRow ? ' row' : ''} on ${nameOf(market.places, low.placeId)}`
      : total
        ? 'Not found in any of them'
        : 'Add a search to compare',
    bad: total > 0 && !found,
  };
}

/** The moves that wait for a decision, in the order of the plan. */
export const decisions = (market: Market, place: Place | null = null): Move[] =>
  market.phases.flatMap((phase) =>
    market.moves.filter(
      (m) => m.decide && m.phaseId === phase.id && (!place || m.placeIds.includes(place.id)),
    ),
  );

export function phaseText(phase: Phase): string {
  const { from, to, name } = phase;
  return from !== null && to !== null
    ? `Days ${from} to ${to}: ${name}`
    : from !== null
      ? `From day ${from}: ${name}`
      : name;
}

/** Places that sell a rival and not your brand, with the rivals seen there. */
export const gapList = (market: Market): { place: Place; rivals: string[] }[] =>
  market.places
    .filter((p) => isGap(market, p))
    .map((place) => ({
      place,
      rivals: comparedBrands(market)
        .slice(1)
        .filter((b) => place.marks[b.id] === 'seen')
        .map((b) => b.name),
    }));

export function facts(market: Market, place: Place | null, money: Money): Fact[] {
  const mine = mineOf(market);
  if (!place) {
    const gaps = market.places.filter((p) => isGap(market, p)).length;
    const pack = lowest(market.packs.filter((p) => p.brandId === mine.id));
    const other = lowest(market.packs.filter((p) => p.brandId !== mine.id));
    return [
      {
        part: 'gaps',
        label: 'Gaps',
        value: String(gaps),
        detail: `places sell a rival and not ${mine.name}`,
        bad: gaps > 0,
      },
      searchFact(market),
      priceFact(market, market.prices, money, true),
      {
        part: 'first',
        label: `Smallest ${mine.name} purchase`,
        value: pack ? money(pack.amount!) : 'No data',
        detail: other ? `${other.item} is ${money(other.amount!)}` : 'No rival purchase noted',
      },
      ratingFact(market, null),
    ];
  }
  const mark = place.marks[mine.id];
  const search = market.searches.find((s) => s.placeId === place.id);
  const checked = comparedBrands(market).filter((b, i) => i && place.marks[b.id]);
  const seen = checked.filter((b) => place.marks[b.id] === 'seen');
  const list: Fact[] = [
    {
      part: 'where',
      label: `${mine.name} on sale`,
      value: mark === 'seen' ? 'Yes' : mark === 'absent' ? 'Not found' : 'Not checked',
      detail: dated('', place.date),
      bad: mark === 'absent',
    },
  ];
  if (search) {
    const value = positionText(search, mine.id);
    const shown = search.results.length;
    list.push({
      part: 'searches',
      label: `Place for “${search.words}”`,
      value,
      detail: dated(shown ? `${shown} ${search.byRow ? 'rows' : 'results'} noted` : '', search.date),
      bad: value === 'Not found',
    });
  }
  list.push(
    priceFact(
      market,
      market.prices.filter((p) => p.placeId === place.id),
      money,
      false,
    ),
    {
      part: 'where',
      label: 'Rivals on sale',
      value: checked.length ? `${seen.length} of ${checked.length}` : 'No data',
      detail: seen.length ? listNames(seen.map((b) => b.name)) : 'None seen',
    },
  );
  const ads = search?.results.filter((r) => r.ad) ?? [];
  if (market.ratings.some((r) => r.placeId === place.id && r.count !== null))
    list.push(ratingFact(market, place.id));
  else if (search?.results.length)
    list.push({
      part: 'searches',
      label: 'Paid ads in that search',
      value: ads.length ? `${ads.length} of ${search.results.length}` : 'None seen',
      detail: listNames([...new Set(ads.map((r) => nameOf(market.brands, r.brandId) || 'another brand'))]),
    });
  return list;
}

/** One letter for each brand, never the same one twice: Limitless is L, and LyteSpeed after it is Y. */
export function letters(market: Market): Map<string, string> {
  const used = new Set<string>();
  return new Map(
    market.brands.map((b) => {
      const all = [...b.name.toLocaleUpperCase('en')].filter((c) => /\p{L}|\p{N}/u.test(c));
      const letter = all.find((c) => !used.has(c)) ?? String(used.size + 1);
      used.add(letter);
      return [b.id, letter] as const;
    }),
  );
}

export interface Basis {
  /** First and last day anything was checked. */
  dates: string;
  checked: number;
  /** Findings entered or changed on this page. */
  own: number;
}

/** What the findings rest on. Plans and notes are opinions, so they do not count here. */
export function basis(market: Market): Basis {
  const all = [
    ...market.places,
    ...market.searches,
    ...market.prices,
    ...market.packs,
    ...market.ratings,
    ...market.fixes,
  ];
  const first = all.filter((x) => x.by === 'checked');
  const days = (first.length ? first : all)
    .map((x) => x.date)
    .filter(Boolean)
    .sort();
  const [from, to] = [days[0], days.at(-1)];
  return {
    dates: !from || !to ? '' : from === to ? longDate(to) : `${shortDate(from)} to ${longDate(to)}`,
    checked: first.length,
    own: all.length - first.length,
  };
}

/** Places that sell a rival and not yours, of the same kinds as the channels you already sell on. */
export function openDoors(data: Dataset): string[] {
  const { market, channels } = data;
  const isChannel = (p: Place) => channels.some((c) => c.name.toLowerCase() === p.name.toLowerCase());
  const kinds = new Set(market.places.filter(isChannel).map((p) => p.group));
  return market.places
    .filter((p) => isGap(market, p) && !isChannel(p) && (!kinds.size || kinds.has(p.group)))
    .map((p) => p.name);
}
