/**
 * What was seen on public pages and apps on 23 and 24 December 2026.
 * These are dated observations, so the page shows them and never edits them.
 * Counts and gaps are worked out below, not typed in.
 */
export const BRANDS = ['Arise', 'Limitless', 'LyteSpeed', 'Waterkind'] as const;

/** S seen, N not found, Q not checked. One letter for each brand, in the order above. */
export interface Place {
  name: string;
  marks: string;
  date: string;
  note?: string;
}
export interface PlaceGroup {
  name: string;
  places: Place[];
}

export const PLACE_GROUPS: PlaceGroup[] = [
  {
    name: 'Marketplaces',
    places: [
      { name: 'noon', marks: 'SSSN', date: '23 Dec', note: 'Arise: 3 flavours' },
      { name: 'Amazon Egypt', marks: 'SSSS', date: '23 Dec', note: 'New Cairo. Arise: 3 flavours' },
      { name: 'Jumia', marks: 'NSSN', date: '23 Dec' },
    ],
  },
  {
    name: 'Apps and groceries',
    places: [
      { name: 'Breadfast', marks: 'SSSS', date: '23 Dec', note: 'Cairo. Arise: 4 flavours' },
      {
        name: 'Rabbit',
        marks: 'SSQS',
        date: '23 and 24 Dec',
        note: 'Cairo. Arise: 4 flavours. Limitless: 1 product',
      },
      { name: 'talabat mart', marks: 'NSSS', date: '23 Dec', note: 'Maadi. LyteSpeed seen on the website' },
      { name: 'Noon Minutes', marks: 'NSNS', date: '24 Dec', note: 'Cairo' },
      { name: 'Amazon Now', marks: 'NSSS', date: '23 and 24 Dec', note: 'New Cairo and Maadi' },
      { name: 'Carrefour Egypt', marks: 'NNNN', date: '23 Dec', note: 'Website only' },
      { name: 'Gourmet Egypt', marks: 'NNNS', date: '23 Dec' },
    ],
  },
  {
    name: 'Pharmacies',
    places: [
      { name: 'Seif', marks: 'NSNN', date: '23 Dec' },
      { name: 'Chefaa', marks: 'NSSN', date: '23 Dec', note: 'Web search results only' },
      { name: 'Dr Ahmed Elezaby', marks: 'NSNN', date: '23 Dec', note: 'Limitless listed as out of stock' },
      { name: 'Al Fouad', marks: 'NSNN', date: '23 Dec' },
      { name: 'Elezaby Pharmacies', marks: 'NSNN', date: '24 Dec' },
    ],
  },
  {
    name: 'Sports-nutrition shops',
    places: [
      { name: 'Wayup Sports', marks: 'SSSS', date: '23 Dec' },
      { name: 'iFit', marks: 'NSSS', date: '23 Dec' },
      { name: 'My Fitness Bag', marks: 'NSNN', date: '23 Dec' },
      { name: 'GoFit', marks: 'NNSN', date: '23 Dec' },
      { name: 'Sporter', marks: 'NNSN', date: '23 Dec' },
    ],
  },
];

export const PLACES = PLACE_GROUPS.flatMap((g) => g.places);
export const isGap = (p: Place) => p.marks[0] === 'N' && p.marks.slice(1).includes('S');
export const GAPS = PLACES.filter(isGap);
export const COUNTS = BRANDS.map((brand, i) => ({
  brand,
  seen: PLACES.filter((p) => p.marks[i] === 'S').length,
  checked: PLACES.filter((p) => p.marks[i] !== 'Q').length,
}));

export type Platform =
  'noon' | 'Breadfast' | 'Rabbit' | 'Amazon Egypt' | 'talabat mart' | 'Noon Minutes' | 'Amazon Now';
export type View = Platform | 'All';
export const PLATFORMS: Platform[] = [
  'noon',
  'Breadfast',
  'Rabbit',
  'Amazon Egypt',
  'talabat mart',
  'Noon Minutes',
  'Amazon Now',
];

const [arise, limitless, lytespeed, waterkind] = COUNTS as [
  (typeof COUNTS)[0],
  (typeof COUNTS)[0],
  (typeof COUNTS)[0],
  (typeof COUNTS)[0],
];

export const HEADLINES: Record<View, string> = {
  All: `Limitless is in ${limitless.seen} of ${limitless.checked} places. Arise is in ${arise.seen}.`,
  noon: 'On noon, shoppers find Arise for “electrolytes” but not for “hydration”',
  Breadfast: 'On Breadfast, all four flavours are live, but the first Arise is about 12th',
  Rabbit: 'On Rabbit, the first Arise is in the fifth row, behind Waterkind',
  'Amazon Egypt': 'On Amazon, a paid Limitless ad opens the search for Arise',
  'talabat mart': 'On talabat mart, rivals are sold and Arise was not found',
  'Noon Minutes': 'On Noon Minutes, Arise was not found, and Waterkind buys ads',
  'Amazon Now': 'On Amazon Now, three rivals are sold and Arise was not found',
};

type Fact = [label: string, value: string, detail: string];
export const FACTS: Record<View, Fact[]> = {
  All: [
    [
      'Places that sell Arise',
      `${arise.seen} of ${arise.checked}`,
      `Limitless ${limitless.seen}, LyteSpeed ${lytespeed.seen} of ${lytespeed.checked}, Waterkind ${waterkind.seen}`,
    ],
    ['First Arise on Breadfast', 'About 12th', 'for “electrolytes”, 23 Dec'],
    ['Price per serving', 'EGP 30', 'Limitless Original is about EGP 29 on Breadfast, 23 Dec'],
    ['Smallest Arise purchase', 'EGP 150', 'on the apps. One Waterkind sachet is EGP 36.75'],
    ['Arise ratings on noon', '13', 'across 3 flavours. Limitless Glow has 354, 23 Dec'],
  ],
  noon: [
    ['Arise on sale', '3 flavours', '23 Dec'],
    ['Place for “electrolytes”', '2nd, 4th, 5th', 'Not on the first page for “hydration”'],
    ['Price per serving', 'EGP 30', 'Limitless Original is about EGP 25 on offer'],
    ['Box price', 'EGP 150 for 5', 'Limitless Original is EGP 149 for 6'],
    ['Arise ratings', '13', 'Limitless Glow has 354'],
  ],
  Breadfast: [
    ['Arise on sale', '4 flavours', '23 Dec'],
    ['Place for “electrolytes”', 'About 12th', 'of 29 results'],
    ['Price per serving', 'EGP 30', 'Limitless Original is about EGP 29'],
    ['Smallest Arise purchase', 'EGP 150', 'Waterkind cans start at EGP 24 on offer'],
    ['Arise offers', 'None seen', 'Some Waterkind cans are 40% off'],
  ],
  Rabbit: [
    ['Arise on sale', '4 flavours', '23 Dec. Limitless has 1 product'],
    ['Place for “electrolyte”', 'Fifth row', '24 Dec'],
    ['Price per serving', 'EGP 30', 'Waterkind single sachet is EGP 36.75'],
    ['Smallest Arise purchase', 'EGP 150', 'A single sachet could open the door'],
    ['Rival offers', 'Up to 40% off', 'seen on the first screen'],
  ],
  'Amazon Egypt': [
    ['Arise on sale', '3 flavours', 'New Cairo, 23 Dec'],
    ['Search for “Arise”', 'A rival first', 'A paid Limitless ad opens it'],
    ['Price per serving', 'EGP 30', '23 Dec'],
    ['Titles without the brand', '2 of 3', 'Fruit Punch and Blue Raspberry'],
    ['Tangerine rating', '5.0', 'from 11 ratings'],
  ],
  'talabat mart': [
    ['Arise on sale', 'Not found', 'Maadi, 23 Dec'],
    ['Search for “Arise Zero”', 'No results', 'in the app'],
    ['Limitless', 'Seen', '23 Dec'],
    ['LyteSpeed', 'Seen', 'on the website'],
    ['Waterkind', 'Seen', '23 Dec'],
  ],
  'Noon Minutes': [
    ['Arise on sale', 'Not found', 'Cairo, 24 Dec'],
    ['First 6 results', '5 Waterkind', 'for “electrolyte”'],
    ['Paid ads', '3 of the first 6', 'all Waterkind'],
    ['Limitless per stick', 'EGP 27', 'about, Original'],
    ['Waterkind single sachet', 'EGP 36.75', '24 Dec'],
  ],
  'Amazon Now': [
    ['Arise on sale', 'Not found', 'New Cairo 23 Dec, Maadi 24 Dec'],
    ['Rivals seen', '3', 'for “electrolyte” in Maadi'],
    ['Limitless per stick', 'EGP 29', 'about, Original'],
    ['Waterkind single sachet', 'EGP 37.38', '24 Dec'],
    ['LyteSpeed', 'Seen', '24 Dec'],
  ],
};

export const PHASES = [
  'Days 1 to 14: fix the facts',
  'Days 15 to 45: get seen',
  'Days 46 to 90: open new doors',
] as const;
/** onlyHere: shown on its own platform, not in the full list. */
export interface Move {
  phase: 0 | 1 | 2;
  platforms: Platform[];
  label: string;
  text: string;
  decide?: string;
  onlyHere?: boolean;
}
export const MOVES: Move[] = [
  {
    phase: 0,
    platforms: ['noon', 'Breadfast'],
    label: 'Age advice',
    text: 'One checked answer on every picture',
    decide: 'wording',
  },
  { phase: 0, platforms: ['noon'], label: 'noon', text: 'Full pages in Arabic and English' },
  { phase: 0, platforms: ['Amazon Egypt'], label: 'Amazon Egypt', text: '“Arise Zero” in every title' },
  { phase: 0, platforms: [], label: 'Brand site', text: 'Correct the age and vitamin facts' },
  {
    phase: 1,
    platforms: ['Breadfast'],
    label: 'Breadfast',
    text: 'Ask for a better place for “electrolytes”',
  },
  { phase: 1, platforms: [], label: 'Pharmacies', text: 'Pitch two chains or apps' },
  {
    phase: 1,
    platforms: ['noon', 'Breadfast', 'Rabbit'],
    label: 'Ramadan stock',
    text: 'Ready on noon, Breadfast and Rabbit by 25 January',
  },
  { phase: 2, platforms: ['talabat mart'], label: 'talabat mart', text: 'Go live with two flavours' },
  {
    phase: 2,
    platforms: ['Noon Minutes'],
    label: 'Noon Minutes',
    text: 'Go live with two flavours and a search ad',
    decide: 'ad budget',
  },
  {
    phase: 2,
    platforms: ['Rabbit'],
    label: 'Rabbit',
    text: 'Rise in search and test a single sachet',
    decide: 'margin',
  },
  {
    phase: 2,
    platforms: ['Amazon Now'],
    label: 'Amazon Now',
    text: 'Ask to join once the Amazon titles are right',
    onlyHere: true,
  },
];

export const TARGETS: Partial<Record<View, string>> = {
  noon: 'First 10 for “hydration”, and 50 or more ratings per flavour',
  Breadfast: 'First 5 for “electrolytes”, with 95% availability',
  Rabbit: '95% availability, and a clear result from the single-sachet test',
  'Amazon Egypt': 'Arise first on its own name',
  'talabat mart': 'Live, with 95% availability',
  'Noon Minutes': 'Live with two flavours',
};

export const RESULT_NAMES = {
  A: 'Arise',
  L: 'Limitless',
  W: 'Waterkind',
  D: 'Dose',
  x: 'Another brand, or not noted',
} as const;
export type ResultMark = keyof typeof RESULT_NAMES;
export interface Search {
  platform: Platform;
  words: string;
  date: string;
  place: string;
  good: boolean;
  results: { mark: ResultMark; ad?: boolean }[];
  byRow?: boolean;
  note?: string;
}
const marks = (text: string) =>
  [...text.matchAll(/([ALWDx])(\+?)/g)].map((m) => ({ mark: m[1] as ResultMark, ad: m[2] === '+' }));
export const SEARCHES: Search[] = [
  {
    platform: 'noon',
    words: 'electrolytes',
    date: '23 Dec',
    place: '2nd, 4th, 5th',
    good: true,
    results: marks('xAxAA'),
  },
  {
    platform: 'Breadfast',
    words: 'electrolytes',
    date: '23 Dec',
    place: 'About 12th',
    good: true,
    results: marks('LLWWLWWLWWWA'),
  },
  {
    platform: 'Rabbit',
    words: 'electrolyte',
    date: '24 Dec',
    place: 'Fifth row',
    good: true,
    results: marks('WxxxA'),
    byRow: true,
  },
  {
    platform: 'Noon Minutes',
    words: 'electrolyte',
    date: '24 Dec',
    place: 'Not found',
    good: false,
    results: marks('W+WW+WW+D'),
  },
  {
    platform: 'Amazon Now',
    words: 'electrolyte',
    date: '24 Dec',
    place: 'Not found',
    good: false,
    results: [],
    note: 'Limitless, LyteSpeed and Waterkind show',
  },
  {
    platform: 'Amazon Egypt',
    words: 'Arise',
    date: '23 Dec',
    place: 'Behind a rival',
    good: false,
    results: marks('L+'),
    note: 'Then the Arise listings',
  },
  {
    platform: 'talabat mart',
    words: 'Arise Zero',
    date: '23 Dec',
    place: 'No results',
    good: false,
    results: [],
    note: 'Limitless and Waterkind are sold in the app',
  },
];

export interface Price {
  name: string;
  value: number;
  label: string;
  withoutOffer?: number;
}
export const PRICES: { platform: Platform; note?: string; items: Price[] }[] = [
  {
    platform: 'noon',
    items: [
      { name: 'Arise Zero', value: 30, label: '30' },
      { name: 'Limitless Original', value: 24.83, label: '25', withoutOffer: 29.17 },
    ],
  },
  {
    platform: 'Breadfast',
    items: [
      { name: 'Arise Zero', value: 30, label: '30' },
      { name: 'Limitless Original', value: 29.17, label: '29' },
      { name: 'Waterkind sachets', value: 32.5, label: '32.50' },
    ],
  },
  {
    platform: 'Rabbit',
    items: [
      { name: 'Arise Zero', value: 30, label: '30' },
      { name: 'Waterkind single', value: 36.75, label: '36.75' },
    ],
  },
  {
    platform: 'Noon Minutes',
    note: 'no Arise yet',
    items: [
      { name: 'Limitless Original', value: 26.96, label: '27' },
      { name: 'Waterkind single', value: 36.75, label: '36.75' },
    ],
  },
  {
    platform: 'Amazon Now',
    note: 'no Arise yet',
    items: [
      { name: 'Limitless Original', value: 29.17, label: '29' },
      { name: 'Waterkind single', value: 37.38, label: '37.38' },
    ],
  },
  { platform: 'Amazon Egypt', items: [{ name: 'Arise Zero', value: 30, label: '30' }] },
];
export const FIRST_PURCHASE: Price[] = [
  { name: 'Arise, box of 5', value: 150, label: '150' },
  { name: 'Waterkind sachet', value: 36.75, label: '36.75' },
  { name: 'Limitless stick', value: 32, label: '32' },
  { name: 'LyteSpeed stick', value: 27, label: '27' },
  { name: 'Waterkind can', value: 24, label: '24' },
];
export const RATINGS: Price[] = [
  { name: 'Limitless Glow', value: 354, label: '354' },
  { name: 'Limitless Original', value: 153, label: '153' },
  { name: 'Arise, 3 flavours', value: 13, label: '13' },
];

export interface Fix {
  platforms: Platform[];
  label: string;
  text: string;
  top?: boolean;
}
export const FIXES: Fix[] = [
  {
    platforms: ['noon', 'Breadfast'],
    label: 'Two ages, one product',
    text: 'Tangerine says 3 years + on noon and 1 year + on Breadfast.',
    top: true,
  },
  {
    platforms: ['noon'],
    label: 'noon',
    text: 'Fruit Punch and Tangerine pages list only a shelf life.',
    top: true,
  },
  { platforms: ['noon'], label: 'noon', text: 'Two Arabic titles have wording errors.' },
  { platforms: ['noon'], label: 'noon', text: '“Hydration” does not bring up Arise on the first page.' },
  {
    platforms: ['Amazon Egypt'],
    label: 'Amazon Egypt',
    text: 'Fruit Punch and Blue Raspberry titles leave out the brand.',
    top: true,
  },
  {
    platforms: ['Breadfast'],
    label: 'Breadfast',
    text: 'The Blue Raspberry title is misspelled.',
    top: true,
  },
  {
    platforms: ['Breadfast'],
    label: 'Breadfast',
    text: 'Blue Raspberry has a different box design from the other flavours.',
  },
  {
    platforms: [],
    label: 'Brand site',
    text: 'Vitamin B12 is shown in mg. The pack picture shows mcg.',
    top: true,
  },
];

export const METHOD = [
  '“Not found” means the brand did not show in the app, on the pages that opened, or in web searches of that shop.',
  'Apps show a different range by area: Amazon Egypt in New Cairo, Amazon Now in New Cairo and Maadi, talabat mart in Maadi, the others in Cairo.',
  'Rabbit search, Noon Minutes, Amazon Now in Maadi and Elezaby Pharmacies were checked on 24 December, everything else on 23 December.',
  'The Breadfast position is approximate. LyteSpeed on Rabbit is not checked yet.',
  'LyteSpeed and Waterkind on Amazon Egypt, and all of Chefaa, were seen in web search results only.',
  'Servings differ in size and formula, so prices compare the cost to try, not equal products.',
  'The platforms’ buyers decide what goes live and when.',
];
