import type { ComponentProps, ReactNode } from 'react';
import { Check, LoaderCircle } from 'lucide-react';

interface StateButtonProps extends ComponentProps<'button'> {
  state: 'idle' | 'busy' | 'done';
  busyLabel: string;
  doneLabel?: string;
}

/** Button whose label crossfades to progress, then done, without changing size. */
export function StateButton({
  state,
  busyLabel,
  doneLabel = 'Done',
  disabled,
  className = '',
  children,
  ...props
}: StateButtonProps) {
  const face = (name: StateButtonProps['state'], content: ReactNode) => (
    <span
      aria-hidden={state !== name}
      className={`col-start-1 row-start-1 inline-flex items-center justify-center gap-sm transition-[opacity,transform] duration-150 ${
        state === name ? '' : 'translate-y-1 opacity-0'
      }`}
    >
      {content}
    </span>
  );

  return (
    <button {...props} data-state={state} disabled={disabled || state !== 'idle'} className={`btn ${className}`}>
      <span className="grid">
        {face('idle', children)}
        {face('busy', <><LoaderCircle className="h-5 w-5 animate-spin" />{busyLabel}</>)}
        {face('done', <><Check className="h-5 w-5" />{doneLabel}</>)}
      </span>
    </button>
  );
}
