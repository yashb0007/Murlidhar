'use client';

import { useCallback, useEffect, useLayoutEffect, useRef } from 'react';
import { prefersReducedMotion, spring } from './motion';

interface GlideTabsProps<T extends string> {
  label: string;
  tabs: { value: T; label: string; count?: number }[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'pill' | 'underline';
}

interface Edges {
  left: number;
  right: number;
}

const DURATION_MS = 340;
const SAMPLES = 20;

/**
 * Single-choice filter. The active style is a second copy of the row, clipped to the
 * selected tab, so only clip-path animates. The leading edge has a stiffer spring than
 * the trailing one, which stretches the pill as it moves.
 */
export function GlideTabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
  variant = 'pill',
}: GlideTabsProps<T>) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const layerRef = useRef<HTMLDivElement>(null);
  const edgesRef = useRef<Edges | null>(null);
  const activeIndex = tabs.findIndex((tab) => tab.value === value);

  const place = useCallback(
    (animate: boolean) => {
      const row = rowRef.current;
      const layer = layerRef.current;
      const button = row?.children[activeIndex] as HTMLElement | undefined;
      if (!row || !layer || !button) return;

      const clip = ({ left, right }: Edges) =>
        `inset(0 ${right}px 0 ${left}px round ${variant === 'pill' ? '9999px' : '0px'})`;
      const from = edgesRef.current;
      const to = {
        left: button.offsetLeft,
        right: row.offsetWidth - button.offsetLeft - button.offsetWidth,
      };
      edgesRef.current = to;
      layer.style.clipPath = clip(to);
      if (!animate || !from || prefersReducedMotion()) return;

      const movingRight = to.left > from.left;
      layer.animate(
        Array.from({ length: SAMPLES + 1 }, (_, step) => {
          if (step === SAMPLES) return { clipPath: clip(to) };
          const seconds = (step / SAMPLES) * (DURATION_MS / 1000);
          const lead = spring(seconds, 28);
          const trail = spring(seconds, 17);
          return {
            clipPath: clip({
              left: from.left + (to.left - from.left) * (movingRight ? trail : lead),
              right: from.right + (to.right - from.right) * (movingRight ? lead : trail),
            }),
          };
        }),
        { duration: DURATION_MS }
      );
    },
    [activeIndex, variant]
  );

  useLayoutEffect(() => {
    const isMove = edgesRef.current !== null;
    place(isMove);
    const scroller = scrollerRef.current;
    const button = rowRef.current?.children[activeIndex] as HTMLElement | undefined;
    if (!isMove || !scroller || !button) return;
    scroller.scrollTo({
      left: button.offsetLeft - (scroller.clientWidth - button.offsetWidth) / 2,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  }, [place, activeIndex]);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    // Counts and web fonts change tab widths after the first paint.
    const observer = new ResizeObserver(() => place(false));
    observer.observe(row);
    return () => observer.disconnect();
  }, [place]);

  const isPill = variant === 'pill';
  const rowStyle = `flex ${isPill ? 'gap-xs' : 'gap-lg'}`;
  const tabStyle = `inline-flex shrink-0 items-center gap-xs whitespace-nowrap font-label text-label ${
    isPill ? 'h-11 rounded-full px-md' : 'h-tap'
  }`;
  const content = (tab: (typeof tabs)[number]) => (
    <>
      {tab.label}
      {tab.count !== undefined && <span className="font-normal tabular-nums">{tab.count}</span>}
    </>
  );

  return (
    <div
      ref={scrollerRef}
      role="group"
      aria-label={label}
      className={`no-scrollbar min-w-0 overflow-x-auto ${isPill ? '-m-1 p-1' : ''}`}
    >
      <div ref={rowRef} className={`relative w-max ${rowStyle}`}>
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            aria-pressed={tab.value === value}
            onClick={() => onChange(tab.value)}
            className={`${tabStyle} text-ink-2 hover:text-ink ${
              isPill
                ? 'border border-hairline bg-surface focus-visible:outline-offset-[-3px]'
                : 'focus-visible:outline-offset-[-2px]'
            }`}
          >
            {content(tab)}
          </button>
        ))}
        <div
          ref={layerRef}
          aria-hidden="true"
          style={{ clipPath: 'inset(0 100% 0 0)' }}
          className={`pointer-events-none absolute inset-0 ${rowStyle} ${
            isPill ? 'bg-brand text-surface' : 'border-b-2 border-brand bg-surface text-brand-strong'
          }`}
        >
          {tabs.map((tab) => (
            <span key={tab.value} className={`${tabStyle} ${isPill ? 'border border-transparent' : ''}`}>
              {content(tab)}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
