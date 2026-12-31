/** Same row geometry as the real menu, so nothing moves when dishes arrive. */
export function MenuSkeleton() {
  return (
    <div role="status" aria-label="Loading menu" className="flex flex-col gap-sm">
      <div className="skeleton h-6 w-40" />
      <div className="card px-md">
        {[0, 1, 2, 3].map((row) => (
          <div key={row} className="flex items-center justify-between gap-md border-t border-hairline py-md first:border-t-0">
            <div className="flex flex-1 flex-col gap-sm">
              <div className="skeleton h-5 w-3/4" />
              <div className="skeleton h-5 w-14" />
              <div className="skeleton h-4 w-full" />
            </div>
            <div className="flex flex-col gap-sm">
              <div className="skeleton h-20 w-28" />
              <div className="skeleton h-tap w-28" />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MenuMessage({ status, query }: { status: 'ready' | 'error'; query: string }) {
  return (
    <p className="card rise-in p-lg text-center font-body text-body text-muted">
      {status === 'error'
        ? 'The menu could not load. Check your connection and refresh the page.'
        : query
          ? `No dishes match “${query}”.`
          : 'No dishes here right now.'}
    </p>
  );
}
