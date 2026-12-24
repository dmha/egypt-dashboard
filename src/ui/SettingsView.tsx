import { useState, type FormEvent } from 'react';
import { startDataset } from '../data/sample';
import { newDashboard, updateSettings } from '../model/edit';
import { updateItem } from '../model/market';
import { mineOf } from '../model/marketFacts';
import { readDataset } from '../model/storage';
import type { Settings } from '../model/types';
import { today } from '../model/weeks';
import type { EditorProps } from './DataView';
import { NumberInput, TextInput } from './fields';
import { Box } from './parts';

const LIMITS = [
  ['behindPlan', 'Sales behind plan by', 'or more'],
  ['inStock', 'In stock under', ''],
  ['margin', 'Margin under', ''],
] as const satisfies readonly (readonly [keyof Settings['limits'], string, string])[];

const names = (text: string) =>
  text
    .split(/[,،\n]/)
    .map((n) => n.trim())
    .filter(Boolean);

export function SettingsView({ data, change, onProblem, download }: EditorProps) {
  const { settings, market } = data;
  const mine = mineOf(market);
  const set = (part: Partial<Settings>, label: string) => change(() => updateSettings(data, part), label);

  return (
    <>
      <div className="row even">
        <Box title="This dashboard" className="form">
          <label>
            Name at the top
            <TextInput
              label="Name at the top"
              value={settings.title}
              onCommit={(title) => set({ title }, 'Changed the name')}
            />
          </label>
          <label>
            Your brand
            <TextInput
              label="Your brand"
              value={mine.name}
              onCommit={(name) =>
                change(() => updateItem(data, 'brands', mine.id, { name }), 'Renamed your brand')
              }
            />
          </label>
          <label>
            Currency, as three letters
            <TextInput
              label="Currency, as three letters"
              value={settings.currency}
              list="currencies"
              onCommit={(currency) => set({ currency }, 'Changed the currency')}
            />
          </label>
          <datalist id="currencies">
            {['EGP', 'AED', 'SAR', 'KWD', 'QAR', 'USD', 'EUR'].map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <label>
            First day of the plan
            <input
              type="date"
              key={settings.planStart}
              defaultValue={settings.planStart}
              onBlur={(e) => {
                if (
                  e.target.value !== settings.planStart &&
                  !set({ planStart: e.target.value }, 'Moved the plan')
                )
                  e.target.value = settings.planStart;
              }}
            />
          </label>
          <p className="sub">
            A new currency changes the letters only. It does not convert the amounts. Rivals are under{' '}
            <a href="#data/market/brands">Brands</a>.
          </p>
        </Box>
        <Box title="When something needs attention" sub="The Sales page marks these in red." className="form">
          {LIMITS.map(([key, label, after]) => (
            <label key={key} className="inline">
              {label}
              <NumberInput
                label={`${label}, percent`}
                value={settings.limits[key]}
                percent
                onProblem={onProblem}
                onCommit={(value) =>
                  value === null
                    ? (onProblem('Write a limit from 0 to 100.'), false)
                    : set({ limits: { ...settings.limits, [key]: value } }, 'Changed a limit')
                }
              />
              % {after}
            </label>
          ))}
        </Box>
      </div>
      <div className="row even">
        <NewDashboard change={change} />
        <Box
          title="Backup"
          sub="One file with everything: sales, market check and settings. Open it on another device, or send it to a colleague."
        >
          <div className="chips">
            <button
              type="button"
              className="main"
              onClick={() => download('dashboard-backup.json', JSON.stringify(data, null, 1))}
            >
              Save a backup
            </button>
            <label className="filebutton">
              Open a backup
              <input
                type="file"
                accept=".json"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  const backup = readBackup(await file.text());
                  if (backup) change(() => backup, 'Opened a backup');
                  else onProblem('This file is not a backup of this dashboard.');
                }}
              />
            </label>
          </div>
          <h3>Start over</h3>
          <p className="sub">Brings back the findings and the sample sales this page came with.</p>
          <button type="button" className="quiet" onClick={() => change(startDataset, 'Started over')}>
            Start over
          </button>
        </Box>
      </div>
      <footer>Everything on this page can be taken back with Undo.</footer>
    </>
  );
}

function readBackup(text: string) {
  try {
    return readDataset(JSON.parse(text.replace(/^\ufeff/, '')));
  } catch {
    return null;
  }
}

function NewDashboard({ change }: Pick<EditorProps, 'change'>) {
  const [form, setForm] = useState({ brand: '', currency: 'EGP', rivals: '', channels: '', products: '' });
  const field = (key: keyof typeof form, label: string, placeholder: string) => (
    <label>
      {label}
      <input
        type="text"
        dir="auto"
        autoComplete="off"
        placeholder={placeholder}
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
      />
    </label>
  );
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const made = change(
      () =>
        newDashboard(
          {
            brand: form.brand,
            currency: form.currency,
            rivals: names(form.rivals),
            channels: names(form.channels),
            products: names(form.products),
          },
          today(),
        ),
      `Started a dashboard for ${form.brand.trim()}`,
    );
    if (made) location.hash = '#data';
  };
  return (
    <Box
      title="Use it for another brand"
      sub={
        <>
          Starts empty, with your names in place. Nothing is looked up for you. <a href="#guide">The guide</a>{' '}
          says what to collect. Put a comma between names.
        </>
      }
      className="form"
    >
      <form onSubmit={submit}>
        {field('brand', 'Your brand', 'Brand name')}
        {field('rivals', 'Rivals', 'Rival one, Rival two')}
        {field('channels', 'Where you sell', 'Shop one, Shop two')}
        {field('products', 'Products', 'Product one, Product two')}
        {field('currency', 'Currency, as three letters', 'EGP')}
        <button type="submit" className="main">
          Start a new dashboard
        </button>
        <p className="sub">This replaces what is here. Save a backup first, or use Undo to go back.</p>
      </form>
    </Box>
  );
}
