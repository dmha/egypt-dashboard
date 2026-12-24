import { useState } from 'react';
import {
  BRANDS,
  COUNTS,
  FACTS,
  FIRST_PURCHASE,
  FIXES,
  GAPS,
  HEADLINES,
  METHOD,
  MOVES,
  PHASES,
  PLACE_GROUPS,
  PLACES,
  PLATFORMS,
  PRICES,
  RATINGS,
  RESULT_NAMES,
  SEARCHES,
  TARGETS,
  isGap,
  type Search,
  type View,
} from '../data/findings';
import { Bars, Box, Segment } from './parts';

const SEEN: Record<string, string> = { S: 'seen', N: 'not found', Q: 'not checked' };
const strong = <T extends { name: string }>(items: T[]) =>
  items.map((i) => ({ ...i, strong: i.name.startsWith('Arise') }));

export function MarketView() {
  const [view, setView] = useState<View>('All');
  return (
    <>
      <header>
        <div className="w hero">
          <div>
            <p className="top">Checked 23 and 24 December 2026, from public pages and apps</p>
            <h1 aria-live="polite">{HEADLINES[view]}</h1>
          </div>
          <Totals />
        </div>
      </header>
      <nav aria-label="Platform">
        <div className="w">
          <Segment
            label="Platform"
            value={view}
            onChange={setView}
            options={[['All', 'All'], ...PLATFORMS.map((p) => [p, p] as const)]}
          />
        </div>
      </nav>
      <main className="w">
        <div className="kpis">
          {FACTS[view].map(([label, value, detail]) => (
            <div key={label}>
              <small>{label}</small>
              <b className={value === 'Not found' ? 'dn' : undefined}>{value}</b>
              <small>{detail}</small>
            </div>
          ))}
        </div>
        <div className="row">
          <Where view={view} />
          <Moves view={view} />
        </div>
        <div className="row half">
          <Searches view={view} />
          <PriceToTry view={view} />
        </div>
        <div className="row half">
          <Fixes view={view} />
          <Ratings view={view} />
        </div>
        <details>
          <summary>How this was checked, and what is open</summary>
          <ul>
            {METHOD.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </details>
        <footer>An outside view, not built on Arise’s own data.</footer>
      </main>
    </>
  );
}

function Totals() {
  return (
    <div className="tot" role="group" aria-label="Places each brand is sold, out of those checked">
      {COUNTS.map(({ brand, seen, checked }, i) => (
        <div key={brand} className={i ? undefined : 'a'}>
          <b>{brand}</b>
          <p aria-hidden="true">
            {PLACES.map((p, j) => (
              <i key={p.name} className={j < seen ? 'f' : j < checked ? undefined : 'q'} />
            ))}
          </p>
          <span>
            {seen} of {checked}
          </span>
        </div>
      ))}
    </div>
  );
}

function Where({ view }: { view: View }) {
  const [only, setOnly] = useState<'all' | 'gaps'>('all');
  return (
    <Box
      title="Where each brand is sold"
      sub={
        only === 'gaps'
          ? `In ${GAPS.length} places a rival is sold and Arise was not found`
          : `${PLACES.length} places, 23 and 24 December`
      }
      side={
        <Segment
          label="Places"
          hideLabel
          small
          value={only}
          onChange={setOnly}
          options={[
            ['all', `All ${PLACES.length} places`],
            ['gaps', `${GAPS.length} gaps`],
          ]}
        />
      }
    >
      <div className="two grid">
        {[PLACE_GROUPS.slice(0, 2), PLACE_GROUPS.slice(2)].map((groups) => (
          <table key={groups[0]!.name}>
            <thead>
              <tr>
                <th scope="col">Place</th>
                {BRANDS.map((b) => (
                  <th scope="col" key={b}>
                    {b}
                  </th>
                ))}
              </tr>
            </thead>
            {groups.map((group) => (
              <tbody key={group.name}>
                <tr className="grp">
                  <td colSpan={5}>{group.name}</td>
                </tr>
                {group.places.map((place) => (
                  <tr
                    key={place.name}
                    className={`${place.name === view ? 'on' : ''}${only === 'gaps' && !isGap(place) ? ' off' : ''}`}
                    data-tip={`${place.name}, ${place.date}${place.note ? `\n${place.note}` : ''}`}
                  >
                    <td>{place.name}</td>
                    {[...place.marks].map((mark, i) => (
                      <td key={BRANDS[i]} className={i ? undefined : isGap(place) ? 'gap' : 'ar'}>
                        <i
                          className={`m ${i ? '' : 'A '}${mark}`}
                          role="img"
                          aria-label={`${BRANDS[i]} ${SEEN[mark]}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        ))}
      </div>
      <p className="key">
        <span>
          <i className="m S" />
          Seen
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
          <i className="gp" />A rival is there, Arise is not
        </span>
      </p>
    </Box>
  );
}

function Moves({ view }: { view: View }) {
  const list = MOVES.filter((m) => (view === 'All' ? !m.onlyHere : m.platforms.includes(view)));
  return (
    <Box title="Decisions and next moves" sub="Day 1 is Monday 4 January 2027" className="moves">
      {PHASES.map((phase, i) => {
        const moves = list.filter((m) => m.phase === i);
        return (
          moves.length > 0 && (
            <div key={phase}>
              <p className="phase">{view === 'Amazon Now' ? 'After the Amazon titles are fixed' : phase}</p>
              <ul className="list">
                {moves.map((m) => (
                  <li key={m.label + m.text}>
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
          )
        );
      })}
      {TARGETS[view] && (
        <div className="goal">
          <b>Target by day 90</b>
          {TARGETS[view]}
        </div>
      )}
    </Box>
  );
}

function Searches({ view }: { view: View }) {
  return (
    <Box title="What shoppers meet first in search" sub="First results, left to right">
      {SEARCHES.filter((s) => view === 'All' || s.platform === view).map((s) => (
        <div className="sr" key={s.platform}>
          <div>
            {s.platform}
            <small>
              “{s.words}”, {s.date}
            </small>
          </div>
          <div className={`strip${s.byRow ? ' rows' : ''}`}>
            <Results search={s} />
            {s.note && <span className="say">{s.note}</span>}
          </div>
          <b className={s.good ? undefined : 'dn'}>{s.place}</b>
        </div>
      ))}
      <p className="key">
        {(['A', 'L', 'W', 'D'] as const).map((k) => (
          <span key={k}>
            <i className={`t ${k}`}>{k}</i>
            {RESULT_NAMES[k]}
          </span>
        ))}
        <span>
          <i className="t x" />
          Dashed: another brand, or not noted
        </span>
      </p>
    </Box>
  );
}

function Results({ search }: { search: Search }) {
  const unit = search.byRow ? 'Row' : 'Result';
  return search.results.map(({ mark, ad }, i) => {
    const text = `${unit} ${i + 1}: ${RESULT_NAMES[mark]}${ad ? ', paid ad' : ''}`;
    return (
      <span key={i} className={`cell ${mark}`} role="img" aria-label={text} data-tip={text}>
        {mark === 'x' ? '' : `${search.byRow ? `Row ${i + 1} ` : ''}${mark}`}
        {ad && <em>Ad</em>}
      </span>
    );
  });
}

function PriceToTry({ view }: { view: View }) {
  const [mode, setMode] = useState<'serving' | 'first'>('serving');
  const groups = PRICES.filter((g) => (view === 'All' ? g.platform !== 'Amazon Egypt' : g.platform === view));
  return (
    <Box
      title="Price to try"
      sub={
        mode === 'first'
          ? 'Smallest purchase seen for each brand, EGP'
          : 'EGP per serving, sachets and sticks. Dashed: price without the offer.'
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
        <>
          <Bars items={strong(FIRST_PURCHASE)} max={150} />
          <p className="none">No single Arise sachet was found.</p>
        </>
      ) : groups.length ? (
        groups.map((g) => (
          <div className="pg" key={g.platform}>
            <h3>
              {g.platform}
              {g.note && <small> {g.note}</small>}
            </h3>
            <Bars items={strong(g.items)} max={40} />
          </div>
        ))
      ) : (
        <p className="none">No price per serving noted here.</p>
      )}
    </Box>
  );
}

function Fixes({ view }: { view: View }) {
  const list = FIXES.filter((f) => (view === 'All' ? f.top : f.platforms.includes(view)));
  return (
    <Box title="Quick fixes on the pages" sub="Seen 23 December" className="fixes">
      {list.length ? (
        <ul className="list">
          {list.map((f) => (
            <li key={f.text}>
              <span className="p">{f.label}</span> {f.text}
            </li>
          ))}
        </ul>
      ) : (
        <p className="none">
          {view === 'Rabbit'
            ? 'All four flavours are live. The work here is a better place in search.'
            : 'No Arise page here yet, so nothing to fix. The work is getting listed.'}
        </p>
      )}
    </Box>
  );
}

function Ratings({ view }: { view: View }) {
  if (view === 'Amazon Egypt') {
    return (
      <Box title="Proof from buyers" sub="Amazon Egypt, 23 December">
        <p className="none">
          <b className="big">5.0</b> for Tangerine, from 11 ratings
        </p>
      </Box>
    );
  }
  if (view !== 'All' && view !== 'noon') {
    return (
      <Box title="Proof from buyers">
        <p className="none">No ratings noted here.</p>
      </Box>
    );
  }
  return (
    <Box title="Proof from buyers" sub="Number of ratings on noon, 23 December">
      <Bars items={strong(RATINGS)} max={RATINGS[0]!.value} tall />
      <p className="none">Arise has 6, 6 and 1 by flavour.</p>
    </Box>
  );
}
