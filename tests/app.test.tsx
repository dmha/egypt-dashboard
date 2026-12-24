import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PLATFORMS } from '../src/data/findings';
import { selectRows, summarise } from '../src/model/metrics';
import { BrowserStore } from '../src/model/storage';
import type { Dataset } from '../src/model/types';
import { App } from '../src/ui/App';
import { change, percent, shortEgp } from '../src/ui/format';
import { START_FILTER, resolveFilter } from '../src/ui/salesFilter';

const store = new BrowserStore();
const open = async (hash = '') => {
  cleanup();
  location.hash = hash;
  render(<App store={store} saved={await store.load()} />);
};
const go = async (name: string) => {
  await userEvent.click(screen.getByRole('link', { name }));
  await waitFor(() => expect(screen.getByRole('link', { name }).getAttribute('aria-current')).toBe('page'));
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
  expect(tile('Sales')).toContain(shortEgp(s.sales));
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
afterEach(cleanup);

describe('market check', () => {
  it('opens first, and every platform changes the page', async () => {
    await open();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(
      'Limitless is in 16 of 20 places. Arise is in 5.',
    );
    const seen = new Set<string>();
    for (const name of PLATFORMS) {
      await userEvent.click(screen.getByRole('button', { name }));
      seen.add(screen.getByRole('heading', { level: 1 }).textContent!);
    }
    expect(seen.size).toBe(PLATFORMS.length);
  });
});

describe('editing', () => {
  it('moves the sales page when one number changes, and survives a reload', async () => {
    await open('#sales');
    const before = tile('Sales');
    expect(before).toContain('Sample numbers');
    await go('Data');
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
    await userEvent.click(
      within(document.querySelector('.tools')! as HTMLElement).getByRole('button', { name: 'Undo' }),
    );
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

    await go('Data');
    await userEvent.click(screen.getByLabelText('Show noon'));
    await retype('Name of Rabbit', 'Rabbit app');
    await userEvent.click(screen.getByRole('button', { name: 'Remove Breadfast' }));
    await go('Sales');
    expect(screen.queryByRole('button', { name: 'noon' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Breadfast' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Rabbit app' })).toBeTruthy();
    await go('Data');
    await userEvent.click(
      within(document.querySelector('.tools')! as HTMLElement).getByRole('button', { name: 'Undo' }),
    );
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
    expect(screen.getByText(/sales_egp “x” is not a number/)).toBeTruthy();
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
    await userEvent.click(screen.getByRole('button', { name: 'Back to sample' }));
    expect(screen.getByLabelText('Name of noon')).toBeTruthy();
    await waitFor(async () => expect((await kept()).channels).toHaveLength(4));
    await userEvent.click(
      within(document.querySelector('.tools')! as HTMLElement).getByRole('button', { name: 'Undo' }),
    );
    expect(screen.getByLabelText('Name of Shop A')).toBeTruthy();
  });

  it('works from empty', async () => {
    await open('#data');
    await userEvent.click(screen.getByRole('button', { name: 'Clear numbers' }));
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
