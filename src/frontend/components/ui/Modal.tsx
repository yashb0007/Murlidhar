'use client';

import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';

const EXIT_MS = 150;
const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), summary, [tabindex="0"]';

const LAYOUT = {
  sheet: 'items-end justify-center',
  drawer: 'justify-end',
  dialog: 'items-center justify-center p-md',
};

interface ModalProps {
  open: boolean;
  onClose: () => void;
  labelledBy: string;
  variant?: keyof typeof LAYOUT;
  overlayClassName?: string;
  className: string;
  children: ReactNode;
}

/** Overlay with focus trap, Escape and backdrop close, scroll lock, and a short exit. */
export function Modal({
  open,
  onClose,
  labelledBy,
  variant = 'dialog',
  overlayClassName = '',
  className,
  children,
}: ModalProps) {
  const [present, setPresent] = useState(open);
  const panelRef = useRef<HTMLDivElement>(null);
  const returnFocusRef = useRef<Element | null>(null);
  const onCloseRef = useRef(onClose);
  // Keep the last open content on screen while the exit plays.
  const contentRef = useRef(children);
  if (open) contentRef.current = children;
  if (open && !present) {
    returnFocusRef.current = document.activeElement;
    setPresent(true);
  }

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (open) return;
    const timer = window.setTimeout(() => setPresent(false), EXIT_MS);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel) return;
    if (!panel.contains(document.activeElement)) panel.focus();

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;
      const items = [...panel.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (item) => item.getClientRects().length > 0
      );
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (!first || !last) return;
      if (event.shiftKey && (active === first || active === panel || !panel.contains(active))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (active === last || !panel.contains(active))) {
        event.preventDefault();
        first.focus();
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', handleKey);
      if (returnFocusRef.current instanceof HTMLElement) returnFocusRef.current.focus();
    };
  }, [open]);

  if (!present) return null;

  return (
    <div
      data-state={open ? 'open' : 'closed'}
      inert={!open}
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
      className={`overlay fixed inset-0 z-50 flex bg-ink/50 ${LAYOUT[variant]} ${overlayClassName}`}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`panel-${variant} bg-surface outline-none ${className}`}
      >
        {contentRef.current}
      </div>
    </div>
  );
}
