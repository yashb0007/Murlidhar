import { CheckCircle2 } from 'lucide-react';

export function Toast({ message }: { message: string | null }) {
  return (
    <div role="status" className="pointer-events-none fixed inset-x-md top-md z-[60] flex justify-center sm:justify-end">
      {message && (
        <div key={message} className="rise-in flex items-center gap-sm rounded-md bg-ink px-md py-3 font-label text-label text-surface shadow-md">
          <CheckCircle2 className="h-5 w-5 shrink-0" />
          {message}
        </div>
      )}
    </div>
  );
}
