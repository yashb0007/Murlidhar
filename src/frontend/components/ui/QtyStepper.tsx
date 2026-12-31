'use client';

import { useEffect, useRef } from 'react';
import { Minus, Plus } from 'lucide-react';

interface QtyStepperProps {
  name: string;
  qty: number;
  onAdd: () => void;
  onRemove: () => void;
}

/** "Add" and the −/qty/+ control share one box, so the row never shifts. */
export function QtyStepper({ name, qty, onAdd, onRemove }: QtyStepperProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const keepFocus = useRef(false);
  const hasQty = qty > 0;

  useEffect(() => {
    // The pressed button is replaced when crossing zero; keep keyboard focus in place.
    if (!keepFocus.current) return;
    keepFocus.current = false;
    rootRef.current?.querySelector<HTMLElement>('[data-add]')?.focus();
  }, [hasQty]);

  const step = 'inline-flex w-10 items-center justify-center hover:bg-surface-2 focus-visible:outline-offset-[-3px]';

  return (
    <div ref={rootRef} className="h-tap w-28 shrink-0">
      {hasQty ? (
        <div className="flex h-full overflow-hidden rounded-md border border-brand bg-surface text-brand-strong">
          <button
            type="button"
            aria-label={`Remove one ${name}`}
            onClick={() => {
              keepFocus.current = qty === 1;
              onRemove();
            }}
            className={step}
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="flex flex-1 items-center justify-center overflow-hidden font-price text-price tabular-nums">
            <span key={qty} className="tick">{qty}</span>
          </span>
          <button data-add type="button" aria-label={`Add one ${name}`} onClick={onAdd} className={step}>
            <Plus className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <button
          data-add
          type="button"
          aria-label={`Add ${name}`}
          onClick={() => {
            keepFocus.current = true;
            onAdd();
          }}
          className="btn btn-secondary w-full text-brand-strong"
        >
          Add
        </button>
      )}
    </div>
  );
}
