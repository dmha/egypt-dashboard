import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import type { By, Origin } from '../model/types';
import { ORIGIN_LABEL } from './format';

export function OriginTag({ origin }: { origin: Origin }) {
  return origin === 'none' ? null : <span className={`flag ${origin}`}>{ORIGIN_LABEL[origin]}</span>;
}

/** True while the page still holds findings it came with. Without any, everything is yours and needs no mark. */
export const MixedFindings = createContext(true);

/** Marks a finding that was entered or changed on the page, so it never reads as one that was checked. */
export function Yours({ by }: { by: By }) {
  return useContext(MixedFindings) && by === 'own' ? <span className="flag own small">Yours</span> : null;
}

export function EditLink({ to, what }: { to: string; what: string }) {
  return (
    <a className="editlink" href={`#data/${to}`} aria-label={`Edit ${what}`}>
      Edit
    </a>
  );
}

/** A button that opens a short list of actions or choices. */
export function Menu({
  label,
  children,
  className = '',
  keepOpen = false,
}: {
  label: ReactNode;
  children: ReactNode;
  className?: string;
  /** For lists where more than one thing can be ticked. */
  keepOpen?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: Event) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    document.addEventListener('focusin', away);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('focusin', away);
    };
  }, [open]);
  return (
    <div
      className={`menu ${className}`}
      ref={box}
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        setOpen(false);
        box.current?.querySelector('button')?.focus();
      }}
    >
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}>
        {label}
      </button>
      {open && (
        <div className="pop" onClick={() => !keepOpen && setOpen(false)}>
          {children}
        </div>
      )}
    </div>
  );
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
  id: string;
  name: string;
  value: number;
  label: string;
  strong?: boolean;
  by?: By;
  /** Drawn as a dashed end, such as the price without the offer. */
  extra?: number;
  tip?: string;
  small?: string;
}

export function Bars({ items, max }: { items: BarItem[]; max: number }) {
  return (
    <div className="bars">
      {items.map((item) => (
        <div key={item.id} className={`pb${item.strong ? ' a' : ''}`} data-tip={item.tip}>
          <span>
            <span dir="auto">{item.name}</span> {item.by && <Yours by={item.by} />}
            {item.small && <small>{item.small}</small>}
          </span>
          <p>
            {item.extra !== undefined && (
              <s
                style={{
                  left: `${(item.value / max) * 100}%`,
                  width: `${((item.extra - item.value) / max) * 100}%`,
                }}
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

/** Brings a part of the page into view, moves the focus there and marks it for a moment. */
export function showPart(id: string) {
  const part = document.getElementById(id);
  if (!part) return;
  if (part instanceof HTMLDetailsElement) part.open = true;
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  part.scrollIntoView?.({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  part.focus({ preventScroll: true });
  part.classList.remove('lit');
  void part.offsetWidth;
  part.classList.add('lit');
}

/** One headline figure. Pressing it shows what is behind it. */
export function Tile({
  label,
  value,
  detail,
  bad,
  onOpen,
  children,
}: {
  label: string;
  value: string;
  detail: string;
  bad?: boolean;
  onOpen: () => void;
  children?: ReactNode;
}) {
  return (
    <button type="button" data-kpi={label} onClick={onOpen}>
      <small dir="auto">{label}</small>
      <b className={bad ? 'dn' : undefined}>{value}</b>
      <small dir="auto">{detail}</small>
      {children}
    </button>
  );
}

export function Box({
  id,
  title,
  sub,
  side,
  edit,
  children,
  className = '',
}: {
  id?: string;
  title: string;
  sub?: ReactNode;
  side?: ReactNode;
  edit?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const heading = (
    <>
      <div className="title">
        <h2>{title}</h2>
        {edit}
      </div>
      {sub && <p className="sub">{sub}</p>}
    </>
  );
  return (
    <section className={`box ${className}`} id={id} tabIndex={id ? -1 : undefined}>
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
