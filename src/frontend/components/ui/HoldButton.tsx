'use client';

import { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';

const HOLD_MS = 650;

interface HoldButtonProps {
  /** Lowercase verb, such as "reject". */
  action: string;
  confirmMessage: string;
  onConfirm: () => void;
  disabled?: boolean;
}

/** Press and hold for an action that cannot be undone. Holding Enter or Space works too. */
export function HoldButton({ action, confirmMessage, onConfirm, disabled }: HoldButtonProps) {
  const [holding, setHolding] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const pressed = useRef(false);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const start = () => {
    if (disabled || holding) return;
    pressed.current = true;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      setHolding(false);
      onConfirm();
    }, HOLD_MS);
  };
  const stop = () => {
    window.clearTimeout(timer.current);
    setHolding(false);
  };
  const isPressKey = (key: string) => key === 'Enter' || key === ' ';

  const label = (
    <>
      <X className="h-4 w-4" />
      Hold to {action}
    </>
  );

  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={(event) => event.button === 0 && start()}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onBlur={stop}
      onContextMenu={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        if (!isPressKey(event.key)) return;
        event.preventDefault();
        if (!event.repeat) start();
      }}
      onKeyUp={(event) => {
        if (!isPressKey(event.key)) return;
        event.preventDefault();
        pressed.current = false;
        stop();
      }}
      onClick={() => {
        // Screen readers and switch devices send a click with no press to hold.
        if (!pressed.current && window.confirm(confirmMessage)) onConfirm();
        pressed.current = false;
      }}
      className="btn btn-secondary relative w-full select-none overflow-hidden text-danger"
    >
      {label}
      <span
        aria-hidden="true"
        style={{
          clipPath: holding ? 'inset(0)' : 'inset(0 100% 0 0)',
          transition: `clip-path ${holding ? `${HOLD_MS}ms linear` : '150ms ease-out'}`,
        }}
        className="absolute inset-0 flex items-center justify-center gap-sm bg-danger text-surface"
      >
        {label}
      </span>
    </button>
  );
}
