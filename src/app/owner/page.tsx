'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { GlideTabs } from '@/frontend/components/ui/GlideTabs';
import { OwnerHeader } from '@/frontend/features/owner/OwnerHeader';

type DateRangeKey = 'today' | 'yesterday' | 'week';

interface DashboardData {
  label: string;
  orders: number;
  repeatRate: number;
  stamps: number;
  rewards: number;
  dishes: { name: string; count: number }[];
  hourly: { hour: string; orders: number }[];
}

const RANGES: { value: DateRangeKey; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'week', label: 'Last 7 days' },
];

export default function OwnerDashboardPage() {
  const [range, setRange] = useState<DateRangeKey>('today');
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    void fetch(`/api/owner/dashboard?range=${range}`, {
      cache: 'no-store',
      signal: controller.signal,
    })
      .then(async (response) => {
        const result = await response.json() as DashboardData & { error?: string };
        if (!response.ok) throw new Error(result.error || `Request failed (${response.status}).`);
        return result;
      })
      .then(setData)
      .catch((reason: unknown) => {
        if (!controller.signal.aborted) {
          setError(reason instanceof Error ? reason.message : 'Unable to load owner analytics.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [range]);

  const maxDish = Math.max(1, ...(data?.dishes.map((dish) => dish.count) ?? []));
  const maxHour = Math.max(1, ...(data?.hourly.map((hour) => hour.orders) ?? []));

  const metrics = [
    { label: 'Paid orders', value: data?.orders },
    { label: 'Repeat customers', value: data && `${data.repeatRate}%` },
    { label: 'Stamps given', value: data?.stamps },
    { label: 'Rewards used', value: data?.rewards },
  ];
  const emptyText = loading ? 'Loading sales…' : 'No paid orders in this period.';

  return (
    <div className="flex min-h-screen flex-col bg-surface-2">
      <OwnerHeader title="Dashboard" detail={data?.label} />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-lg px-md py-lg sm:px-tablet-gutter">
        <GlideTabs label="Period" tabs={RANGES} value={range} onChange={setRange} />

        {error && (
          <div className="rounded-md bg-danger-tint p-md font-body text-body-sm text-danger" role="alert">
            {error}{' '}
            {error.includes('authentication') && (
              <Link href="/counter/login" className="underline">Sign in</Link>
            )}
          </div>
        )}

        {/* Keep the previous period on screen, dimmed, while the next one loads. */}
        <div
          aria-busy={loading}
          className={`flex flex-col gap-lg transition-opacity duration-200 ${loading && data ? 'opacity-50' : ''}`}
        >
          <dl className="card grid grid-cols-2 lg:grid-cols-4">
            {metrics.map((metric, index) => (
              <div
                key={metric.label}
                className={`flex flex-col-reverse border-hairline p-md sm:p-lg ${index % 2 ? 'border-l' : ''} ${
                  index > 1 ? 'border-t lg:border-t-0' : ''
                } ${index === 2 ? 'lg:border-l' : ''}`}
              >
                <dt className="mt-xs font-body text-body-sm text-muted">{metric.label}</dt>
                <dd className="font-display text-display tabular-nums text-ink">
                  {metric.value ?? (loading ? <span className="skeleton block h-[42px] w-16" /> : '—')}
                </dd>
              </div>
            ))}
          </dl>

          <div className="grid items-start gap-lg lg:grid-cols-12">
            <section className="card p-md sm:p-lg lg:col-span-7">
              <h2 className="font-h2 text-h3 text-ink">Top dishes</h2>
              {data?.dishes.length ? (
                <ol className="mt-md flex flex-col gap-3">
                  {data.dishes.map((dish) => (
                    <li key={dish.name} className="grid grid-cols-[1fr_auto] gap-x-md gap-y-xs">
                      <span className="font-body text-body-sm text-ink">{dish.name}</span>
                      <span className="font-price text-price tabular-nums text-ink">{dish.count}</span>
                      <span className="col-span-2 h-2">
                        <span
                          className={`block h-full rounded-r-[4px] ${dish.count === maxDish ? 'bg-brand' : 'bg-control'}`}
                          style={{ width: `${(dish.count / maxDish) * 100}%` }}
                        />
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-sm font-body text-body-sm text-muted">{emptyText}</p>
              )}
            </section>

            <section className="card p-md sm:p-lg lg:col-span-5">
              <h2 className="font-h2 text-h3 text-ink">Paid orders by hour</h2>
              {data?.hourly.length ? (
                <ol className="mt-md flex flex-col gap-sm">
                  {data.hourly.map((hour) => (
                    <li key={hour.hour} className="grid grid-cols-[56px_1fr_32px] items-center gap-sm">
                      <span className="font-body text-caption tabular-nums text-muted">{hour.hour}</span>
                      <span className="h-3">
                        <span
                          className={`block h-full min-w-0.5 rounded-r-[4px] ${hour.orders === maxHour ? 'bg-brand' : 'bg-control'}`}
                          style={{ width: `${(hour.orders / maxHour) * 100}%` }}
                        />
                      </span>
                      <span className="text-right font-price text-body-sm tabular-nums text-ink">{hour.orders}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-sm font-body text-body-sm text-muted">{emptyText}</p>
              )}
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
