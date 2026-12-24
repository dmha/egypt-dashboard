import { useMemo, useState } from 'react';
import { mineOf, openDoors } from '../model/marketFacts';
import {
  alerts,
  byChannel,
  byWeek,
  growth,
  limitsOf,
  originOf,
  selectRows,
  stockGrid,
  summarise,
  type Alert,
  type Summary,
} from '../model/metrics';
import { NO_CHANGE, runScenario, type Assumptions } from '../model/scenario';
import type { Dataset, Filter, Origin, SalesRow } from '../model/types';
import { longDate, shortDate } from '../model/weeks';
import { LineChart } from './LineChart';
import { NONE, change, percent, useMoney, type MoneyFormat } from './format';
import { Box, EditLink, OriginTag, Tile, showPart } from './parts';
import { periodText, type SalesFilter } from './salesFilter';

interface Props {
  data: Dataset;
  choice: SalesFilter;
  onChoice: (choice: SalesFilter) => void;
  filter: Filter;
}

export function SalesView({ data, choice, onChoice, filter }: Props) {
  const money = useMoney();
  const limits = limitsOf(data);
  const rows = useMemo(() => selectRows(data, filter), [data, filter]);
  const summary = useMemo(() => summarise(data, rows), [data, rows]);
  const origin = originOf(rows, ['sales', 'plan', 'units', 'inStockPct', 'adSpend']);
  const channels = data.channels.filter((c) => !c.hidden);
  const results = useMemo(() => byChannel(data, filter), [data, filter]);
  const worst = results
    .filter((r) => (r.summary.planGap ?? 0) < 0)
    .sort((a, b) => a.summary.planGap! - b.summary.planGap!)[0];

  return (
    <>
      <header>
        <div className="w hero one">
          <div>
            <p className="top">
              <OriginTag origin={origin} /> {period(filter)}
            </p>
            <h1 aria-live="polite">
              {salesHeadline(money, summary, periodText(data, filter, choice.period))}
            </h1>
            {worst && results.length > 1 && (
              <p className="lead">
                <span dir="auto">{worst.channel.name}</span> is furthest behind plan, by{' '}
                {money.full(-worst.summary.planGap!)}.
              </p>
            )}
          </div>
          {origin !== 'own' && (
            <p className="notice">
              {origin === 'none' ? (
                <>There are no numbers for this choice yet.</>
              ) : (
                <>
                  <b>
                    {origin === 'sample'
                      ? 'These sales are invented.'
                      : 'Some of these numbers are still invented.'}
                  </b>{' '}
                  They show how the page works and are not {mineOf(data.market).name}’s results.
                </>
              )}{' '}
              <a href="#data">Enter or import your own</a>
            </p>
          )}
        </div>
      </header>
      <nav aria-label="Filters">
        <div className="w filters">
          <fieldset className="seg">
            <legend>Channel</legend>
            <button
              type="button"
              aria-pressed={!choice.channelIds}
              onClick={() => onChoice({ ...choice, channelIds: null })}
            >
              All
            </button>
            {channels.map((c) => {
              const on = choice.channelIds?.includes(c.id) ?? false;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => {
                    const next = on
                      ? choice.channelIds!.filter((id) => id !== c.id)
                      : [...(choice.channelIds ?? []), c.id];
                    onChoice({ ...choice, channelIds: next.length ? next : null });
                  }}
                >
                  <span dir="auto">{c.name}</span>
                </button>
              );
            })}
          </fieldset>
          <label>
            Product
            <select
              value={choice.productId ?? ''}
              onChange={(e) => onChoice({ ...choice, productId: e.target.value || null })}
            >
              <option value="">All</option>
              {data.products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Period
            <select
              value={choice.period}
              onChange={(e) =>
                onChoice({
                  ...choice,
                  period: e.target.value as SalesFilter['period'],
                  from: filter.from,
                  to: filter.to,
                })
              }
            >
              <option value="4">Last 4 weeks</option>
              <option value="12">Last 12 weeks</option>
              <option value="all">All weeks</option>
              <option value="custom">Choose weeks</option>
            </select>
          </label>
          {choice.period === 'custom' && (
            <>
              <label>
                From
                <select
                  value={filter.from}
                  onChange={(e) =>
                    onChoice({
                      ...choice,
                      from: e.target.value,
                      to: e.target.value > filter.to ? e.target.value : filter.to,
                    })
                  }
                >
                  {data.weeks.map((w) => (
                    <option key={w} value={w}>
                      {shortDate(w)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                To
                <select
                  value={filter.to}
                  onChange={(e) =>
                    onChoice({
                      ...choice,
                      to: e.target.value,
                      from: e.target.value < filter.from ? e.target.value : filter.from,
                    })
                  }
                >
                  {data.weeks.map((w) => (
                    <option key={w} value={w}>
                      {shortDate(w)}
                    </option>
                  ))}
                </select>
              </label>
            </>
          )}
        </div>
      </nav>
      <main className="w">
        <Tiles data={data} filter={filter} summary={summary} />
        <div className="row">
          <Box
            id="weeks"
            title="Weekly sales against plan"
            sub={`${money.currency}, by the Sunday each week starts`}
            edit={<EditLink to="" what="weekly numbers" />}
            side={<OriginTag origin={originOf(rows, ['sales', 'plan'])} />}
          >
            <LineChart points={byWeek(data, filter)} />
          </Box>
          <Attention
            list={alerts(data, filter)}
            origin={origin}
            onOpen={(a) => {
              onChoice({ ...choice, channelIds: [a.channelId], productId: a.productId });
              window.scrollTo?.(0, 0);
            }}
          />
        </div>
        <div className="row half">
          <Channels data={data} filter={filter} origin={originOf(rows, ['sales', 'plan'])} />
          <Stock data={data} filter={filter} origin={summary.inStockOrigin} />
        </div>
        <WhatIf data={data} rows={rows} origin={origin} />
        <details id="how" tabIndex={-1}>
          <summary>How each figure is worked out</summary>
          <ul>
            <li>
              <b>Against plan:</b> sales divided by plan, only for lines that hold both.
            </li>
            <li>
              <b>Margin:</b> sales, less the platform fee, less units times unit cost, less ads. It shows
              nothing until every input is there.
            </li>
            <li>
              <b>In stock:</b> the plain average of the in-stock figures entered.
            </li>
            <li>
              <b>Sales per {money.currency} 1 of ads:</b> all sales divided by ad spend, so it also counts
              sales that would have come without ads.
            </li>
            <li>
              <b>Needs attention:</b> {percent(-limits.behindPlan * 100)} or more behind plan, in stock under{' '}
              {limits.inStockPct}%, or margin under {percent(limits.marginRate * 100)}.
            </li>
          </ul>
        </details>
        <footer>
          Numbers stay in this browser. There is no account and no live link to the platforms.{' '}
          <a href="#guide">Read how it works</a>.
        </footer>
      </main>
    </>
  );
}

const period = (f: Filter) => `Weeks of ${shortDate(f.from)} to ${longDate(f.to)}`;

export function salesHeadline(money: MoneyFormat, s: Summary, when: string): string {
  if (s.sales === null) return 'No sales entered for this choice yet';
  if (s.againstPlan === null) return `Sales are ${money.full(s.sales)} ${when}`;
  if (Math.abs(s.againstPlan) < 0.0005) return `Sales are on plan ${when}`;
  return `Sales are ${change(s.againstPlan).slice(1)} ${s.againstPlan < 0 ? 'below' : 'above'} plan ${when}`;
}

function Tiles({ data, filter, summary: s }: { data: Dataset; filter: Filter; summary: Summary }) {
  const money = useMoney();
  const limits = limitsOf(data);
  const up = growth(data, filter);
  const tiles: {
    part: string;
    label: string;
    value: string;
    detail: string;
    origin: Origin;
    bad?: boolean;
  }[] = [
    {
      part: 'weeks',
      label: 'Sales',
      value: money.short(s.sales),
      detail: up === null ? 'No earlier period to compare' : `${change(up)} on the period before`,
      origin: s.salesOrigin,
    },
    {
      part: 'channels',
      label: 'Against plan',
      value: change(s.againstPlan),
      detail:
        s.planGap === null
          ? 'Enter a plan to compare'
          : `${money.full(Math.abs(s.planGap))} ${s.planGap < 0 ? 'short' : 'over'}`,
      origin: s.planOrigin,
      bad: (s.againstPlan ?? 0) <= limits.behindPlan,
    },
    {
      part: 'channels',
      label: 'Margin after fees and ads',
      value: s.margin.rate === null ? NONE : percent(s.margin.rate * 100),
      detail: s.margin.missing.length
        ? `Add ${s.margin.missing.slice(0, 2).join(' and ')}`
        : s.margin.value === null
          ? 'Enter sales first'
          : money.full(s.margin.value),
      origin: s.margin.origin,
      bad: s.margin.rate !== null && s.margin.rate < limits.marginRate,
    },
    {
      part: 'stock',
      label: 'In stock',
      value: percent(s.inStockPct),
      detail: 'average of what was entered',
      origin: s.inStockOrigin,
      bad: s.inStockPct !== null && s.inStockPct < limits.inStockPct,
    },
    {
      part: 'how',
      label: `Sales per ${money.currency} 1 of ads`,
      value: s.salesPerAd === null ? NONE : `${money.currency} ${s.salesPerAd.toFixed(1)}`,
      detail: 'all sales, not only from ads',
      origin: s.adOrigin,
    },
  ];
  return (
    <div className="kpis live">
      {tiles.map(({ origin, part, ...tile }) => (
        <Tile key={tile.label} {...tile} onOpen={() => showPart(part)}>
          <OriginTag origin={origin} />
        </Tile>
      ))}
    </div>
  );
}

function Attention({
  list,
  origin,
  onOpen,
}: {
  list: Alert[];
  origin: Origin;
  onOpen: (alert: Alert) => void;
}) {
  const money = useMoney();
  const say = (a: Alert) =>
    a.kind === 'plan'
      ? `${change(a.value).slice(1)} behind plan, ${money.full(a.size)}`
      : a.kind === 'stock'
        ? `in stock ${percent(a.value)}`
        : `margin is ${percent(a.value * 100)}`;
  return (
    <Box
      title="Needs attention"
      sub="Most urgent first. Press one to see only its numbers."
      edit={<EditLink to="settings" what="when something needs attention" />}
      side={<OriginTag origin={origin} />}
    >
      {list.length ? (
        <ul className="list roomy">
          {list.slice(0, 7).map((a) => (
            <li key={a.kind + a.where}>
              <button type="button" className="line-button" onClick={() => onOpen(a)}>
                <span className="p" dir="auto">
                  {a.where}
                </span>{' '}
                {say(a)}
              </button>
            </li>
          ))}
          {list.length > 7 && <li className="none">and {list.length - 7} more</li>}
        </ul>
      ) : (
        <p className="none">
          {origin === 'none' ? 'Nothing to check until there are numbers.' : 'Nothing is outside the limits.'}
        </p>
      )}
    </Box>
  );
}

function Channels({ data, filter, origin }: { data: Dataset; filter: Filter; origin: Origin }) {
  const money = useMoney();
  const limits = limitsOf(data);
  const list = byChannel(data, filter);
  const max = Math.max(1, ...list.flatMap((r) => [r.summary.sales ?? 0, r.plan ?? 0]));
  return (
    <Box id="channels" title="Channels" sub="Bar: sales. Line: plan." side={<OriginTag origin={origin} />}>
      <div className="scroll">
        <table className="channels">
          <thead>
            <tr>
              <th scope="col">Channel</th>
              <th scope="col">Sales</th>
              <th scope="col">Against plan</th>
              <th scope="col">Margin</th>
            </tr>
          </thead>
          <tbody>
            {list.map(({ channel, summary: s, plan }) => (
              <tr key={channel.id}>
                <td>
                  <span dir="auto">{channel.name}</span>
                  <p className="meter" aria-hidden="true">
                    <u style={{ width: `${((s.sales ?? 0) / max) * 100}%` }} />
                    {plan !== null && <i style={{ left: `${(plan / max) * 100}%` }} />}
                  </p>
                </td>
                <td>{money.short(s.sales)}</td>
                <td className={(s.againstPlan ?? 0) <= limits.behindPlan ? 'dn' : undefined}>
                  {change(s.againstPlan)}
                </td>
                <td data-tip={s.margin.missing.length ? `Add ${s.margin.missing.join(', ')}` : undefined}>
                  {s.margin.rate === null ? NONE : percent(s.margin.rate * 100)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  );
}

function Stock({ data, filter, origin }: { data: Dataset; filter: Filter; origin: Origin }) {
  const limits = limitsOf(data);
  const grid = stockGrid(data, filter);
  return (
    <Box
      id="stock"
      title="In stock"
      sub={`By product and channel. Under ${limits.inStockPct}% is marked.`}
      side={<OriginTag origin={origin} />}
    >
      <div className="scroll">
        <table className="heat">
          <thead>
            <tr>
              <th scope="col">Product</th>
              {grid[0]?.map((c) => (
                <th scope="col" key={c.channel.id} dir="auto">
                  {c.channel.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((line) => (
              <tr key={line[0]?.product.id ?? 'none'}>
                <th scope="row" dir="auto">
                  {line[0]?.product.name}
                </th>
                {line.map(({ channel, inStockPct: v }) => {
                  const low = v !== null && v < limits.inStockPct;
                  return (
                    <td key={channel.id}>
                      <div className={v === null ? 'empty' : low ? 'low' : undefined}>
                        {low && '▼ '}
                        {v === null ? '–' : percent(v)}
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Box>
  );
}

export function WhatIf({ data, rows, origin }: { data: Dataset; rows: SalesRow[]; origin: Origin }) {
  const money = useMoney();
  const start: Assumptions = { ...NO_CHANGE, inStockTarget: 95 };
  const [a, setA] = useState(start);
  const [doors, setDoors] = useState<string[]>([]);
  const free = openDoors(data);
  const chosen = doors.filter((d) => free.includes(d));
  const r = runScenario(data, rows, { ...a, newChannels: chosen.length });
  const set = (change: Partial<Assumptions>) => setA({ ...a, ...change });
  const steps: [string, number, boolean?][] = [
    ['Sales now', r.before, true],
    ['Better stock', r.fromStock],
    ['New price', r.fromPrice],
    ['New channels', r.fromNewChannels],
    ['Sales after', r.after, true],
  ];
  const max = Math.max(1, r.before, r.after, r.before + r.fromStock);
  return (
    <Box
      title="What if"
      sub="An estimate from the numbers above. Change any assumption."
      side={
        <div className="side">
          <OriginTag origin={origin} />
          <button
            type="button"
            className="quiet"
            onClick={() => {
              setA(start);
              setDoors([]);
            }}
          >
            Reset
          </button>
        </div>
      }
      className="whatif"
    >
      <div className="levers">
        <div>
          <label htmlFor="wi-stock">
            Every product in stock at least <output>{a.inStockTarget}%</output>
          </label>
          <input
            id="wi-stock"
            type="range"
            min="80"
            max="100"
            value={a.inStockTarget}
            onChange={(e) => set({ inStockTarget: +e.target.value })}
          />
          <label htmlFor="wi-price">
            Price <output>{a.pricePct ? change(a.pricePct / 100).replace('.0', '') : 'no change'}</output>
          </label>
          <input
            id="wi-price"
            type="range"
            min="-30"
            max="30"
            value={a.pricePct}
            onChange={(e) => set({ pricePct: +e.target.value })}
          />
          <label htmlFor="wi-sense" className="inline">
            Units lost for each 1% price rise
            <input
              id="wi-sense"
              type="number"
              min="0"
              max="5"
              step="0.1"
              value={-a.sensitivity}
              onChange={(e) => set({ sensitivity: -Math.min(5, Math.max(0, +e.target.value || 0)) })}
            />
            %
          </label>
        </div>
        <fieldset>
          <legend>Open in a place that sells a rival today</legend>
          <div className="chips">
            {free.map((name) => (
              <button
                key={name}
                type="button"
                aria-pressed={chosen.includes(name)}
                onClick={() =>
                  setDoors(chosen.includes(name) ? chosen.filter((d) => d !== name) : [...chosen, name])
                }
              >
                {name}
              </button>
            ))}
            {!free.length && (
              <p className="none">No gaps noted. Add places under Market check to try this.</p>
            )}
          </div>
          <label htmlFor="wi-share">
            Each one sells <output>{a.newChannelShare}%</output> of an average channel today
          </label>
          <input
            id="wi-share"
            type="range"
            min="10"
            max="150"
            step="5"
            value={a.newChannelShare}
            onChange={(e) => set({ newChannelShare: +e.target.value })}
          />
        </fieldset>
        <div className="steps" role="status">
          {r.before > 0 ? (
            <>
              {steps.map(
                ([name, value, total]) =>
                  (total || Math.abs(value) >= 0.5) && (
                    <div key={name} className={total ? 'total' : undefined}>
                      <span>{name}</span>
                      <p aria-hidden="true">
                        <u
                          className={value < 0 ? 'less' : undefined}
                          style={{ width: `${(Math.abs(value) / max) * 100}%` }}
                        />
                      </p>
                      <b>
                        {total
                          ? money.short(value)
                          : `${value < 0 ? '−' : '+'}${money.short(Math.abs(value))}`}
                      </b>
                    </div>
                  ),
              )}
              <p className="sum">
                <b>{change(r.after / r.before - 1)}</b> sales
                {r.marginAfter !== null && r.marginBefore !== null && (
                  <>
                    , and margin goes from {money.short(r.marginBefore)} to {money.short(r.marginAfter)}
                  </>
                )}
              </p>
            </>
          ) : (
            <p className="none">Enter some sales to try this.</p>
          )}
        </div>
      </div>
      <p className="sub small">
        Taken as given: demand stays the same when stock improves, ad spend does not change, and a new channel
        earns the same margin rate as the rest.
      </p>
    </Box>
  );
}
