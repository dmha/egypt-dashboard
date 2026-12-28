/**
 * The findings the dashboard starts with: what was seen on public pages and apps from 23 to 28 December 2026.
 * They are ordinary data. The page can change, import, replace or empty every one of them, and nothing
 * outside this folder names a brand, a place or a price.
 */
import type { Brand, Fix, Market, Move, Pack, Place, Price, Rating, Search, Settings } from '../model/types';

export const START_SETTINGS: Settings = {
  title: 'Arise Zero, Egypt',
  currency: 'EGP',
  planStart: '2027-01-04',
  limits: { behindPlan: 5, inStock: 85, margin: 10 },
};

const D23 = '2026-12-23';
const D24 = '2026-12-24';
const D27 = '2026-12-27';
const D28 = '2026-12-28';
const by = 'checked' as const;

const BRANDS: Brand[] = [
  { id: 'arise', name: 'Arise', compared: true, by },
  { id: 'limitless', name: 'Limitless', compared: true, by },
  { id: 'lytespeed', name: 'LyteSpeed', compared: true, by },
  { id: 'waterkind', name: 'Waterkind', compared: true, by },
  { id: 'dose', name: 'Dose', compared: false, by },
];

/** S seen, N not found, - not checked. One letter for each compared brand, in the order above. */
const place = (
  id: string,
  name: string,
  group: string,
  marks: string,
  date: string,
  note = '',
  target = '',
) =>
  ({
    id,
    name,
    group,
    marks: Object.fromEntries(
      [...marks].flatMap((m, i) => (m === '-' ? [] : [[BRANDS[i]!.id, m === 'S' ? 'seen' : 'absent']])),
    ),
    date,
    note,
    target,
    by,
  }) as Place;

const MARKETPLACES = 'Marketplaces';
const APPS = 'Apps and groceries';
const PHARMACIES = 'Pharmacies';
const SPORTS = 'Sports-nutrition shops';

const PLACES: Place[] = [
  place(
    'noon',
    'noon',
    MARKETPLACES,
    'SSSN',
    D23,
    'Arise: 3 flavours',
    'First 10 for “hydration”, and 50 or more ratings per flavour',
  ),
  place(
    'amazon-egypt',
    'Amazon Egypt',
    MARKETPLACES,
    'SSSS',
    D23,
    'New Cairo. Arise: 3 flavours',
    'Arise first on its own name',
  ),
  place('jumia', 'Jumia', MARKETPLACES, 'NSSN', D23),
  place(
    'breadfast',
    'Breadfast',
    APPS,
    'SSSS',
    D23,
    'Cairo. Arise: 4 flavours, no offer. Some Waterkind cans are 40% off',
    'First 5 for “electrolytes”, with 95% availability',
  ),
  place(
    'rabbit',
    'Rabbit',
    APPS,
    'SSSS',
    D27,
    'Cairo. Arise: 4 flavours, 23 Dec. Limitless: 1 product, 24 Dec. LyteSpeed: 27 Dec. Rival offers up to 40% off',
    '95% availability, and a clear result from the search ad test',
  ),
  place(
    'talabat-mart',
    'talabat mart',
    APPS,
    'NSSS',
    D23,
    'Maadi. LyteSpeed seen on the website',
    'Live, with 95% availability',
  ),
  place('noon-minutes', 'Noon Minutes', APPS, 'NSNS', D24, 'Cairo', 'Live with two flavours'),
  place('amazon-now', 'Amazon Now', APPS, 'NSSS', D24, 'New Cairo 23 Dec, Maadi 24 Dec'),
  place('carrefour-egypt', 'Carrefour Egypt', APPS, 'NNNN', D23, 'Website only'),
  place('gourmet-egypt', 'Gourmet Egypt', APPS, 'NNNS', D23),
  place('seif', 'Seif', PHARMACIES, 'NSNN', D23),
  place('chefaa', 'Chefaa', PHARMACIES, 'NSSN', D23, 'Web search results only'),
  place('dr-ahmed-elezaby', 'Dr Ahmed Elezaby', PHARMACIES, 'NSNN', D23, 'Limitless listed as out of stock'),
  place('al-fouad', 'Al Fouad', PHARMACIES, 'NSNN', D23),
  place('elezaby-pharmacies', 'Elezaby Pharmacies', PHARMACIES, 'NSNN', D24),
  place('wayup-sports', 'Wayup Sports', SPORTS, 'SSSS', D23),
  place('ifit', 'iFit', SPORTS, 'NSSS', D23),
  place('my-fitness-bag', 'My Fitness Bag', SPORTS, 'NSNN', D23),
  place('gofit', 'GoFit', SPORTS, 'NNSN', D23),
  place('sporter', 'Sporter', SPORTS, 'NNSN', D23),
];

const CODES: Record<string, string | null> = {
  A: 'arise',
  L: 'limitless',
  W: 'waterkind',
  D: 'dose',
  x: null,
};
/** Results in order. A plus sign marks a paid ad, and x a brand that was not noted. */
const search = (
  placeId: string,
  words: string,
  date: string,
  results: string,
  more: Partial<Pick<Search, 'byRow' | 'approx' | 'note'>> = {},
): Search => ({
  id: `${placeId}-1`,
  placeId,
  words,
  date,
  results: [...results.matchAll(/([ALWDx])(\+?)/g)].map((m) => ({
    brandId: CODES[m[1]!]!,
    ad: m[2] === '+',
  })),
  byRow: false,
  approx: false,
  note: '',
  ...more,
  by,
});

const SEARCHES: Search[] = [
  search('noon', 'electrolytes', D27, 'AAxxxxxxxxxxxA'),
  search('breadfast', 'electrolytes', D23, 'LLWWLWWLWWWA', { approx: true }),
  search('rabbit', 'electrolyte', D27, 'WWWWWWA'),
  search('noon-minutes', 'electrolyte', D24, 'W+WW+WW+D'),
  search('amazon-now', 'electrolyte', D24, '', { note: 'Limitless, LyteSpeed and Waterkind show' }),
  search('amazon-egypt', 'Arise', D23, 'L+A', { note: 'The Arise listings follow the ad' }),
  search('talabat-mart', 'Arise Zero', D23, '', {
    note: 'Maadi check: no results there. Limitless and Waterkind are sold in the app',
  }),
];

const price = (
  placeId: string,
  brandId: string,
  item: string,
  amount: number,
  date: string,
  before: number | null = null,
): Price => ({
  id: `${placeId}-${brandId}`,
  placeId,
  brandId,
  item,
  amount,
  before,
  date,
  by,
});
const PRICES: Price[] = [
  price('noon', 'arise', 'Arise Zero', 30, D23),
  price('noon', 'limitless', 'Limitless Original', 24.83, D23, 29.17),
  price('breadfast', 'arise', 'Arise Zero', 30, D23),
  price('breadfast', 'limitless', 'Limitless Original', 29.17, D23),
  price('breadfast', 'waterkind', 'Waterkind sachets', 32.5, D23),
  price('rabbit', 'arise', 'Arise Zero', 30, D23),
  price('rabbit', 'waterkind', 'Waterkind single sachet (trial price)', 36.75, D23),
  price('noon-minutes', 'limitless', 'Limitless Original', 26.96, D24),
  price('noon-minutes', 'waterkind', 'Waterkind single sachet (trial price)', 36.75, D24),
  price('amazon-now', 'limitless', 'Limitless Original', 29.17, D24),
  price('amazon-now', 'waterkind', 'Waterkind single sachet (trial price)', 37.38, D24),
  price('amazon-egypt', 'arise', 'Arise Zero', 30, D23),
];

const pack = (brandId: string, item: string, amount: number, date = ''): Pack => ({
  id: item.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
  brandId,
  item,
  amount,
  date,
  by,
});
const PACKS: Pack[] = [
  pack('arise', 'Arise, box of 5', 150, D23),
  pack('waterkind', 'Waterkind sachet', 36.75, D23),
  pack('limitless', 'Limitless stick', 32),
  pack('lytespeed', 'LyteSpeed stick', 27),
  pack('waterkind', 'Waterkind can', 24, D23),
];

const rating = (
  id: string,
  placeId: string,
  brandId: string,
  item: string,
  count: number,
  average: number | null = null,
): Rating => ({
  id,
  placeId,
  brandId,
  item,
  count,
  average,
  date: D23,
  by,
});
const RATINGS: Rating[] = [
  rating('noon-glow', 'noon', 'limitless', 'Limitless Glow', 354),
  rating('noon-original', 'noon', 'limitless', 'Limitless Original', 153),
  rating('noon-arise', 'noon', 'arise', 'Arise, 3 flavours', 13),
  rating('amazon-tangerine', 'amazon-egypt', 'arise', 'Arise Tangerine', 11, 5),
];

const fix = (id: string, label: string, text: string, placeIds: string[], main = false, date = D23): Fix => ({
  id,
  label,
  text,
  placeIds,
  main,
  date,
  by,
});
const FIXES: Fix[] = [
  fix(
    'ages',
    'Two ages, one flavour',
    'Tangerine says 3 years + on noon and 1 year + on Breadfast.',
    ['noon', 'breadfast'],
    true,
  ),
  fix('noon-pages', 'noon', 'Fruit Punch and Tangerine pages list only a shelf life.', ['noon'], true),
  fix('noon-arabic', 'noon', 'Two Arabic titles have wording errors.', ['noon']),
  fix('noon-hydration', 'noon', '“Hydration” does not bring up Arise on the first page.', ['noon']),
  fix(
    'amazon-titles',
    'Amazon Egypt',
    'One title says “Blueberry”. The brand site has only Blue Raspberry.',
    ['amazon-egypt'],
    true,
    D28,
  ),
  fix('breadfast-title', 'Breadfast', 'The Blue Raspberry title is misspelled.', ['breadfast'], true),
  fix('breadfast-box', 'Breadfast', 'Blue Raspberry has a different box design from the other flavours.', [
    'breadfast',
  ]),
  fix('b12', 'Pack facts', 'Vitamin B12 shows as 2.4 mg in one listing. The pack picture says 2.4 mcg.', [], true),
];

/** What was seen behind each decision. */
const WHY: Record<string, string> = {
  age: 'Tangerine says 3 years + on noon and 1 year + on Breadfast.',
  minutes: 'Five of the first six results are Waterkind, and three of those are paid ads.',
  rabbit: 'Waterkind fills the first six results. The smallest Arise purchase there is a box at EGP 150.',
};
const move = (
  id: string,
  phaseId: string,
  label: string,
  text: string,
  placeIds: string[],
  decide = '',
  main = true,
): Move => ({
  id,
  phaseId,
  label,
  text,
  decide,
  why: WHY[id] ?? '',
  placeIds,
  main,
  by,
});
const MOVES: Move[] = [
  move('age', 'facts', 'Age advice', 'One checked answer on every picture', ['noon', 'breadfast'], 'wording'),
  move('noon-pages', 'facts', 'noon', 'Full pages in Arabic and English', ['noon']),
  move('amazon-titles', 'facts', 'Amazon Egypt', 'Settle the flavour names and check every title', [
    'amazon-egypt',
  ]),
  move(
    'rabbit',
    'seen',
    'Rabbit',
    'Test search ads and give out samples, inside a stage budget of EGP 15–30k including page fixes',
    ['rabbit'],
    'ad budget',
  ),
  move('ramadan', 'seen', 'Ramadan stock', 'Ready on noon, Breadfast and Rabbit by 25 January', [
    'noon',
    'breadfast',
    'rabbit',
  ]),
  move(
    'pharmacies',
    'seen',
    'Pharmacies',
    'Pitch Seif and Elezaby first, pilot branches only. Stage budget EGP 40–80k cash, excluding stock',
    ['seif', 'elezaby-pharmacies'],
    'listing terms',
  ),
  move(
    'breadfast',
    'doors',
    'Breadfast',
    'Buy search ads only if the Rabbit test pays back, capped inside the stage budget',
    ['breadfast'],
    'ad budget',
  ),
  move('talabat', 'doors', 'talabat mart', 'Agree a trial with two flavours. With Noon Minutes, stage budget EGP 20–40k cash, excluding stock', ['talabat-mart']),
  move(
    'minutes',
    'doors',
    'Noon Minutes',
    'Agree a trial with two flavours and a search ad',
    ['noon-minutes'],
    'ad budget',
  ),
  move(
    'now',
    'later',
    'Amazon Now',
    'Ask to join once the Amazon titles are right',
    ['amazon-now'],
    '',
    false,
  ),
];

const NOTES = [
  'Cost plan: EGP 75–150k cash over 90 days, excluding stock, in three stages. Stage 1, fix and test: EGP 15–30k. Stage 2, talabat mart and Noon Minutes: EGP 20–40k. Stage 3, two pharmacy chains: EGP 40–80k. Each stage is conditional on the previous stage results.',
  'These are planning budgets and negotiation caps, not platform quotes. The final figure for each door is confirmed with the buyer before any commitment. Stock is working capital, separate from fees.',
  'Price view: per-serving prices and single-sachet trial prices are different comparisons. The single sachet is the cost of a first trial, not a serving price.',
  '“Not found” means the brand did not show in the app, on the pages that opened, or in web searches of that shop.',
  'Apps show a different range by area: Amazon Egypt in New Cairo, Amazon Now in New Cairo and Maadi, talabat mart in Maadi, the others in Cairo.',
  'Noon Minutes, Amazon Now in Maadi and Elezaby Pharmacies were checked on 24 December, the noon and Rabbit searches on 27 December, the Amazon title on 28 December, and everything else on 23 December.',
  'The Breadfast position is approximate, and results move from day to day.',
  'LyteSpeed and Waterkind on Amazon Egypt, and all of Chefaa, were seen in web search results only.',
  'Servings differ in size and formula, so prices compare the cost to try, not equal products.',
  'The platforms’ buyers decide what goes live and when.',
];

export const startMarket = (): Market => ({
  brands: BRANDS,
  places: PLACES,
  searches: SEARCHES,
  prices: PRICES,
  packs: PACKS,
  ratings: RATINGS,
  fixes: FIXES,
  moves: MOVES,
  phases: [
    { id: 'facts', name: 'fix the facts', from: 1, to: 14, by },
    { id: 'seen', name: 'get seen', from: 15, to: 45, by },
    { id: 'doors', name: 'grow', from: 46, to: 90, by },
    { id: 'later', name: 'After the Amazon titles are fixed', from: null, to: null, by },
  ],
  notes: NOTES.map((text, i) => ({ id: `note-${i + 1}`, text, by })),
});
