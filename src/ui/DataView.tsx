import { useState, type FormEvent } from 'react';
import { PLACES } from '../data/findings';
import { sampleDataset } from '../data/sample';
import { templateCsv, toCsv } from '../model/csv';
import * as edit from '../model/edit';
import { parseNumber } from '../model/numbers';
import type { Dataset, Source } from '../model/types';
import { ImportPanel } from './ImportPanel';
import { SalesGrid } from './SalesGrid';
import { plain } from './format';
import { Box } from './parts';
import { saveFile } from './saveFile';

export type SaveState = 'none' | 'saved' | 'failed';

interface Props {
  data: Dataset;
  saveState: SaveState;
  onChange: (data: Dataset, label: string) => void;
  onProblem: (message: string) => void;
  undo?: { label: string; run: () => void };
  redo?: { label: string; run: () => void };
}

export function DataView({ data, saveState, onChange, onProblem, undo, redo }: Props) {
  const [importing, setImporting] = useState(false);

  /** Runs a change and shows its message when it can't be made. Returns whether it worked. */
  const change = (make: () => Dataset, label: string): boolean => {
    try {
      onChange(make(), label);
      return true;
    } catch (error) {
      if (!(error instanceof edit.EditError)) throw error;
      onProblem(error.message);
      return false;
    }
  };
  const download = (name: string, text: string, type: string) =>
    saveFile(name, text, type).catch(() => onProblem('The file was not saved.'));

  return (
    <>
      <header>
        <div className="w hero one">
          <div>
            <p className="top">Everything on the Sales page is worked out from this table</p>
            <h1>Your sales, channels and plan</h1>
          </div>
          <p className="notice">
            {saveState === 'failed' ? (
              <>
                <b>This browser did not keep your changes.</b> Export them before you close the page.
              </>
            ) : (
              <>
                <b>Your numbers stay in this browser.</b> They are not uploaded, and nobody else who opens
                this page sees them. Export a backup to move them.
              </>
            )}
          </p>
        </div>
      </header>
      <nav aria-label="Data tools">
        <div className="w tools">
          <button
            type="button"
            className="main"
            aria-expanded={importing}
            onClick={() => setImporting(!importing)}
          >
            Import
          </button>
          <button type="button" onClick={() => download('sales-template.csv', templateCsv(data), 'text/csv')}>
            Template
          </button>
          <button type="button" onClick={() => download('sales.csv', toCsv(data), 'text/csv')}>
            Export CSV
          </button>
          <button
            type="button"
            onClick={() =>
              download('dashboard-backup.json', JSON.stringify(data, null, 1), 'application/json')
            }
          >
            Backup
          </button>
          <span className="gap" />
          <button type="button" disabled={!undo} title={undo?.label} onClick={undo?.run}>
            Undo
          </button>
          <button type="button" disabled={!redo} title={redo?.label} onClick={redo?.run}>
            Redo
          </button>
          <button type="button" onClick={() => change(() => edit.clearNumbers(data), 'Cleared the numbers')}>
            Clear numbers
          </button>
          <button type="button" onClick={() => change(sampleDataset, 'Went back to the sample')}>
            Back to sample
          </button>
        </div>
      </nav>
      <main className="w">
        {importing && <ImportPanel data={data} onChange={onChange} onClose={() => setImporting(false)} />}
        <Box title="Weekly numbers" sub="Click a number to change it. The Sales page follows at once.">
          <SalesGrid data={data} onChange={onChange} onProblem={onProblem} />
          <PlanTool
            onApply={(pct) => change(() => edit.scalePlan(data, data.rows, pct), `Moved the plan by ${pct}%`)}
            onProblem={onProblem}
          />
        </Box>
        <div className="row even">
          <Box title="Channels" sub="A hidden channel keeps its numbers and is left out of the totals.">
            <table className="setup">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Fee, %</th>
                  <th scope="col">Shown</th>
                  <th scope="col">
                    <span className="vh">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.channels.map((c) => (
                  <tr key={c.id}>
                    <td>
                      <Field
                        label={`Name of ${c.name}`}
                        value={c.name}
                        onCommit={(name) =>
                          name.trim() === c.name ||
                          change(() => edit.updateChannel(data, c.id, { name }), `Renamed ${c.name}`)
                        }
                      />
                    </td>
                    <td>
                      <Amount
                        label={`Fee for ${c.name}, percent`}
                        value={c.feePct}
                        source={c.feeSource}
                        percent
                        onProblem={onProblem}
                        onCommit={(feePct) =>
                          change(
                            () => edit.updateChannel(data, c.id, { feePct }),
                            `Changed the fee for ${c.name}`,
                          )
                        }
                      />
                    </td>
                    <td>
                      <input
                        type="checkbox"
                        aria-label={`Show ${c.name}`}
                        checked={!c.hidden}
                        onChange={() =>
                          change(
                            () => edit.updateChannel(data, c.id, { hidden: !c.hidden }),
                            `${c.hidden ? 'Showed' : 'Hid'} ${c.name}`,
                          )
                        }
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="quiet"
                        aria-label={`Remove ${c.name}`}
                        onClick={() => change(() => edit.removeChannel(data, c.id), `Removed ${c.name}`)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Add
              what="channel"
              suggestions={PLACES.map((p) => p.name).filter(
                (n) => !data.channels.some((c) => edit.sameName(c.name, n)),
              )}
              onAdd={(name) => change(() => edit.addChannel(data, name), `Added ${name.trim()}`)}
            />
          </Box>
          <Box title="Products" sub="The unit cost is what one unit costs the brand.">
            <table className="setup">
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Unit cost, EGP</th>
                  <th scope="col">
                    <span className="vh">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {data.products.map((p) => (
                  <tr key={p.id}>
                    <td>
                      <Field
                        label={`Name of ${p.name}`}
                        value={p.name}
                        onCommit={(name) =>
                          name.trim() === p.name ||
                          change(() => edit.updateProduct(data, p.id, { name }), `Renamed ${p.name}`)
                        }
                      />
                    </td>
                    <td>
                      <Amount
                        label={`Unit cost of ${p.name}, EGP`}
                        value={p.unitCost}
                        source={p.costSource}
                        onProblem={onProblem}
                        onCommit={(unitCost) =>
                          change(
                            () => edit.updateProduct(data, p.id, { unitCost }),
                            `Changed the cost of ${p.name}`,
                          )
                        }
                      />
                    </td>
                    <td>
                      <button
                        type="button"
                        className="quiet"
                        aria-label={`Remove ${p.name}`}
                        onClick={() => change(() => edit.removeProduct(data, p.id), `Removed ${p.name}`)}
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Add
              what="product"
              suggestions={[]}
              onAdd={(name) => change(() => edit.addProduct(data, name), `Added ${name.trim()}`)}
            />
          </Box>
        </div>
        <footer>Weeks start on Sunday. Amounts are in Egyptian pounds.</footer>
      </main>
    </>
  );
}

/** A text box that saves when it is left, and goes back to the old value when the new one is refused. */
function Field({
  label,
  value,
  sample,
  onCommit,
}: {
  label: string;
  value: string;
  sample?: boolean;
  onCommit: (text: string) => boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const save = () => {
    if (draft !== null && draft !== value) onCommit(draft);
    setDraft(null);
  };
  return (
    <input
      type="text"
      dir="auto"
      autoComplete="off"
      aria-label={label}
      className={sample && draft === null ? 'sample' : undefined}
      value={draft ?? value}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
        if (e.key === 'Escape') setDraft(null);
      }}
    />
  );
}

function Amount({
  label,
  value,
  source,
  percent = false,
  onCommit,
  onProblem,
}: {
  label: string;
  value: number | null;
  source: Source;
  percent?: boolean;
  onCommit: (value: number | null) => boolean;
  onProblem: (message: string) => void;
}) {
  return (
    <Field
      label={label}
      value={plain(value)}
      sample={source === 'sample'}
      onCommit={(text) => {
        const number = parseNumber(text, percent);
        if (number.ok) return onCommit(number.value);
        onProblem(`“${text.trim()}” ${number.reason}.`);
        return false;
      }}
    />
  );
}

function Add({
  what,
  suggestions,
  onAdd,
}: {
  what: 'channel' | 'product';
  suggestions: string[];
  onAdd: (name: string) => boolean;
}) {
  const [name, setName] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (onAdd(name)) setName('');
  };
  return (
    <form className="add" onSubmit={submit}>
      <input
        type="text"
        dir="auto"
        autoComplete="off"
        aria-label={`New ${what}`}
        placeholder={`New ${what}`}
        list={`${what}-names`}
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <datalist id={`${what}-names`}>
        {suggestions.map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>
      <button type="submit" className="main">
        Add {what}
      </button>
    </form>
  );
}

function PlanTool({
  onApply,
  onProblem,
}: {
  onApply: (pct: number) => void;
  onProblem: (message: string) => void;
}) {
  const [text, setText] = useState('');
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const pct = Number(text.replace('%', '').replace('−', '-').trim());
    if (!text.trim() || !Number.isFinite(pct) || pct < -100 || pct > 1000 || pct === 0)
      return onProblem('Write a percentage, like 10 or -5.');
    onApply(pct);
    setText('');
  };
  return (
    <form className="add plan" onSubmit={submit}>
      <label>
        Move the whole plan by{' '}
        <input
          type="text"
          inputMode="text"
          value={text}
          placeholder="10"
          onChange={(e) => setText(e.target.value)}
        />{' '}
        %
      </label>
      <button type="submit" className="quiet">
        Apply
      </button>
    </form>
  );
}
