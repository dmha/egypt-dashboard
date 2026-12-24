/** The dashboard as a short walk, one point to a screen. Everything on it comes from the same data as the pages. */
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { setCells } from '../model/edit';
import { foundText, gapList, headline, lowestSearch, mineOf, phaseText, tally } from '../model/marketFacts';
import { byChannel, byWeek, originOf, selectRows, summarise } from '../model/metrics';
import type { Dataset } from '../model/types';
import { shortDate } from '../model/weeks';
import { LineChart } from './LineChart';
import { Decision, Strip, Totals } from './MarketView';
import { WhatIf, salesHeadline } from './SalesView';
import { NumberInput } from './fields';
import { change, useMoney } from './format';
import { OriginTag } from './parts';
import { START_FILTER, periodText, resolveFilter } from './salesFilter';

interface Step {
  title: string;
  body: ReactNode;
}

export function Present({ data, step }: { data: Dataset; step: number }) {
  const steps = useSteps(data);
  const at = Math.min(Math.max(1, Math.round(step)), Math.max(1, steps.length));
  const title = useRef<HTMLHeadingElement>(null);
  const go = (to: number) => {
    if (to >= 1 && to <= steps.length) location.hash = `#present/${to}`;
  };

  useEffect(() => {
    title.current?.focus({ preventScroll: true });
  }, [at]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (event.key === 'Escape') location.hash = '#market';
      // A box or a slider keeps its own arrow keys.
      if ((event.target as Element).closest?.('input, select, textarea')) return;
      const by = { ArrowRight: 1, PageDown: 1, ArrowLeft: -1, PageUp: -1 }[event.key];
      if (!by) return;
      event.preventDefault();
      go(at + by);
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  });

  const now = steps[at - 1];
  return (
    <div className="present">
      <main key={at}>
        {now ? (
          <>
            <h1 ref={title} tabIndex={-1} dir="auto">
              {now.title}
            </h1>
            {now.body}
          </>
        ) : (
          <>
            <h1 ref={title} tabIndex={-1}>
              Nothing to present yet
            </h1>
            <p className="lead">
              <a href="#data/market/places">Say where each brand is sold</a>, and the walk builds itself.
            </p>
          </>
        )}
      </main>
      <div className="controls" role="group" aria-label="Presentation">
        <a href="#market">Close</a>
        <span className="gap" />
        <span role="status">{steps.length > 0 && `${at} of ${steps.length}`}</span>
        <button type="button" className="quiet" disabled={at <= 1} onClick={() => go(at - 1)}>
          Back
        </button>
        <button type="button" className="main" disabled={at >= steps.length} onClick={() => go(at + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}

function useSteps(data: Dataset): Step[] {
  const { market } = data;
  const money = useMoney();
  const mine = mineOf(market);
  const filter = resolveFilter(data, START_FILTER);
  const rows = useMemo(() => selectRows(data, filter), [data, filter.from, filter.to]);
  const steps: Step[] = [];

  if (tally(market).some((t) => t.checked))
    steps.push({ title: headline(market, null), body: <Totals market={market} /> });

  const gaps = gapList(market);
  if (gaps.length)
    steps.push({
      title: `${gaps.length} ${gaps.length === 1 ? 'place sells' : 'places sell'} a rival, and ${mine.name} was not found there`,
      body: (
        <ul className="gaps">
          {gaps.map(({ place, rivals }) => (
            <li key={place.id}>
              <b dir="auto">{place.name}</b>
              <span dir="auto">{rivals.join(', ')}</span>
            </li>
          ))}
        </ul>
      ),
    });

  const search = lowestSearch(market);
  const where = search && market.places.find((p) => p.id === search.placeId);
  if (search && where) {
    const move = market.moves.find((m) => m.placeIds.length === 1 && m.placeIds[0] === where.id);
    const shown = new Set(search.results.map((r) => r.brandId));
    steps.push({
      title: foundText(market, where, search),
      body: (
        <>
          <Strip search={search} market={market} />
          <p className="names">
            {market.brands
              .filter((b) => shown.has(b.id))
              .map((b) => (
                <span key={b.id} dir="auto" className={b.id === mine.id ? 'mine' : undefined}>
                  {b.name}: {search.results.filter((r) => r.brandId === b.id).length} of{' '}
                  {search.results.length}
                </span>
              ))}
          </p>
          <dl className="pair">
            {move && (
              <div>
                <dt>Next move</dt>
                <dd dir="auto">{move.text}</dd>
              </div>
            )}
            {where.target && (
              <div>
                <dt>Target</dt>
                <dd dir="auto">{where.target}</dd>
              </div>
            )}
          </dl>
        </>
      ),
    });
  }

  const summary = summarise(data, rows);
  if (summary.sales !== null) {
    const origin = originOf(rows, ['sales', 'plan']);
    const when = periodText(data, filter, START_FILTER.period);
    const worst = byChannel(data, filter)
      .filter((r) => (r.summary.planGap ?? 0) < 0)
      .sort((a, b) => a.summary.planGap! - b.summary.planGap!)[0];
    const tag = (
      <p className="lead">
        <OriginTag origin={origin} />{' '}
        {origin === 'sample' && `These numbers are invented. They are not ${mine.name}’s results.`}
      </p>
    );
    steps.push({
      title: salesHeadline(money, summary, when),
      body: (
        <>
          {tag}
          <div className="panel">
            <LineChart points={byWeek(data, filter)} />
          </div>
          {worst && (
            <p className="lead">
              <b dir="auto">{worst.channel.name}</b> is furthest behind plan, by{' '}
              {money.full(-worst.summary.planGap!)}.
            </p>
          )}
        </>
      ),
    });
    steps.push({
      title: 'Change one number, and the rest follows',
      body: <TryOne data={data} tag={tag} channelId={worst?.channel.id} when={when} />,
    });
    steps.push({
      title: 'What would one new place add?',
      body: <WhatIf data={data} rows={rows} origin={origin} />,
    });
  }

  if (market.moves.length)
    steps.push({
      title: 'What to settle first, and what follows',
      body: (
        <>
          <Decision market={market} place={null} />
          <ol className="stages">
            {market.phases.map((phase) => {
              const moves = market.moves.filter((m) => m.phaseId === phase.id && m.main);
              return (
                moves.length > 0 && (
                  <li key={phase.id}>
                    <h2 dir="auto">{phaseText(phase)}</h2>
                    <p dir="auto">{moves.map((m) => m.label).join(', ')}</p>
                  </li>
                )
              );
            })}
          </ol>
        </>
      ),
    });
  return steps;
}

/** One number to change in front of people. It works on a copy, so nothing is saved. */
function TryOne({
  data,
  tag,
  channelId,
  when,
}: {
  data: Dataset;
  tag: ReactNode;
  channelId?: string;
  when: string;
}) {
  const money = useMoney();
  const [value, setValue] = useState<number | null | undefined>(undefined);
  const [problem, setProblem] = useState('');
  const filter = resolveFilter(data, START_FILTER);
  const week = selectRows(data, filter).filter((r) => r.week === filter.to && r.sales !== null);
  const own = week.filter((r) => r.channelId === channelId);
  const row = (own.length ? own : week).sort((a, b) => b.sales! - a.sales!)[0];
  if (!row) return null;
  const { channelId: channel, productId } = row;
  const tried =
    value === undefined
      ? data
      : setCells(data, [{ week: row.week, channelId: channel, productId, measure: 'sales', value }]);
  const before = summarise(data, selectRows(data, filter));
  const after = summarise(tried, selectRows(tried, filter));
  const name = `${data.products.find((p) => p.id === productId)!.name} on ${data.channels.find((c) => c.id === channel)!.name}, week of ${shortDate(row.week)}`;
  const figures = [
    [`Sales ${when}`, money.full(before.sales), money.full(after.sales)],
    ['Against plan', change(before.againstPlan), change(after.againstPlan)],
  ] as const;
  return (
    <>
      {tag}
      <div className="try">
        <label>
          <span dir="auto">{name}</span>
          <NumberInput
            label={name}
            value={value === undefined ? row.sales : value}
            onProblem={setProblem}
            onCommit={(next) => {
              setProblem('');
              setValue(next);
              return true;
            }}
          />
          <small role="status">{problem || 'Type a number and press Enter. Nothing here is saved.'}</small>
        </label>
        {figures.map(([label, old, now]) => (
          <div key={label}>
            <span>{label}</span>
            <b>{now}</b>
            <small>{old === now ? 'before any change' : `was ${old}`}</small>
          </div>
        ))}
      </div>
    </>
  );
}
