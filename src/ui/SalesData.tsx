/** Editing the sales: the weekly table, the channels and the products. */
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { withSampleSales } from '../data/sample';
import { templateCsv, toCsv } from '../model/csv';
import * as edit from '../model/edit';
import { ImportPanel } from './ImportPanel';
import { SalesGrid } from './SalesGrid';
import type { EditorProps } from './DataView';
import { NumberInput, TextInput } from './fields';
import { Box, Menu } from './parts';

export function SalesData({ data, change, onChange, onProblem, download }: EditorProps) {
  const [importing, setImporting] = useState(false);
  const { currency } = data.settings;
  const untouched = data.rows.length > 0 && data.rows.every((r) => !r.own.length);
  const empty = !data.rows.length;
  const [typing, setTyping] = useState(false);
  const grid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!typing) return;
    grid.current?.scrollIntoView?.({ block: 'start' });
    grid.current?.querySelector<HTMLInputElement>('input[data-at]')?.focus();
    setTyping(false);
  }, [typing]);
  return (
    <>
      {untouched && !importing && (
        <section className="start" aria-label="Use your own numbers">
          <p>
            <b>Use your own numbers</b> The sales below are a sample.
          </p>
          <div className="chips">
            <button type="button" className="main" onClick={() => setImporting(true)}>
              Import a file
            </button>
            <button
              type="button"
              className="quiet"
              onClick={() => {
                if (change(() => edit.clearNumbers(data), 'Cleared the sample, ready for your numbers'))
                  setTyping(true);
              }}
            >
              Type them in
            </button>
            <a href="#data/settings">Start for another brand</a>
          </div>
        </section>
      )}
      {empty && !importing && (
        <ol className="start three" aria-label="Three steps">
          <li>
            <b>1. Names</b> Check the channels and products under the table.
          </li>
          <li>
            <b>2. Numbers</b> Type them, or paste a block from a spreadsheet.
          </li>
          <li>
            <b>3. Result</b> <a href="#sales">Open Sales</a>. Every figure is worked out for you.
          </li>
        </ol>
      )}
      {importing && <ImportPanel data={data} onChange={onChange} onClose={() => setImporting(false)} />}
      <Box
        title="Weekly numbers"
        sub="Click a number to change it. The Sales page follows at once."
        side={
          <div className="side">
            <button
              type="button"
              className="main small"
              aria-expanded={importing}
              onClick={() => setImporting(!importing)}
            >
              Import
            </button>
            <button type="button" className="quiet" onClick={() => download('sales.csv', toCsv(data))}>
              Export
            </button>
            <Menu label="More">
              <button type="button" onClick={() => download('sales-template.csv', templateCsv(data))}>
                Get an empty file to fill in
              </button>
              <button
                type="button"
                onClick={() => change(() => edit.clearNumbers(data), 'Cleared the numbers')}
              >
                Clear the numbers
              </button>
              <button
                type="button"
                onClick={() => change(() => withSampleSales(data), 'Went back to the sample sales')}
              >
                Back to the sample sales
              </button>
            </Menu>
          </div>
        }
      >
        <div ref={grid}>
          <SalesGrid data={data} onChange={onChange} onProblem={onProblem} />
        </div>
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
                    <TextInput
                      label={`Name of ${c.name}`}
                      value={c.name}
                      onCommit={(name) =>
                        name.trim() === c.name ||
                        change(() => edit.updateChannel(data, c.id, { name }), `Renamed ${c.name}`)
                      }
                    />
                  </td>
                  <td>
                    <NumberInput
                      label={`Fee for ${c.name}, percent`}
                      value={c.feePct}
                      sample={c.feeSource === 'sample'}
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
            suggestions={data.market.places
              .map((p) => p.name)
              .filter((n) => !data.channels.some((c) => edit.sameName(c.name, n)))}
            onAdd={(name) => change(() => edit.addChannel(data, name), `Added ${name.trim()}`)}
          />
        </Box>
        <Box title="Products" sub="The unit cost is what one unit costs the brand.">
          <table className="setup">
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Unit cost, {currency}</th>
                <th scope="col">
                  <span className="vh">Remove</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data.products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <TextInput
                      label={`Name of ${p.name}`}
                      value={p.name}
                      onCommit={(name) =>
                        name.trim() === p.name ||
                        change(() => edit.updateProduct(data, p.id, { name }), `Renamed ${p.name}`)
                      }
                    />
                  </td>
                  <td>
                    <NumberInput
                      label={`Unit cost of ${p.name}, ${currency}`}
                      value={p.unitCost}
                      sample={p.costSource === 'sample'}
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
      <footer>Weeks start on Sunday. Anything you remove comes back with Undo.</footer>
    </>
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
