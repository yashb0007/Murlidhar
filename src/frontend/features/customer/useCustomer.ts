'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiRequest } from '@/frontend/state/api';

export interface Customer {
  name: string;
  orders: number;
  stamps: number;
}

/** The signed-in customer: undefined while loading, null when signed out. */
export function useCustomer(enabled = true) {
  const [customer, setCustomer] = useState<Customer | null | undefined>(undefined);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      setCustomer((await apiRequest<{ customer: Customer | null }>('/api/account')).customer);
      setError('');
    } catch (reason) {
      setCustomer((current) => current ?? null);
      setError(reason instanceof Error ? reason.message : 'Your account could not load.');
    }
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refresh();
    // Counts change at the counter, so check again when the customer comes back to the page.
    const onFocus = () => void refresh();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [enabled, refresh]);

  return { customer, setCustomer, error, refresh };
}
