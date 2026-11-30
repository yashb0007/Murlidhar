'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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

const RANGES: { key: DateRangeKey; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'week', label: 'Last 7 days' },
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

  return (
    <div className="min-h-screen bg-surface-2 flex flex-col">
      <OwnerHeader title={data?.label ?? 'Owner dashboard'} />

      <main className="flex-1 max-w-7xl w-full mx-auto p-tablet-gutter flex flex-col gap-lg">
        <div className="flex flex-wrap items-center gap-xs">
          {RANGES.map(({ key, label }) => (
            <button
              key={key}
              type="button"
              onClick={() => setRange(key)}
              className={`min-h-tap px-md rounded-full font-label text-label ${
                range === key
                  ? 'bg-action text-surface'
                  : 'bg-surface border border-hairline text-ink-2 hover:bg-surface-2'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && (
          <div className="rounded-md border border-danger/30 bg-danger-tint p-md text-danger" role="alert">
            {error}{' '}
            {error.includes('authentication') && (
              <Link href="/counter/login" className="underline">Sign in</Link>
            )}
          </div>
        )}

        <section className="grid grid-cols-2 lg:grid-cols-4 gap-md">
          {[
            { label: 'Paid orders', value: data?.orders ?? 0, color: 'text-ink' },
            { label: 'Repeat customers', value: `${data?.repeatRate ?? 0}%`, color: 'text-ink' },
            { label: 'Stamps given', value: data?.stamps ?? 0, color: 'text-brand' },
            { label: 'Rewards used', value: data?.rewards ?? 0, color: 'text-ink' },
          ].map((metric) => (
            <div key={metric.label} className="bg-surface border border-hairline rounded-lg p-md">
              <p className="font-label text-label text-muted">{metric.label}</p>
              <p className={`font-display text-[36px] font-bold tabular-nums mt-xs ${metric.color}`}>
                {loading ? '—' : metric.value}
              </p>
            </div>
          ))}
        </section>

        <section className="grid grid-cols-1 lg:grid-cols-12 gap-lg">
          <div className="lg:col-span-8 bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md">
            <h2 className="font-h2 text-h2 text-ink">Top dishes</h2>
            {data?.dishes.length ? (
              <div className="flex flex-col gap-sm">
                {data.dishes.map((dish) => (
                  <div key={dish.name} className="flex items-center gap-md">
                    <span className="w-32 font-body text-body-sm text-ink shrink-0">{dish.name}</span>
                    <div className="flex-1 h-7 bg-surface-2 rounded-sm overflow-hidden border border-hairline">
                      <div className="h-full bg-brand rounded-sm" style={{ width: `${Math.round((dish.count / maxDish) * 100)}%` }} />
                    </div>
                    <span className="w-10 text-right font-price text-price text-ink tabular-nums">{dish.count}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-body-sm text-muted">
                {loading ? 'Loading sales data…' : 'No paid orders in this period.'}
              </p>
            )}
          </div>

          <div className="lg:col-span-4 bg-surface border border-hairline rounded-lg p-lg flex flex-col justify-between gap-md">
            <div>
              <h2 className="font-h2 text-h2 text-ink">WhatsApp win-back</h2>
              <p className="font-body text-body-sm text-muted mt-sm">
                Campaign counts are not available yet. Messages are only sent to opted-in customers.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-surface border border-hairline rounded-lg p-lg flex flex-col gap-md">
          <h2 className="font-h2 text-h2 text-ink">Paid orders by hour</h2>
          {data?.hourly.length ? (
            <div className="grid grid-cols-4 sm:grid-cols-8 gap-sm items-end min-h-40 pt-md">
              {data.hourly.map((hour) => (
                <div key={hour.hour} className="flex flex-col items-center gap-xs h-full justify-end">
                  <span className="font-label text-[12px] text-ink tabular-nums">{hour.orders}</span>
                  <div
                    className="w-full max-w-[44px] bg-action rounded-t-sm min-h-1"
                    style={{ height: `${Math.max(3, Math.round((hour.orders / maxHour) * 100))}%` }}
                  />
                  <span className="font-label text-[12px] text-muted">{hour.hour}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="font-body text-body-sm text-muted">
              {loading ? 'Loading sales data…' : 'No paid orders in this period.'}
            </p>
          )}
        </section>
      </main>
    </div>
  );
}
