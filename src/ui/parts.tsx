import { useEffect, useRef, type ReactNode } from 'react';
import type { Origin } from '../model/types';
import { ORIGIN_LABEL } from './format';

export function OriginTag({ origin }: { origin: Origin }) {
  return origin === 'none' ? null : <span className={`flag ${origin}`}>{ORIGIN_LABEL[origin]}</span>;
}

interface SegmentProps<T extends string> {
  label: string;
  hideLabel?: boolean;
  small?: boolean;
  options: readonly (readonly [value: T, text: string])[];
  value: T;
  onChange: (value: T) => void;
}

export function Segment<T extends string>({
  label,
  hideLabel,
  small,
  options,
  value,
  onChange,
}: SegmentProps<T>) {
  return (
    <fieldset className={`seg${small ? ' sm' : ''}`}>
      <legend className={hideLabel ? 'vh' : undefined}>{label}</legend>
      {options.map(([key, text]) => (
        <button key={key} type="button" aria-pressed={key === value} onClick={() => onChange(key)}>
          <span dir="auto">{text}</span>
        </button>
      ))}
    </fieldset>
  );
}

export interface BarItem {
  name: string;
  value: number;
  label: string;
  withoutOffer?: number;
  strong?: boolean;
}

export function Bars({ items, max, tall }: { items: BarItem[]; max: number; tall?: boolean }) {
  return (
    <div className={tall ? 'bars tall' : 'bars'}>
      {items.map((item) => (
        <div key={item.name} className={`pb${item.strong ? ' a' : ''}`}>
          <span dir="auto">{item.name}</span>
          <p>
            {item.withoutOffer !== undefined && (
              <s
                style={{
                  left: `${(item.value / max) * 100}%`,
                  width: `${((item.withoutOffer - item.value) / max) * 100}%`,
                }}
                data-tip={`About EGP ${Math.round(item.withoutOffer)} without the offer`}
              />
            )}
            <u style={{ width: `${(item.value / max) * 100}%` }} />
          </p>
          <span>{item.label}</span>
        </div>
      ))}
    </div>
  );
}

export function Box({
  title,
  sub,
  side,
  children,
  className = '',
}: {
  title: string;
  sub?: ReactNode;
  side?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const heading = (
    <>
      <h2>{title}</h2>
      {sub && <p className="sub">{sub}</p>}
    </>
  );
  return (
    <section className={`box ${className}`}>
      {side ? (
        <div className="head">
          <div>{heading}</div>
          {side}
        </div>
      ) : (
        heading
      )}
      {children}
    </section>
  );
}

/** One tooltip for the whole page. Any element with data-tip gets it on hover or focus. */
export function Tooltip() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const tip = box.current!;
    const hide = () => {
      tip.style.visibility = 'hidden';
    };
    const show = (event: Event) => {
      const target = (event.target as Element).closest?.<HTMLElement>('[data-tip]');
      if (!target) return hide();
      tip.textContent = target.dataset.tip!;
      const at = target.getBoundingClientRect();
      const size = tip.getBoundingClientRect();
      const left = Math.max(
        8,
        Math.min(innerWidth - size.width - 8, at.left + at.width / 2 - size.width / 2),
      );
      const above = at.top - size.height - 8;
      tip.style.left = `${left}px`;
      tip.style.top = `${above > 8 ? above : at.bottom + 8}px`;
      tip.style.visibility = 'visible';
    };
    const hideOnEscape = (event: KeyboardEvent) => event.key === 'Escape' && hide();
    document.addEventListener('pointerover', show);
    document.addEventListener('focusin', show);
    document.addEventListener('scroll', hide, true);
    document.addEventListener('keydown', hideOnEscape);
    return () => {
      document.removeEventListener('pointerover', show);
      document.removeEventListener('focusin', show);
      document.removeEventListener('scroll', hide, true);
      document.removeEventListener('keydown', hideOnEscape);
    };
  }, []);
  return <div id="tip" role="tooltip" ref={box} />;
}
