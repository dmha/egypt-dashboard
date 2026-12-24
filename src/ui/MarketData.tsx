/** Editing the lists behind the Market check page. Every list is drawn from its description in model/sections.ts. */
import { Fragment, useEffect, useId, useRef, useState } from 'react';
import { startMarket } from '../data/findings';
import { addItem, makeMine, removeItem, updateItem } from '../model/market';
import { comparedBrands, mineOf, positionText } from '../model/marketFacts';
import {
  applySection,
  readSectionCsv,
  sectionTemplate,
  toSectionCsv,
  type SectionImport,
} from '../model/sectionCsv';
import { REFERS, SECTIONS, nameOf, sectionOf, type Field, type Section } from '../model/sections';
import type { Brand, Dataset, Mark, Place, Search, SearchResult, SectionKey } from '../model/types';
import { today } from '../model/weeks';
import type { EditorProps } from './DataView';
import { DropFile, LineErrors, Modes, Problem } from './DropFile';
import { NumberInput, TextInput } from './fields';
import { Box, Menu, Yours } from './parts';

type Loose = Record<string, unknown> & { id: string; by: 'checked' | 'own' };

/** Lists with long texts or many choices are easier to read as cards than as a wide table. */
const AS_CARDS: readonly SectionKey[] = ['searches', 'fixes', 'moves'];
/** Longer lists get a box to search them. */
const SHORT = 8;
const FINDINGS: readonly SectionKey[] = ['places', 'searches', 'prices', 'packs', 'ratings', 'fixes'];

export function MarketData(props: EditorProps & { section?: string }) {
  const { data, change, download } = props;
  const section = sectionOf(props.section ?? '') ?? SECTIONS[1]!;
  const { key, one } = section;
  const [find, setFind] = useState('');
  const every = data.market[key] as unknown as Loose[];
  const wanted = every.length > SHORT ? find.trim().toLowerCase() : '';
  const items = wanted
    ? every.filter((x) =>
        JSON.stringify([titleOf(x, section, data), x])
          .toLowerCase()
          .includes(wanted),
      )
    : every;
  const [importing, setImporting] = useState<SectionKey | null>(null);
  const [added, setAdded] = useState('');

  const list = useRef<HTMLDivElement>(null);

  // A new entry is ready to type into as soon as it appears.
  useEffect(() => {
    if (!added) return;
    const first = list.current?.querySelector<HTMLInputElement>(
      `[data-item="${CSS.escape(added)}"] :is(input:not([type="checkbox"]), select)`,
    );
    first?.focus();
    if (first instanceof HTMLInputElement && first.type === 'text') first.select();
    setAdded('');
  }, [added]);

  const add = () => {
    setFind('');
    let next: Dataset | undefined;
    if (change(() => (next = addItem(data, key, today())), `Added a ${one}`))
      setAdded(next!.market[key].at(-1)!.id);
  };
  const file = (name: string) => `${key === 'packs' ? 'first-purchases' : key}${name}.csv`;

  return (
    <div className="editor">
      <nav aria-label="Lists" className="lists">
        <ul>
          {SECTIONS.map((s) => (
            <li key={s.key}>
              <a href={`#data/market/${s.key}`} aria-current={s.key === key ? 'page' : undefined}>
                {s.name} <small>{data.market[s.key].length}</small>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <div ref={list}>
        {importing === key && (
          <ListImport {...props} key={key} section={section} onClose={() => setImporting(null)} />
        )}
        <Box
          title={section.name}
          sub={section.about}
          side={
            <div className="side">
              <button
                type="button"
                className="quiet"
                aria-expanded={importing === key}
                onClick={() => setImporting(importing === key ? null : key)}
              >
                Import
              </button>
              <button
                type="button"
                className="quiet"
                onClick={() => download(file(''), toSectionCsv(data.market, key))}
              >
                Export
              </button>
              <Menu label="More">
                <button
                  type="button"
                  onClick={() => download(file('-template'), sectionTemplate(data.market, key, today()))}
                >
                  Get an empty file to fill in
                </button>
                <button
                  type="button"
                  onClick={() =>
                    change(
                      () => ({ ...data, market: startMarket() }),
                      'Put back the findings the page came with',
                    )
                  }
                >
                  Put back every finding the page came with
                </button>
              </Menu>
            </div>
          }
        >
          {every.length > SHORT && (
            <input
              type="search"
              className="find"
              dir="auto"
              aria-label={`Find in ${section.name.toLowerCase()}`}
              placeholder={`Find in ${every.length} ${section.name.toLowerCase()}`}
              value={find}
              onChange={(e) => setFind(e.target.value)}
            />
          )}
          {!items.length ? (
            <p className="none">{wanted ? 'Nothing matches that.' : 'Nothing here yet.'}</p>
          ) : AS_CARDS.includes(key) ? (
            items.map((item) => (
              <Card key={item.id} item={item} fresh={item.id === added} {...props} section={section} />
            ))
          ) : (
            <Table items={items} {...props} section={section} />
          )}
          <button type="button" className="main addone" onClick={add}>
            Add a {one}
          </button>
        </Box>
      </div>
    </div>
  );
}

interface ItemProps extends EditorProps {
  item: Loose;
  section: Section;
}

const titleOf = (item: Loose, section: Section, data: Dataset): string => {
  const { market } = data;
  if (section.key === 'searches')
    return `“${item.words as string}” on ${nameOf(market.places, item.placeId)}`;
  const text = (item.name ?? item.item ?? item.label ?? item.text) as string;
  return item.placeId ? `${text} on ${nameOf(market.places, item.placeId)}` : text.slice(0, 40);
};

function RemoveButton({ data, change, item, section }: ItemProps) {
  const title = titleOf(item, section, data);
  return (
    <button
      type="button"
      className="quiet"
      aria-label={`Remove ${title}`}
      onClick={() => change(() => removeItem(data, section.key, item.id), `Removed ${title}`)}
    >
      Remove
    </button>
  );
}

/** What a closed card says about its entry, under the title. */
function summaryOf(item: Loose, section: Section, { market }: Dataset): string {
  if (section.key !== 'searches') return (item.text as string) ?? '';
  const search = item as unknown as Search;
  const mine = mineOf(market);
  return search.results.length ? `${mine.name}: ${positionText(search, mine.id)}` : 'No results listed yet';
}

/** One entry as a line that opens into its fields. */
function Card({ fresh, ...props }: ItemProps & { fresh: boolean }) {
  const { item, section, data } = props;
  const [open, setOpen] = useState(fresh);
  const id = useId();
  const title = titleOf(item, section, data);
  const stage = nameOf(data.market.phases, item.phaseId);
  return (
    <div className="card fold" role="group" aria-label={title} data-item={item.id}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={open ? id : undefined}
          onClick={() => setOpen(!open)}
        >
          <span className="what">
            <b dir="auto">{title}</b>
            <span dir="auto">{summaryOf(item, section, data)}</span>
          </span>
          {stage && (
            <span className="stage" dir="auto">
              {stage}
            </span>
          )}
          {FINDINGS.includes(section.key) && <Yours by={item.by} />}
        </button>
      </h3>
      {open && (
        <div className="fields" id={id}>
          {section.fields.map((field) => (
            <div key={field.key} className={`f is-${field.type}`}>
              <span className="name" aria-hidden="true">
                {field.label}
              </span>
              <Input {...props} field={field} />
            </div>
          ))}
          <div className="f is-end">
            <RemoveButton {...props} />
          </div>
        </div>
      )}
    </div>
  );
}

function Table({ items, ...props }: Omit<ItemProps, 'item'> & { items: Loose[] }) {
  const { section, data, change } = props;
  const [open, setOpen] = useState<string | null>(null);
  const brands = comparedBrands(data.market);
  const shown = section.fields.filter((f) => !f.more);
  const more = section.fields.filter((f) => f.more);
  const span = shown.length + brands.length + 1;
  return (
    <div className="scroll">
      <table className={`records ${section.key}`}>
        <thead>
          <tr>
            {shown.map((f) =>
              f.type === 'marks' ? (
                brands.map((b) => (
                  <th scope="col" key={b.id} dir="auto">
                    {b.name}
                  </th>
                ))
              ) : (
                <th scope="col" key={f.key}>
                  {f.label}
                </th>
              ),
            )}
            <th scope="col">
              <span className="vh">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <Fragment key={item.id}>
              <tr data-item={item.id}>
                {shown.map((field) =>
                  field.type === 'marks' ? (
                    brands.map((b) => (
                      <td key={b.id} data-label={b.name}>
                        <MarkInput {...props} item={item} brand={b} />
                      </td>
                    ))
                  ) : (
                    <td key={field.key} data-label={field.label} className={`is-${field.type}`}>
                      <Input {...props} item={item} field={field} />
                    </td>
                  ),
                )}
                <td className="is-end">
                  {FINDINGS.includes(section.key) && <Yours by={item.by} />}
                  {section.key === 'brands' &&
                    (index === 0 ? (
                      <span className="flag own small">Your brand</span>
                    ) : (
                      <button
                        type="button"
                        className="quiet"
                        aria-label={`Make ${item.name as string} your brand`}
                        onClick={() =>
                          change(() => makeMine(data, item.id), `Made ${item.name as string} your brand`)
                        }
                      >
                        Make it yours
                      </button>
                    ))}
                  {more.length > 0 && (
                    <button
                      type="button"
                      className="quiet"
                      aria-expanded={open === item.id}
                      aria-label={`Details of ${titleOf(item, section, data)}`}
                      onClick={() => setOpen(open === item.id ? null : item.id)}
                    >
                      Details
                    </button>
                  )}
                  <RemoveButton {...props} item={item} />
                </td>
              </tr>
              {open === item.id && (
                <tr className="more">
                  <td colSpan={span}>
                    <div className="card">
                      {more.map((field) => (
                        <div key={field.key} className={`f is-${field.type}`}>
                          <span className="name" aria-hidden="true">
                            {field.label}
                          </span>
                          <Input {...props} item={item} field={field} />
                        </div>
                      ))}
                    </div>
                  </td>
                </tr>
              )}
            </Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function MarkInput({ item, brand, data, change, section }: ItemProps & { brand: Brand }) {
  const place = item as unknown as Place;
  const mark = place.marks[brand.id] ?? '';
  return (
    <select
      className={`mark ${mark || 'none'}`}
      aria-label={`${brand.name} on ${place.name}`}
      value={mark}
      onChange={(e) => {
        const { [brand.id]: _old, ...rest } = place.marks;
        const next = e.target.value as Mark | '';
        change(
          () =>
            updateItem(data, section.key, place.id, {
              marks: next ? { ...rest, [brand.id]: next } : rest,
            }),
          `Changed ${brand.name} on ${place.name}`,
        );
      }}
    >
      <option value="seen">Seen</option>
      <option value="absent">Not found</option>
      <option value="">Not checked</option>
    </select>
  );
}

function Input({ item, field, data, section, change, onProblem }: ItemProps & { field: Field }) {
  const { market } = data;
  const title = titleOf(item, section, data);
  const label = `${field.label}, ${title}`;
  const value = item[field.key];
  const set = (next: unknown) =>
    change(() => updateItem(data, section.key, item.id, { [field.key]: next }), `Changed ${title}`);

  switch (field.type) {
    case 'text':
    case 'long':
      return (
        <>
          <TextInput
            label={label}
            value={value as string}
            long={field.type === 'long'}
            list={field.key === 'group' ? 'place-groups' : undefined}
            onCommit={set}
          />
          {field.key === 'group' && (
            <datalist id="place-groups">
              {[...new Set(market.places.map((p) => p.group))].map((g) => (
                <option key={g} value={g} />
              ))}
            </datalist>
          )}
        </>
      );
    case 'number':
      return (
        <NumberInput label={label} value={value as number | null} onCommit={set} onProblem={onProblem} />
      );
    case 'date':
      return (
        <input
          type="date"
          aria-label={label}
          defaultValue={value as string}
          key={value as string}
          onBlur={(e) => {
            if (!e.target.validity.badInput && e.target.value !== value && !set(e.target.value))
              e.target.value = value as string;
          }}
        />
      );
    case 'yes':
      return (
        <input type="checkbox" aria-label={label} checked={value as boolean} onChange={() => set(!value)} />
      );
    case 'brand':
    case 'place':
    case 'phase':
      return (
        <select
          aria-label={label}
          value={(value as string | null) ?? ''}
          onChange={(e) => set(e.target.value || null)}
        >
          {field.type === 'brand' && <option value="">Another brand</option>}
          {market[REFERS[field.type]!].map((x) => (
            <option key={x.id} value={x.id}>
              {x.name}
            </option>
          ))}
        </select>
      );
    case 'places': {
      const chosen = value as string[];
      return (
        <Menu
          keepOpen
          className="pick"
          label={
            <>
              <span className="vh">{label}: </span>
              {chosen.length ? chosen.map((id) => nameOf(market.places, id)).join(', ') : 'No single place'}
            </>
          }
        >
          {market.places.map((p) => (
            <label key={p.id}>
              <input
                type="checkbox"
                checked={chosen.includes(p.id)}
                onChange={() =>
                  set(chosen.includes(p.id) ? chosen.filter((id) => id !== p.id) : [...chosen, p.id])
                }
              />{' '}
              <span dir="auto">{p.name}</span>
            </label>
          ))}
        </Menu>
      );
    }
    case 'results':
      return <Results value={value as SearchResult[]} brands={market.brands} title={title} onSet={set} />;
    case 'marks':
      return null;
  }
}

function Results({
  value,
  brands,
  title,
  onSet,
}: {
  value: SearchResult[];
  brands: Brand[];
  title: string;
  onSet: (next: SearchResult[]) => boolean;
}) {
  const swap = (index: number, next: SearchResult | null) =>
    onSet(value.flatMap((r, i) => (i !== index ? [r] : next ? [next] : [])));
  return (
    <ol className="order" aria-label={`Results in order, ${title}`}>
      {value.map((r, i) => (
        <li key={i}>
          <b aria-hidden="true">{i + 1}</b>
          <select
            aria-label={`Result ${i + 1}, ${title}`}
            value={r.brandId ?? ''}
            onChange={(e) => swap(i, { ...r, brandId: e.target.value || null })}
          >
            {brands.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
            <option value="">Another brand</option>
          </select>
          <label>
            <input
              type="checkbox"
              checked={r.ad}
              aria-label={`Result ${i + 1} is a paid ad, ${title}`}
              onChange={() => swap(i, { ...r, ad: !r.ad })}
            />{' '}
            Ad
          </label>
          <button type="button" aria-label={`Remove result ${i + 1}, ${title}`} onClick={() => swap(i, null)}>
            ×
          </button>
        </li>
      ))}
      <li className="plus">
        <button
          type="button"
          className="quiet"
          aria-label={`Add a result, ${title}`}
          onClick={() => onSet([...value, { brandId: brands[0]!.id, ad: false }])}
        >
          Add a result
        </button>
      </li>
    </ol>
  );
}

function ListImport({
  data,
  change,
  section,
  onClose,
}: EditorProps & { section: Section; onClose: () => void }) {
  const [name, setName] = useState('');
  const [problem, setProblem] = useState('');
  const [result, setResult] = useState<SectionImport | null>(null);
  const [mode, setMode] = useState<'replace' | 'update'>('update');
  const panel = useRef<HTMLElement>(null);
  useEffect(() => {
    // Some browsers return a promise here, which React must not take for a cleanup.
    void panel.current?.scrollIntoView?.({ block: 'center' });
  }, []);
  const good = result?.lines.length ?? 0;
  const lines = `${good} ${good === 1 ? 'line' : 'lines'}`;
  const show = (from: string, text: string, next: SectionImport | null) => {
    setName(from);
    setProblem(text);
    setResult(next);
  };
  return (
    <section ref={panel} className="box import" aria-label={`Import ${section.name.toLowerCase()}`}>
      <div className="head">
        <div>
          <h2>Import {section.name.toLowerCase()}</h2>
          <p className="sub">
            A CSV file with the columns{' '}
            {section.fields
              .filter((f) => f.type !== 'marks')
              .map((f) => f.label)
              .join(', ')}
            {section.key === 'places' && ', and one for each brand holding seen, not found or not checked'}.
          </p>
        </div>
        <button type="button" className="quiet" onClick={onClose}>
          Close
        </button>
      </div>
      <DropFile
        placeholder={section.fields.map((f) => f.label).join(',')}
        onText={(text, from) => {
          const next = readSectionCsv(data.market, section.key, text);
          show(from, next.fatal ?? '', next.fatal ? null : next);
        }}
        onProblem={(message, from) => show(from, message, null)}
      />
      <Problem name={name} text={problem} />
      {result && (
        <div className="checked" role="status">
          <p>
            <b dir="auto">{name}</b>: {lines} ready
            {result.errors.length > 0 && (
              <>
                , <b className="dn">{result.errors.length} left out</b>
              </>
            )}
            .{result.unused.length > 0 && ` Columns not used: ${result.unused.join(', ')}.`}
          </p>
          <LineErrors errors={result.errors} />
          {good > 0 && (
            <>
              <Modes value={mode} onChange={setMode} />
              <button
                type="button"
                className="main"
                onClick={() => {
                  if (change(() => applySection(data, section.key, result.lines, mode), `Imported ${lines}`))
                    onClose();
                }}
              >
                Import {lines}
              </button>
            </>
          )}
        </div>
      )}
    </section>
  );
}
