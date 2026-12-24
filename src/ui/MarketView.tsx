import { useState, type ReactNode } from 'react';
import {
  basis,
  comparedBrands,
  decisions,
  detailedPlaces,
  facts,
  groupsOf,
  headline,
  isGap,
  letters,
  mineOf,
  phaseText,
  positionText,
  tally,
  type Part,
} from '../model/marketFacts';
import { nameOf } from '../model/sections';
import type { Dataset, Market, Place, Search } from '../model/types';
import { shortDate, weekdayDate } from '../model/weeks';
import { useMoney } from './format';
import { Bars, Box, EditLink, Segment, Tile, Yours, showPart } from './parts';

const MARK_WORD = { seen: 'seen', absent: 'not found', none: 'not checked' } as const;
const MARK_CLASS = { seen: 'S', absent: 'N', none: 'Q' } as const;
const markOf = (place: Place, brandId: string) => place.marks[brandId] ?? 'none';

interface PartProps {
  market: Market;
  /** null is the overview of every place. */
  place: Place | null;
}

export function MarketView({ data }: { data: Dataset }) {
  const { market } = data;
  const money = useMoney();
  const [chosen, setChosen] = useState('');
  const [only, setOnly] = useState<'all' | 'gaps'>('all');
  const [mode, setMode] = useState<'serving' | 'first'>('serving');
  const places = detailedPlaces(market);
  const place = places.find((p) => p.id === chosen) ?? null;
  const { dates, checked, own } = basis(market);
  const part = { market, place };
  const mine = mineOf(market).name;
  const show = (to: Part) => {
    if (to === 'where' || to === 'gaps') setOnly(to === 'gaps' ? 'gaps' : 'all');
    if (to === 'serving' || to === 'first') setMode(to);
    showPart({ gaps: 'where', serving: 'prices', first: 'prices' }[to as string] ?? to);
  };

  return (
    <>
      <header>
        <div className="w hero">
          <div>
            <p className="top">
              {checked > 0
                ? `Checked ${dates}, from public pages and apps`
                : dates
                  ? `Entered on this page, ${dates}`
                  : 'Nothing entered yet'}
              {checked > 0 && own > 0 && (
                <>
                  . <b>{own === 1 ? '1 finding' : `${own} findings`} entered or changed here since</b>
                </>
              )}
            </p>
            <h1 aria-live="polite" dir="auto">
              {headline(market, place)}
            </h1>
            {!market.places.some((p) => Object.keys(p.marks).length) && (
              <p className="lead">
                Say where each brand is sold, and this page fills itself in.{' '}
                <a href="#data/market/places">Start with your places</a>
              </p>
            )}
          </div>
          {market.places.length > 0 && <Totals market={market} />}
        </div>
      </header>
      {places.length > 0 && (
        <nav aria-label="Place">
          <div className="w">
            <Segment
              label="Place"
              value={place?.id ?? ''}
              onChange={setChosen}
              options={[['', 'All'], ...places.map((p) => [p.id, p.name] as const)]}
            />
          </div>
        </nav>
      )}
      <main className="w">
        <Decision {...part} onMore={() => show('moves')} />
        <div className="kpis">
          {facts(market, place, money.price).map(({ part: to, ...fact }) => (
            <Tile key={fact.label} {...fact} onOpen={() => show(to)} />
          ))}
        </div>
        {place?.note && (
          <p className="placenote" dir="auto">
            <b>Note:</b> {place.note}
          </p>
        )}
        <div className="row">
          <Where {...part} only={only} setOnly={setOnly} />
          <Moves {...part} planStart={data.settings.planStart} />
        </div>
        <div className="row half">
          <Searches {...part} />
          <PriceToTry {...part} mode={mode} setMode={setMode} />
        </div>
        <div className="row half">
          <Fixes {...part} />
          <Ratings {...part} />
        </div>
        {market.notes.length > 0 && (
          <details>
            <summary>How this was checked, and what is open</summary>
            <ul>
              {market.notes.map((n) => (
                <li key={n.id} dir="auto">
                  {n.text}
                </li>
              ))}
            </ul>
          </details>
        )}
        <footer>
          {checked > 0 && `An outside view, not built on ${mine}’s own data. `}
          <a href="#data/market">Change anything on this page</a>, or <a href="#guide">read how it works</a>.
        </footer>
      </main>
    </>
  );
}

/** The first decision the plan waits for, and what was seen that makes it matter. */
export function Decision({ market, place, onMore }: PartProps & { onMore?: () => void }) {
  const [first, ...later] = decisions(market, place);
  if (!first) return null;
  const phase = market.phases.find((p) => p.id === first.phaseId)!;
  return (
    <section className="decision" aria-label="Decide first">
      <div>
        <p className="eyebrow">Decide first</p>
        <h2 dir="auto">
          {first.label}: {first.text}
        </h2>
        {first.why && <p dir="auto">{first.why}</p>}
      </div>
      <dl>
        <div>
          <dt>To settle</dt>
          <dd dir="auto">{first.decide}</dd>
        </div>
        <div>
          <dt>Waiting for it</dt>
          <dd dir="auto">{phaseText(phase)}</dd>
        </div>
        {later.length > 0 && (
          <div>
            <dt>After that</dt>
            <dd dir="auto">{later.map((m) => `${m.label}, ${m.decide}`).join('. ')}</dd>
          </div>
        )}
      </dl>
      {onMore && (
        <button type="button" className="quiet" onClick={onMore}>
          See the plan
        </button>
      )}
    </section>
  );
}

export function Totals({ market }: { market: Market }) {
  const total = market.places.length;
  const gaps = market.places.filter((p) => isGap(market, p)).length;
  // Your own bar also shows the gaps, next to the places that sell you.
  const mark = (at: number, seen: number, checked: number, own: boolean) =>
    at < seen ? 'f' : own && at < seen + gaps ? 'g' : at < checked ? undefined : 'q';
  return (
    <div className="tot" role="group" aria-label="Places each brand is sold, out of those checked">
      {tally(market).map(({ brand, seen, checked }, i) => (
        <div key={brand.id} className={i ? undefined : 'a'}>
          <b dir="auto">{brand.name}</b>
          <p
            aria-hidden="true"
            style={{
              gridTemplateColumns: `repeat(${total}, minmax(0, 1fr))`,
              gap: total > 30 ? 1 : undefined,
            }}
          >
            {market.places.map((p, j) => (
              <i key={p.id} className={mark(j, seen, checked, !i)} />
            ))}
          </p>
          <span>{checked ? `${seen} of ${checked}` : '–'}</span>
        </div>
      ))}
    </div>
  );
}

/** Puts the groups into two columns of about the same height. */
function columns(groups: ReturnType<typeof groupsOf>): (typeof groups)[] {
  const size = (list: typeof groups) => list.reduce((n, g) => n + g.places.length + 1, 0);
  let best = groups.length;
  for (let i = 1; i < groups.length; i++) {
    const gap = (at: number) => Math.abs(size(groups.slice(0, at)) - size(groups.slice(at)));
    if (gap(i) < gap(best)) best = i;
  }
  return [groups.slice(0, best), groups.slice(best)].filter((c) => c.length);
}

function Where({
  market,
  place,
  only,
  setOnly,
}: PartProps & { only: 'all' | 'gaps'; setOnly: (only: 'all' | 'gaps') => void }) {
  const brands = comparedBrands(market);
  const gaps = market.places.filter((p) => isGap(market, p)).length;
  const total = market.places.length;
  const mine = mineOf(market).name;
  return (
    <Box
      id="where"
      title="Where each brand is sold"
      sub={
        only === 'gaps'
          ? `In ${gaps} places a rival is sold and ${mine} was not found`
          : `${total} ${total === 1 ? 'place' : 'places'}`
      }
      edit={<EditLink to="market/places" what="places" />}
      side={
        gaps > 0 && (
          <Segment
            label="Places"
            hideLabel
            small
            value={only}
            onChange={setOnly}
            options={[
              ['all', `All ${total} places`],
              ['gaps', `${gaps} ${gaps === 1 ? 'gap' : 'gaps'}`],
            ]}
          />
        )
      }
    >
      {total ? (
        <>
          <div className={`grid${total > 8 ? ' two' : ''}`}>
            {(total > 8 ? columns(groupsOf(market.places)) : [groupsOf(market.places)]).map((groups) => (
              <div className="scroll" key={groups[0]!.name}>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Place</th>
                      {brands.map((b) => (
                        <th scope="col" key={b.id} dir="auto">
                          {b.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  {groups.map((group) => (
                    <tbody key={group.name}>
                      <tr className="grp">
                        <td colSpan={brands.length + 1} dir="auto">
                          {group.name}
                        </td>
                      </tr>
                      {group.places.map((p) => {
                        const gap = isGap(market, p);
                        return (
                          <tr
                            key={p.id}
                            className={`${p.id === place?.id ? 'on' : ''}${only === 'gaps' && !gap ? ' off' : ''}`}
                            data-tip={[
                              [p.name, p.date && shortDate(p.date)].filter(Boolean).join(', '),
                              p.note,
                              p.by === 'own' && 'Entered or changed on this page',
                            ]
                              .filter(Boolean)
                              .join('\n')}
                          >
                            <td>
                              <span dir="auto">{p.name}</span> <Yours by={p.by} />
                            </td>
                            {brands.map((b, i) => {
                              const mark = markOf(p, b.id);
                              return (
                                <td key={b.id} className={i ? undefined : gap ? 'gap' : 'ar'}>
                                  <i
                                    className={`m ${i ? '' : 'mine '}${MARK_CLASS[mark]}`}
                                    role="img"
                                    aria-label={`${b.name} ${MARK_WORD[mark]}`}
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  ))}
                </table>
              </div>
            ))}
          </div>
          <p className="key">
            <span>
              <i className="m mine S" />
              {mine} is there
            </span>
            <span>
              <i className="m S" />
              Rival seen
            </span>
            <span>
              <i className="m N" />
              Not found
            </span>
            <span>
              <i className="m Q" />
              Not checked
            </span>
            <span>
              <i className="gp" />A rival is there, {mine} is not
            </span>
          </p>
        </>
      ) : (
        <p className="none">No places yet. Add the shops and apps you want to follow.</p>
      )}
    </Box>
  );
}

function Moves({ market, place, planStart }: PartProps & { planStart: string }) {
  const list = market.moves.filter((m) => (place ? m.placeIds.includes(place.id) : m.main));
  const end = Math.max(0, ...market.phases.map((p) => p.to ?? 0));
  return (
    <Box
      id="moves"
      title="Decisions and next moves"
      sub={`Day 1 is ${weekdayDate(planStart)}`}
      edit={<EditLink to="market/moves" what="next moves" />}
      className="moves"
    >
      {market.phases.map((phase) => {
        const moves = list.filter((m) => m.phaseId === phase.id);
        if (!moves.length) return null;
        return (
          <div key={phase.id}>
            <p className="phase" dir="auto">
              {phaseText(phase)}
            </p>
            <ul className="list">
              {moves.map((m) => (
                <li key={m.id} dir="auto">
                  <span className="p">{m.label}</span> {m.text}
                  {m.decide && (
                    <>
                      {' '}
                      <span className="tag">Decide: {m.decide}</span>
                    </>
                  )}
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {!list.length && <p className="none">No moves {place ? `for ${place.name}` : 'planned'} yet.</p>}
      {place?.target && (
        <div className="goal" dir="auto">
          <b>{end ? `Target by day ${end}` : 'Target'}</b>
          {place.target}
        </div>
      )}
    </Box>
  );
}

/** The first results as a row of cells. */
export function Strip({
  search,
  market,
  children,
}: {
  search: Search;
  market: Market;
  children?: ReactNode;
}) {
  return (
    <div className={`strip${search.byRow ? ' rows' : ''}`}>
      <Results search={search} market={market} letter={letters(market)} />
      {children}
    </div>
  );
}

function Searches({ market, place }: PartProps) {
  const list = market.searches.filter((s) => !place || s.placeId === place.id);
  const mine = mineOf(market).id;
  const letter = letters(market);
  const shown = new Set(list.flatMap((s) => s.results.map((r) => r.brandId)));
  return (
    <Box
      id="searches"
      title="What shoppers meet first in search"
      sub="First results, in order"
      edit={<EditLink to="market/searches" what="searches" />}
    >
      {list.map((s) => {
        const where = positionText(s, mine);
        return (
          <div className="sr" key={s.id}>
            <div>
              <span dir="auto">{nameOf(market.places, s.placeId)}</span> <Yours by={s.by} />
              <small dir="auto">
                “{s.words}”{s.date && `, ${shortDate(s.date)}`}
              </small>
            </div>
            <Strip search={s} market={market}>
              {s.note && (
                <span className="say" dir="auto">
                  {s.note}
                </span>
              )}
            </Strip>
            <b className={where === 'Not found' ? 'dn' : undefined}>{where}</b>
          </div>
        );
      })}
      {list.length ? (
        <p className="key">
          {market.brands
            .filter((b) => shown.has(b.id))
            .map((b) => (
              <span key={b.id} dir="auto">
                <i className={`t${b.id === mine ? ' mine' : ''}`}>{letter.get(b.id)}</i>
                {b.name}
              </span>
            ))}
          {shown.has(null) && (
            <span>
              <i className="t x" />
              Dashed: another brand, or not noted
            </span>
          )}
        </p>
      ) : (
        <p className="none">No search noted yet. Search as a shopper would, then list what came up.</p>
      )}
    </Box>
  );
}

function Results({
  search,
  market,
  letter,
}: {
  search: Search;
  market: Market;
  letter: Map<string, string>;
}) {
  const unit = search.byRow ? 'Row' : 'Result';
  const mine = mineOf(market).id;
  return search.results.map(({ brandId, ad }, i) => {
    const text = `${unit} ${i + 1}: ${nameOf(market.brands, brandId) || 'Another brand, or not noted'}${ad ? ', paid ad' : ''}`;
    return (
      <span
        key={i}
        className={`cell${brandId === mine ? ' mine' : brandId === null ? ' x' : ''}`}
        role="img"
        aria-label={text}
        data-tip={text}
      >
        {brandId !== null && `${search.byRow ? `Row ${i + 1} ` : ''}${letter.get(brandId)}`}
        {ad && <em>Ad</em>}
      </span>
    );
  });
}

function PriceToTry({
  market,
  place,
  mode,
  setMode,
}: PartProps & { mode: 'serving' | 'first'; setMode: (mode: 'serving' | 'first') => void }) {
  const money = useMoney();
  const mine = mineOf(market).id;
  const bar = (p: Market['prices'][number] | Market['packs'][number]) => ({
    id: p.id,
    name: p.item,
    value: p.amount ?? 0,
    label: p.amount === null ? '–' : p.amount.toFixed(Number.isInteger(p.amount) ? 0 : 2),
    strong: p.brandId === mine,
    by: p.by,
    extra: 'before' in p && p.before !== null && p.before > (p.amount ?? 0) ? p.before : undefined,
    tip: 'before' in p && p.before !== null ? `${money.price(p.before)} without the offer` : undefined,
  });
  const top = Math.max(1, ...market.prices.flatMap((p) => [p.amount ?? 0, p.before ?? 0]));
  const groups = market.places
    .filter((p) => !place || p.id === place.id)
    .map((p) => ({ place: p, items: market.prices.filter((x) => x.placeId === p.id) }))
    // The overview compares, so a place with one price is left to its own view.
    .filter((g) => g.items.length > (place ? 0 : 1));
  return (
    <Box
      id="prices"
      title="Price to try"
      sub={
        mode === 'first'
          ? `Smallest purchase seen for each brand, ${money.currency}`
          : `${money.currency} per serving. Dashed: price without the offer.`
      }
      edit={
        <EditLink
          to={mode === 'first' ? 'market/packs' : 'market/prices'}
          what={mode === 'first' ? 'first purchases' : 'prices'}
        />
      }
      side={
        <Segment
          label="Price view"
          hideLabel
          small
          value={mode}
          onChange={setMode}
          options={[
            ['serving', 'Per serving'],
            ['first', 'First purchase'],
          ]}
        />
      }
    >
      {mode === 'first' ? (
        market.packs.length ? (
          <Bars items={market.packs.map(bar)} max={Math.max(1, ...market.packs.map((p) => p.amount ?? 0))} />
        ) : (
          <p className="none">No first purchase noted yet.</p>
        )
      ) : groups.length ? (
        groups.map((g) => (
          <div className="pg" key={g.place.id}>
            <h3 dir="auto">
              {g.place.name}
              {g.place.marks[mine] === 'absent' && <small> no {mineOf(market).name} yet</small>}
            </h3>
            <Bars items={g.items.map(bar)} max={top} />
          </div>
        ))
      ) : (
        <p className="none">No price per serving noted {place ? 'here' : 'yet'}.</p>
      )}
    </Box>
  );
}

function Fixes({ market, place }: PartProps) {
  const list = market.fixes.filter((f) => (place ? f.placeIds.includes(place.id) : f.main));
  return (
    <Box
      title="Quick fixes on the pages"
      sub="Mistakes a shopper can see today"
      edit={<EditLink to="market/fixes" what="page fixes" />}
      className="fixes"
    >
      {list.length ? (
        <ul className="list">
          {list.map((f) => (
            <li key={f.id} dir="auto">
              <span className="p">{f.label}</span> {f.text} <Yours by={f.by} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="none">
          {place?.marks[mineOf(market).id] === 'absent'
            ? `No ${mineOf(market).name} page here yet, so nothing to fix. The work is getting listed.`
            : 'No page mistakes noted here.'}
        </p>
      )}
    </Box>
  );
}

function Ratings({ market, place }: PartProps) {
  const mine = mineOf(market).id;
  const groups = market.places
    .filter((p) => !place || p.id === place.id)
    .map((p) => ({ place: p, items: market.ratings.filter((r) => r.placeId === p.id) }))
    .filter((g) => g.items.length);
  const top = Math.max(1, ...market.ratings.map((r) => r.count ?? 0));
  return (
    <Box
      id="ratings"
      title="Proof from buyers"
      sub="Number of ratings"
      edit={<EditLink to="market/ratings" what="ratings" />}
    >
      {groups.map((g) => (
        <div className="pg" key={g.place.id}>
          <h3 dir="auto">{g.place.name}</h3>
          <Bars
            max={top}
            items={g.items.map((r) => ({
              id: r.id,
              name: r.item,
              value: r.count ?? 0,
              label: r.count === null ? '–' : r.count.toLocaleString('en'),
              strong: r.brandId === mine,
              by: r.by,
              tip: r.average === null ? undefined : `${r.average.toFixed(1)} out of 5 on average`,
              small: r.average === null ? undefined : `${r.average.toFixed(1)} out of 5`,
            }))}
          />
        </div>
      ))}
      {!groups.length && <p className="none">No ratings noted {place ? 'here' : 'yet'}.</p>}
    </Box>
  );
}
