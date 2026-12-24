import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { startDataset } from '../src/data/sample';
import * as edit from '../src/model/edit';
import { selectRows, summarise } from '../src/model/metrics';
import { BrowserStore } from '../src/model/storage';
import type { Dataset } from '../src/model/types';
import { App } from '../src/ui/App';
import { change, moneyFormat, percent } from '../src/ui/format';
import { START_FILTER, resolveFilter } from '../src/ui/salesFilter';

const store = new BrowserStore();
const open = async (hash = '') => {
  cleanup();
  location.hash = hash;
  render(<App store={store} saved={await store.load()} />);
};
const go = async (name: string) => {
  const link = () => within(document.querySelector('.brand')! as HTMLElement).getByRole('link', { name });
  await userEvent.click(link());
  await waitFor(() => expect(link().getAttribute('aria-current')).toBe('page'));
};
const undo = () =>
  userEvent.click(
    within(document.querySelector('.tools')! as HTMLElement).getByRole('button', { name: 'Undo' }),
  );
const more = async (name: string) => {
  await userEvent.click(screen.getByRole('button', { name: 'More' }));
  await userEvent.click(screen.getByRole('button', { name }));
};
const tile = (name: string) => document.querySelector(`[data-kpi="${name}"]`)!.textContent!;
const kept = async () => (await store.load())!;
const retype = async (label: string | RegExp, text: string) => {
  const input = screen.getByLabelText(label);
  await userEvent.clear(input);
  if (text) await userEvent.type(input, text);
  await userEvent.tab();
};
/** The tiles must show exactly what the calculations give for the saved dataset. */
const expectTilesToMatch = (data: Dataset) => {
  const s = summarise(data, selectRows(data, resolveFilter(data, START_FILTER)));
  expect(tile('Sales')).toContain(moneyFormat(data.settings.currency).short(s.sales));
  expect(tile('Against plan')).toContain(change(s.againstPlan));
  expect(tile('In stock')).toContain(percent(s.inStockPct));
  if (s.margin.rate !== null)
    expect(tile('Margin after fees and ads')).toContain(percent(s.margin.rate * 100));
};
const importText = async (text: string) => {
  await userEvent.click(screen.getByRole('button', { name: 'Import' }));
  await userEvent.upload(
    screen.getByLabelText('Choose a file'),
    new File([text], 'mine.csv', { type: 'text/csv' }),
  );
};

beforeEach(() => localStorage.clear());
window.scrollTo = () => {};
// Newer browsers return a promise from this, so the tests do too.
Element.prototype.scrollIntoView = (() => Promise.resolve()) as unknown as Element['scrollIntoView'];
afterEach(cleanup);

describe('market check', () => {
  it('opens first, and every platform changes the page', async () => {
    await open();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Limitless is in 16 of 20 places. Arise is in 5.',
    );
    const names = [
      'noon',
      'Amazon Egypt',
      'Breadfast',
      'Rabbit',
      'talabat mart',
      'Noon Minutes',
      'Amazon Now',
    ];
    const seen = new Set<string>();
    for (const name of names) {
      await userEvent.click(screen.getByRole('button', { name }));
      seen.add(screen.getByRole('heading', { level: 1 }).textContent!);
      expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined|null/);
    }
    expect(seen.size).toBe(names.length);
  });

  it('follows a changed finding, marks it, and takes it back', async () => {
    await open('#data/market/places');
    await userEvent.selectOptions(screen.getByLabelText('Arise on Jumia'), 'Seen');
    await go('Market check');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Limitless is in 16 of 20 places. Arise is in 6.',
    );
    expect(screen.getByText('1 finding entered or changed here since')).toBeTruthy();
    expect(screen.getAllByText('Yours')).toHaveLength(1);
    await open('');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toContain('Arise is in 6.');
    await userEvent.click(screen.getByRole('link', { name: 'Edit places' }));
    await userEvent.selectOptions(await screen.findByLabelText('Arise on Jumia'), 'Not found');
    await undo();
    expect((screen.getByLabelText('Arise on Jumia') as HTMLSelectElement).value).toBe('seen');
  });

  it('adds a place, a search and a price, and gives the place its own view', async () => {
    await open('#data/market/places');
    await userEvent.click(screen.getByRole('button', { name: 'Add a place' }));
    const name = screen.getByLabelText('Place, New place');
    expect(document.activeElement).toBe(name);
    await retype('Place, New place', 'Corner shop');
    await userEvent.selectOptions(screen.getByLabelText('Arise on Corner shop'), 'Seen');
    await userEvent.click(screen.getByRole('link', { name: /^Searches/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Add a search' }));
    const card = [...document.querySelectorAll<HTMLElement>('.card')].at(-1)!;
    await userEvent.selectOptions(within(card).getByLabelText(/^Place,/), 'Corner shop');
    await userEvent.click(within(card).getByRole('button', { name: /^Add a result/ }));
    await userEvent.selectOptions(within(card).getByLabelText(/^Result 1,/), 'Limitless');
    await userEvent.click(within(card).getByRole('button', { name: /^Add a result/ }));
    await go('Market check');
    await userEvent.click(screen.getByRole('button', { name: 'Corner shop' }));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'On Corner shop, the first Arise is 2nd for “New search words”',
    );
  });

  it('keeps long entries closed until they are opened, with the keyboard too', async () => {
    await open('#data/market/searches');
    const line = screen.getByRole('button', { name: /on Breadfast/ });
    expect(line.getAttribute('aria-expanded')).toBe('false');
    expect(line.textContent).toContain('Arise: About 12th');
    expect(screen.queryByLabelText(/^Search words/)).toBeNull();
    line.focus();
    await userEvent.keyboard('{Enter}');
    expect(line.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getAllByLabelText(/^Search words/)).toHaveLength(1);
    await userEvent.click(line);
    expect(screen.queryByLabelText(/^Search words/)).toBeNull();
  });

  it('finds an entry in a long list', async () => {
    await open('#data/market/places');
    await userEvent.type(screen.getByLabelText('Find in places'), 'jum');
    expect(document.querySelectorAll('tr[data-item]')).toHaveLength(1);
    await userEvent.click(screen.getByRole('button', { name: 'Add a place' }));
    expect(document.querySelectorAll('tr[data-item]')).toHaveLength(21);
  });

  it('imports a list, and names what is wrong in it', async () => {
    await open('#data/market/places');
    await userEvent.click(screen.getByRole('button', { name: 'Import' }));
    await userEvent.upload(
      screen.getByLabelText('Choose a file'),
      new File(
        ['Place,Kind of place,Arise,Limitless\nJumia,Marketplaces,seen,seen\nShop X,Apps,maybe,seen\n'],
        'places.csv',
      ),
    );
    expect(await screen.findByText(/write seen, not found or not checked for Arise/)).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Import 1 line' }));
    expect((screen.getByLabelText('Arise on Jumia') as HTMLSelectElement).value).toBe('seen');
    await waitFor(async () => expect((await kept()).market.places).toHaveLength(20));
  });
});

describe('from a figure to what is behind it', () => {
  it('opens on the first decision, with the reason and what waits for it', async () => {
    await open();
    const box = () => screen.getByRole('region', { name: 'Decide first' });
    expect(box().textContent).toContain('Age advice: One checked answer on every picture');
    expect(box().textContent).toContain('Tangerine says 3 years + on noon and 1 year + on Breadfast.');
    expect(box().textContent).toContain('Days 1 to 14: fix the facts');
    await userEvent.click(within(box()).getByRole('button', { name: 'See the plan' }));
    expect(document.activeElement?.id).toBe('moves');
    await userEvent.click(screen.getByRole('button', { name: 'talabat mart' }));
    expect(screen.queryByRole('region', { name: 'Decide first' })).toBeNull();
  });

  it('leads every figure to its part of the page', async () => {
    await open();
    expect(tile('Searches that show Arise')).toContain('4 of 7');
    expect(tile('Searches that show Arise')).toContain('Lowest: about 12th on Breadfast');
    const press = (name: string) => userEvent.click(document.querySelector(`[data-kpi="${name}"]`)!);
    await press('Gaps');
    expect(document.activeElement?.id).toBe('where');
    expect(screen.getByRole('button', { name: '14 gaps' }).getAttribute('aria-pressed')).toBe('true');
    await press('Smallest Arise purchase');
    expect(document.activeElement?.id).toBe('prices');
    expect(screen.getByRole('button', { name: 'First purchase' }).getAttribute('aria-pressed')).toBe('true');
    await go('Sales');
    for (const button of document.querySelectorAll<HTMLElement>('.kpis button')) {
      await userEvent.click(button);
      expect(document.activeElement).not.toBe(button);
      expect(document.activeElement?.id).toBeTruthy();
    }
    const [first] = document.querySelectorAll<HTMLElement>('.line-button');
    const place = first!.querySelector('.p')!.textContent!;
    await userEvent.click(first!);
    expect(screen.getByRole('button', { name: place, pressed: true })).toBeTruthy();
  });
});

describe('present', () => {
  const title = () => screen.getByRole('heading', { level: 1 }).textContent;
  it('walks through the page with the keyboard, in order, and leaves on Escape', async () => {
    await open('#market');
    await userEvent.click(screen.getByRole('link', { name: 'Present' }));
    await screen.findByText('1 of 7');
    const seen = [title()];
    for (let i = 2; i <= 7; i++) {
      await userEvent.keyboard('{ArrowRight}');
      await screen.findByText(`${i} of 7`);
      seen.push(title());
      expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined|null/);
    }
    expect(seen[0]).toBe('Limitless is in 16 of 20 places. Arise is in 5.');
    expect(seen[1]).toBe('14 places sell a rival, and Arise was not found there');
    expect(seen[2]).toBe('On Breadfast, the first Arise is about 12th for “electrolytes”');
    expect(seen[3]).toContain('Sales are');
    expect(seen[6]).toBe('What to settle first, and what follows');
    await userEvent.keyboard('{ArrowRight}{Escape}');
    await screen.findByRole('link', { name: 'Market check' });
  });

  it('tries a number without saving it', async () => {
    await open('#present/5');
    const box = document.querySelector<HTMLElement>('.try')!;
    const before = box.textContent;
    const input = within(box).getByRole('textbox');
    await userEvent.clear(input);
    await userEvent.type(input, '90000{Enter}');
    expect(box.textContent).not.toBe(before);
    expect(box.textContent).toContain('was EGP');
    expect(await store.load()).toBeNull();
  });

  it('leaves out what there is nothing to say about', async () => {
    const names = { brand: 'Tea', currency: 'AED', rivals: [], channels: ['Shop'], products: ['Mint'] };
    await store.save(edit.newDashboard(names, '2026-12-24'));
    await open('#present/1');
    expect(title()).toBe('Nothing to present yet');
  });
});

describe('guide', () => {
  it('says where the numbers come from, and every link leads to a real page', async () => {
    await open('#guide');
    expect(document.body.textContent).toContain('Nothing here updates by itself.');
    expect(document.body.textContent).toContain('collected that way, 23 Dec to 24 Dec 2026');
    await userEvent.click(screen.getByRole('button', { name: 'Your own market check' }));
    expect(document.activeElement?.id).toBe('g-market');
    const links = [...document.querySelectorAll<HTMLAnchorElement>('main a')].map((a) =>
      a.getAttribute('href')!,
    );
    expect(links.length).toBeGreaterThan(12);
    for (const hash of new Set(links)) {
      await open(hash);
      expect(screen.getAllByRole('heading').length, hash).toBeGreaterThan(0);
      const list = hash.match(/^#data\/market\/(\w+)/);
      if (list) expect(document.querySelector('.lists [aria-current]')!.getAttribute('href')).toBe(hash);
      else if (hash.startsWith('#data/settings'))
        expect(screen.getByRole('heading', { name: 'This dashboard' })).toBeTruthy();
    }
  });
});

describe('starting with your own numbers', () => {
  it('clears the sample and puts the cursor in the first cell', async () => {
    await open('#data');
    await userEvent.click(screen.getByRole('button', { name: 'Type them in' }));
    expect((document.activeElement as HTMLElement).dataset.at).toBe('0-0');
    expect(screen.getByRole('list', { name: 'Three steps' })).toBeTruthy();
    await userEvent.keyboard('500{Enter}');
    expect(screen.queryByRole('list', { name: 'Three steps' })).toBeNull();
    await undo();
    await undo();
    expect(screen.getByRole('button', { name: 'Type them in' })).toBeTruthy();
  });
});

describe('settings', () => {
  it('start an empty dashboard for another brand, with nothing left of the first one', async () => {
    await open('#data/settings');
    const form = document.querySelector<HTMLElement>('.form form')!;
    const fill = (label: string, text: string) => userEvent.type(within(form).getByLabelText(label), text);
    await fill('Your brand', 'Nile Tea');
    await fill('Rivals', 'Delta Tea, Oasis');
    await fill('Where you sell', 'Shop A، Shop B');
    await fill('Products', 'Mint');
    await userEvent.clear(within(form).getByLabelText('Currency, as three letters'));
    await fill('Currency, as three letters', 'aed');
    await userEvent.click(within(form).getByRole('button', { name: 'Start a new dashboard' }));
    await waitFor(() => expect(screen.getByLabelText('Name of Shop B')).toBeTruthy());
    const input = document.querySelector<HTMLInputElement>('.edit tbody input:last-of-type')!;
    await userEvent.type(input, '2500{Enter}');
    for (const name of ['Market check', 'Sales', 'Edit', 'Guide']) {
      await go(name);
      expect(document.body.textContent).not.toMatch(/Arise|Limitless|noon|EGP|Sample|invented|NaN|undefined/);
      expect(document.body.textContent).toContain('Nile Tea');
    }
    await go('Sales');
    expect(tile('Sales')).toContain('AED 2,500');
    expect(document.title).toBe('Nile Tea: dashboard');
  });

  it('move the limits that mark a figure', async () => {
    await open('#data/settings');
    await retype('Sales behind plan by, percent', '20');
    await go('Sales');
    expect(screen.queryByText(/10.1% behind plan/)).toBeNull();
    expect(screen.getByText(/20% or more behind plan/)).toBeTruthy();
  });

  it('open a backup, and refuse any other file', async () => {
    await open('#data/settings');
    const file = (text: string) =>
      userEvent.upload(screen.getByLabelText('Open a backup'), new File([text], 'b.json'));
    await file('{"schema":2}');
    expect(await screen.findByText(/not a backup/)).toBeTruthy();
    const data = edit.updateSettings(startDataset(), { title: 'From a file' });
    await file(JSON.stringify(data));
    await waitFor(() => expect(document.querySelector('.brand b')!.textContent).toBe('From a file'));
  });
});

describe('editing', () => {
  it('moves the sales page when one number changes, and survives a reload', async () => {
    await open('#sales');
    const before = tile('Sales');
    expect(before).toContain('Sample numbers');
    await go('Edit');
    await retype('Sales, EGP, Lemon on noon, week of 13 Dec', '90,000');
    await waitFor(async () => expect((await kept()).rows.some((r) => r.sales === 90000)).toBe(true));
    await go('Sales');
    expect(tile('Sales')).not.toBe(before);
    expect(tile('Sales')).toContain('Part sample numbers');
    expect(tile('In stock')).toContain('Sample numbers');
    expectTilesToMatch(await kept());
    const shown = tile('Sales');
    await open('#sales');
    expect(tile('Sales')).toBe(shown);
  });

  it('refuses a wrong number and says why', async () => {
    await open('#data');
    await retype('Sales, EGP, Lemon on noon, week of 13 Dec', 'abc');
    expect(screen.getByText(/“abc” is not a number/)).toBeTruthy();
    expect(
      screen.getByLabelText('Sales, EGP, Lemon on noon, week of 13 Dec').getAttribute('aria-invalid'),
    ).toBe('true');
    expect(await store.load()).toBeNull();
  });

  it('saves once when Enter moves to the next cell', async () => {
    await open('#data');
    const input = screen.getByLabelText('Sales, EGP, Fruit Punch on noon, week of 13 Dec');
    await userEvent.clear(input);
    await userEvent.type(input, '1234{Enter}');
    expect(document.activeElement).toBe(
      screen.getByLabelText('Sales, EGP, Tangerine on noon, week of 13 Dec'),
    );
    await undo();
    expect(
      (
        within(document.querySelector('.tools')! as HTMLElement).getByRole('button', {
          name: 'Undo',
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(true);
  });

  it('takes a block pasted from a spreadsheet', async () => {
    await open('#data');
    const first = screen.getByLabelText('Sales, EGP, Fruit Punch on noon, week of 6 Dec');
    fireEvent.paste(first, { clipboardData: { getData: () => '100\t200\n300\tbad\n' } });
    await waitFor(async () => {
      const rows = (await kept()).rows.filter((r) => r.own.length);
      expect(rows.map((r) => r.sales).sort()).toEqual([100, 200, 300]);
    });
    expect(screen.getByText(/1 not a usable number/)).toBeTruthy();
  });

  it('adds, hides, renames and removes a channel, with undo', async () => {
    await open('#data');
    await userEvent.type(screen.getByLabelText('New channel'), 'talabat mart{Enter}');
    await retype('Sales, EGP, Lemon on talabat mart, week of 13 Dec', '5000');
    await userEvent.type(screen.getByLabelText('New channel'), 'Noon{Enter}');
    expect(screen.getByText(/already a channel called Noon/)).toBeTruthy();
    await userEvent.clear(screen.getByLabelText('New channel'));
    await go('Sales');
    expect(screen.getByRole('button', { name: 'talabat mart' })).toBeTruthy();
    expect(tile('Margin after fees and ads')).toContain('Add units sold and the fee for talabat mart');
    expectTilesToMatch(await kept());
    await userEvent.click(screen.getByRole('button', { name: 'talabat mart' }));
    expect(tile('Sales')).toContain('EGP 5,000');
    expect(tile('Sales')).toContain('Your numbers');

    await go('Edit');
    await userEvent.click(screen.getByLabelText('Show noon'));
    await retype('Name of Rabbit', 'Rabbit app');
    await userEvent.click(screen.getByRole('button', { name: 'Remove Breadfast' }));
    await go('Sales');
    expect(screen.queryByRole('button', { name: 'noon' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Breadfast' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Rabbit app' })).toBeTruthy();
    await go('Edit');
    await undo();
    expect(screen.getByLabelText('Name of Breadfast')).toBeTruthy();
  });
});

describe('importing', () => {
  it('takes a good file, and the sample mark goes', async () => {
    await open('#data');
    await importText(
      'week,channel,product,sales_egp,plan_egp,units,in_stock_pct,ad_spend_egp\n2026-12-06,Shop A,Tea,1000,1000,10,100,100\n2026-12-13,Shop A,Tea,900,1200,9,80,100\n',
    );
    await userEvent.click(await screen.findByRole('button', { name: 'Import 2 lines' }));
    await retype('Fee for Shop A, percent', '10');
    await retype('Unit cost of Tea, EGP', '40');
    await go('Sales');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Sales are 13.6% below plan over the last 2 weeks',
    );
    expect(tile('Sales')).toContain('EGP 1,900');
    expect(tile('Against plan')).toContain('−13.6%');
    expect(tile('Margin after fees and ads')).toContain('EGP 750'); // 1710 - 760 - 200
    expect(document.body.textContent).not.toMatch(/Sample numbers|invented/);
    expectTilesToMatch(await kept());
  });

  it('shows what is wrong with a bad file and changes nothing until told to', async () => {
    await open('#data');
    await importText(
      'week,channel,product,sales\n2026-12-13,noon,Lemon,100\n2026-13-40,noon,Lemon,1\n2026-12-13,noon,Lemon,x\n',
    );
    expect(await screen.findByText(/“2026-13-40” is not a date/)).toBeTruthy();
    expect(screen.getByText(/sales “x” is not a number/)).toBeTruthy();
    expect(screen.getByText('2 left out')).toBeTruthy();
    expect(await store.load()).toBeNull();
    await userEvent.upload(screen.getByLabelText('Choose a file'), new File(['name,age\na,1'], 'other.csv'));
    expect(await screen.findByText(/needs a column called week/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Import \d/ })).toBeNull();
    await userEvent.upload(screen.getByLabelText('Choose a file'), new File(['PK\u0003\u0004'], 'book.csv'));
    expect(await screen.findByText(/Excel workbook/)).toBeTruthy();
  });

  it('shows names from a file as text', async () => {
    await open('#data');
    await importText('week,channel,product,sales\n2026-12-13,<img src=x onerror=alert(1)>,Lemon,100\n');
    await userEvent.click(await screen.findByRole('button', { name: 'Import 1 line' }));
    await go('Sales');
    expect(document.querySelector('img')).toBeNull();
  });

  it('goes back to the sample, and that can be undone', async () => {
    await open('#data');
    await importText('week,channel,product,sales\n2026-12-13,Shop A,Tea,100\n');
    await userEvent.click(await screen.findByRole('button', { name: 'Import 1 line' }));
    await more('Back to the sample sales');
    expect(screen.getByLabelText('Name of noon')).toBeTruthy();
    await waitFor(async () => expect((await kept()).channels).toHaveLength(4));
    await undo();
    expect(screen.getByLabelText('Name of Shop A')).toBeTruthy();
  });

  it('works from empty', async () => {
    await open('#data');
    await more('Clear the numbers');
    await go('Sales');
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'No sales entered for this choice yet',
    );
    expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/);
  });
});

describe('filters and the what-if', () => {
  it('never show a broken figure, whatever is picked', async () => {
    await open('#sales');
    for (const period of ['12', 'all', 'custom', '4']) {
      await userEvent.selectOptions(screen.getByLabelText('Period'), period);
      for (const product of ['Lemon', 'All']) {
        await userEvent.selectOptions(screen.getByLabelText('Product'), product);
        for (const channel of ['noon', 'Rabbit', 'All']) {
          await userEvent.click(
            within(document.querySelector('nav')!).getByRole('button', { name: channel }),
          );
          expect(document.body.textContent).not.toMatch(/NaN|Infinity|undefined/);
        }
      }
    }
  });

  it('adds a new place to the estimate', async () => {
    await open('#sales');
    const box = document.querySelector('.steps')!;
    const before = box.textContent;
    await userEvent.click(
      within(document.querySelector('.chips')! as HTMLElement).getByRole('button', { name: 'talabat mart' }),
    );
    expect(box.textContent).not.toBe(before);
    expect(box.textContent).toContain('New channels');
  });
});
