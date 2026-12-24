import { useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { WeekPoint } from '../model/metrics';
import { shortDate } from '../model/weeks';
import { useMoney } from './format';

const HEIGHT = 260;
const PAD = { left: 66, right: 54, top: 12, bottom: 28 };

/** Round steps for the axis: 1, 2, 2.5 or 5 times a power of ten. */
export function axis(max: number): number[] {
  const rough = Math.max(max, 1) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= rough)!;
  return Array.from({ length: Math.ceil(Math.max(max, 1) / step) + 1 }, (_, i) => i * step);
}

export function LineChart({ points }: { points: WeekPoint[] }) {
  const money = useMoney();
  const svg = useRef<SVGSVGElement>(null);
  const [width, setWidth] = useState(640);
  const [at, setAt] = useState<number | null>(null);

  useLayoutEffect(() => {
    const measure = () => setWidth(svg.current?.clientWidth || 640);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(svg.current!);
    return () => observer.disconnect();
  }, []);

  const last = points.length - 1;
  const ticks = axis(Math.max(0, ...points.flatMap((p) => [p.sales ?? 0, p.plan ?? 0])));
  const x = (i: number) => PAD.left + (width - PAD.left - PAD.right) * (last ? i / last : 0.5);
  const y = (v: number) => HEIGHT - PAD.bottom - ((HEIGHT - PAD.top - PAD.bottom) * v) / ticks.at(-1)!;
  const path = (key: 'sales' | 'plan') => {
    let pen = false;
    return points
      .map((p, i) => {
        const v = p[key];
        const part = v === null ? '' : `${pen ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`;
        pen = v !== null;
        return part;
      })
      .join('');
  };
  const every = Math.max(1, Math.ceil(points.length / Math.max(2, Math.floor((width - 120) / 74))));
  const point = at === null ? undefined : points[at];

  const end = points[last];
  let salesY = y(end?.sales ?? 0);
  let planY = y(end?.plan ?? 0);
  if (end?.sales != null && end.plan !== null && Math.abs(salesY - planY) < 17) {
    const middle = (salesY + planY) / 2;
    const side = salesY <= planY ? -8.5 : 8.5;
    salesY = middle + side;
    planY = middle - side;
  }

  const move = (event: PointerEvent) => {
    const left = event.clientX - svg.current!.getBoundingClientRect().left;
    const step = last ? x(1) - x(0) : 1;
    setAt(Math.max(0, Math.min(last, Math.round((left - x(0)) / step))));
  };
  const key = (event: KeyboardEvent) => {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!by) return;
    event.preventDefault();
    setAt((now) => (now === null ? last : Math.max(0, Math.min(last, now + by))));
  };

  return (
    <>
      <svg
        ref={svg}
        className="line"
        height={HEIGHT}
        role="img"
        tabIndex={0}
        aria-label="Weekly sales against plan. Use the left and right arrow keys to read each week."
        onPointerMove={move}
        onPointerLeave={() => setAt(null)}
        onBlur={() => setAt(null)}
        onKeyDown={key}
      >
        {ticks.map((t) => (
          <g key={t}>
            <line x1={PAD.left} x2={width - PAD.right} y1={y(t)} y2={y(t)} stroke="var(--rule)" />
            <text x={PAD.left - 8} y={y(t) + 4} textAnchor="end">
              {t ? money.bare(t) : '0'}
            </text>
          </g>
        ))}
        {points.map(
          (p, i) =>
            (last - i) % every === 0 && (
              <text key={p.week} x={x(i)} y={HEIGHT - 6} textAnchor="middle">
                {shortDate(p.week)}
              </text>
            ),
        )}
        <path d={path('plan')} fill="none" stroke="var(--soft)" strokeWidth="1.5" strokeDasharray="6 4" />
        <path
          d={path('sales')}
          fill="none"
          stroke="var(--slate)"
          strokeWidth="2.5"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        {last === 0 && end?.sales != null && <circle cx={x(0)} cy={y(end.sales)} r="5" fill="var(--slate)" />}
        {end?.sales != null && (
          <text className="lead" x={width - PAD.right + 8} y={salesY + 4}>
            Sales
          </text>
        )}
        {end?.plan != null && (
          <text x={width - PAD.right + 8} y={planY + 4}>
            Plan
          </text>
        )}
        {point && at !== null && (
          <line x1={x(at)} x2={x(at)} y1={PAD.top} y2={HEIGHT - PAD.bottom} stroke="var(--ink)" />
        )}
        {point && at !== null && point.sales !== null && (
          <circle
            cx={x(at)}
            cy={y(point.sales)}
            r="5"
            fill="var(--slate)"
            stroke="var(--card)"
            strokeWidth="2"
          />
        )}
      </svg>
      <p className="read" role="status">
        {point ? (
          <>
            Week of {shortDate(point.week)}: sales <b>{money.full(point.sales)}</b>, plan{' '}
            <b>{money.full(point.plan)}</b>
          </>
        ) : (
          'Point at a week to read it'
        )}
      </p>
    </>
  );
}
