'use client';

import { useState } from 'react';

interface SwitchProps {
  checked: boolean;
  label: string;
  onToggle: () => void;
}

export function Switch({ checked, label, onToggle }: SwitchProps) {
  const [touched, setTouched] = useState(false);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => {
        setTouched(true);
        onToggle();
      }}
      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full p-1 transition-colors duration-200 before:absolute before:-inset-2.5 before:content-[''] ${
        checked ? 'bg-success' : 'bg-control'
      }`}
    >
      <span
        className={`h-5 w-5 transition-transform duration-200 ease-out ${checked ? 'translate-x-5' : ''}`}
      >
        <span
          key={String(checked)}
          className={`block h-full w-full rounded-full bg-surface ${touched ? 'squash' : ''}`}
        />
      </span>
    </button>
  );
}
