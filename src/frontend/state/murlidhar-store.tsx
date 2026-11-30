'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AuditEvent,
  MealWindow,
  MenuItem,
  OrderItem,
  OrderToken,
  PaymentMode,
  StaffUser,
  StampVisit,
} from '@/shared/types';

interface ApiMenuResponse {
  items: MenuItem[];
}

interface ApiTokenResponse {
  id: string;
  tokenCode: string;
  items: OrderItem[];
  totalInr: number;
  rewardAppliedInr?: number;
  status: OrderToken['status'];
  paymentMode?: PaymentMode;
  rejectReason?: string;
  expiresAt: string;
  approvedAt?: string;
  createdAt: string;
  customerStamps?: number;
  customerVisits?: StampVisit[];
  phoneLast4?: string | null;
}

interface MurlidharState {
  menuItems: MenuItem[];
  cart: Record<string, number>;
  tokens: OrderToken[];
  staffUsers: StaffUser[];
  activeStaff: StaffUser | null;
  auditEvents: AuditEvent[];
  customerStamps: number;
  customerVisits: StampVisit[];
  error: string | null;
  clearError: () => void;
  addToCart: (menuItemId: string) => void;
  removeFromCart: (menuItemId: string) => void;
  setCartQty: (menuItemId: string, qty: number) => void;
  clearCart: () => void;
  createToken: (params: {
    phone: string;
    name?: string;
    optInWhatsapp: boolean;
    turnstileToken: string;
  }) => Promise<OrderToken | null>;
  loadToken: (id: string) => Promise<OrderToken | null>;
  loginWithPin: (pin: string, role?: StaffUser['role']) => Promise<{ ok: boolean; error?: string; staff?: StaffUser }>;
  loginWithPassword: (username: string, password: string) => Promise<{ ok: boolean; error?: string; staff?: StaffUser }>;
  logoutStaff: () => Promise<boolean>;
  refreshQueue: () => Promise<void>;
  approveToken: (tokenId: string, mode: PaymentMode, applyReward?: boolean) => Promise<void>;
  rejectToken: (tokenId: string, reason?: string) => Promise<void>;
  adjustTokenItems: (tokenId: string, items: OrderItem[]) => Promise<void>;
  reviveAndApproveToken: (tokenId: string, mode: PaymentMode) => Promise<void>;
  createWalkInOrder: (items: OrderItem[], mode: PaymentMode, phone?: string) => Promise<OrderToken | null>;
  voidAuditEvent: (auditId: string, reason: string) => Promise<void>;
  updateMenuItemPrice: (itemId: string, newPriceInr: number) => Promise<void>;
  updateMenuItemMealWindow: (itemId: string, mealWindow: MealWindow) => Promise<void>;
  toggleMenuItemAvailability: (itemId: string) => Promise<void>;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => Promise<void>;
  resetStaffPin: (staffId: string, newPin: string) => Promise<void>;
  toggleStaffActive: (staffId: string) => Promise<void>;
}

const CART_STORAGE_KEY = 'murlidhar_cart_v1';
const MurlidharContext = createContext<MurlidharState | null>(null);

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    ...init,
    cache: 'no-store',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...init?.headers,
    },
  });
  const payload = await response.json().catch(() => null) as { error?: string } | null;
  if (!response.ok) {
    throw new Error(payload?.error || `Request failed (${response.status}).`);
  }
  if (payload === null) throw new Error('The server returned an invalid response.');
  return payload as T;
}

function toOrderToken(token: ApiTokenResponse): OrderToken {
  return {
    id: token.id,
    tokenCode: token.tokenCode,
    items: token.items,
    totalInr: token.totalInr,
    phoneLast4: token.phoneLast4,
    rewardAppliedInr: token.rewardAppliedInr,
    status: token.status,
    paymentMode: token.paymentMode,
    rejectReason: token.rejectReason,
    expiresAt: token.expiresAt,
    approvedAt: token.approvedAt,
    createdAt: token.createdAt,
    customerPhone: '',
    optInWhatsapp: false,
  };
}

function staffFromApi(value: {
  id: string;
  name: string;
  role: 'CASHIER' | 'OWNER';
  status?: 'Active' | 'Inactive';
}): StaffUser {
  return {
    id: value.id,
    name: value.name,
    role: value.role,
    status: value.status ?? 'Active',
  };
}

export function MurlidharProvider({ children }: { children: React.ReactNode }) {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<Record<string, number>>({});
  const [tokens, setTokens] = useState<OrderToken[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [activeStaff, setActiveStaff] = useState<StaffUser | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [customerStamps, setCustomerStamps] = useState(0);
  const [customerVisits, setCustomerVisits] = useState<StampVisit[]>([]);
  const [error, setError] = useState<string | null>(null);

  const reportError = useCallback((reason: unknown) => {
    setError(reason instanceof Error ? reason.message : 'The request could not be completed.');
  }, []);

  const refreshMenu = useCallback(async () => {
    const path = activeStaff?.role === 'OWNER' ? '/api/owner/menu' : '/api/menu?shop=murlidhar';
    const result = await apiRequest<ApiMenuResponse>(path);
    setMenuItems(result.items);
  }, [activeStaff]);

  const refreshQueue = useCallback(async () => {
    if (!activeStaff) {
      setTokens([]);
      return;
    }
    const result = await apiRequest<{ orders: (ApiTokenResponse & { phoneLast4?: string | null })[] }>(
      '/api/counter/queue'
    );
    setTokens(result.orders.map(toOrderToken));
  }, [activeStaff]);

  const refreshOwnerData = useCallback(async () => {
    if (activeStaff?.role !== 'OWNER') return;
    const [staffResult, closeout] = await Promise.all([
      apiRequest<{ staff: StaffUser[] }>('/api/owner/staff'),
      apiRequest<{ auditEvents: AuditEvent[] }>('/api/owner/closeout'),
    ]);
    setStaffUsers(staffResult.staff);
    setAuditEvents(closeout.auditEvents);
  }, [activeStaff]);

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) setCart(JSON.parse(savedCart) as Record<string, number>);
    } catch (reason) {
      reportError(reason);
    }
    void refreshMenu().catch(reportError);
    void apiRequest<{ staff: Parameters<typeof staffFromApi>[0] }>('/api/staff/session')
      .then(({ staff }) => setActiveStaff(staffFromApi(staff)))
      .catch((reason: unknown) => {
        if (!(reason instanceof Error) || reason.message !== 'Staff authentication is required.') {
          if (!(reason instanceof Error) || reason.message !== 'Staff session is invalid or expired.') {
            reportError(reason);
          }
        }
      });
  }, [refreshMenu, reportError]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (reason) {
      reportError(reason);
    }
  }, [cart, reportError]);

  useEffect(() => {
    if (!activeStaff) return;
    void refreshQueue().catch(reportError);
    if (activeStaff.role === 'OWNER') void refreshOwnerData().catch(reportError);
    const timer = window.setInterval(() => {
      void refreshQueue().catch(reportError);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [activeStaff, refreshQueue, refreshOwnerData, reportError]);

  const run = async (action: () => Promise<void>) => {
    try {
      await action();
    } catch (reason) {
      reportError(reason);
    }
  };

  const loadToken = useCallback(async (id: string) => {
    try {
      const result = await apiRequest<ApiTokenResponse>(`/api/tokens/${encodeURIComponent(id)}`);
      setCustomerStamps(result.customerStamps ?? 0);
      setCustomerVisits(result.customerVisits ?? []);
      return toOrderToken(result);
    } catch (reason) {
      reportError(reason);
      return null;
    }
  }, [reportError]);

  const createToken: MurlidharState['createToken'] = async ({
    phone,
    name,
    optInWhatsapp,
    turnstileToken,
  }) => {
    try {
      const result = await apiRequest<{ orderId: string }>('/api/tokens', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          name,
          optInWa: optInWhatsapp,
          items: Object.entries(cart)
            .filter(([, qty]) => qty > 0)
            .map(([menuItemId, qty]) => ({ menuItemId, qty })),
          turnstileToken,
        }),
      });
      setCart({});
      return await loadToken(result.orderId);
    } catch (reason) {
      reportError(reason);
      return null;
    }
  };

  const loginWithPin: MurlidharState['loginWithPin'] = async (pin, role = 'CASHIER') => {
    try {
      const result = await apiRequest<{ staff: Parameters<typeof staffFromApi>[0] }>('/api/staff/login', {
        method: 'POST',
        body: JSON.stringify({ pin, role }),
      });
      const staff = staffFromApi(result.staff);
      setActiveStaff(staff);
      setError(null);
      return { ok: true, staff };
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Login failed.';
      setError(message);
      return { ok: false, error: message };
    }
  };

  const loginWithPassword: MurlidharState['loginWithPassword'] = async (username, password) => {
    try {
      const result = await apiRequest<{ staff: Parameters<typeof staffFromApi>[0] }>('/api/owner/login', {
        method: 'POST',
        body: JSON.stringify({ username, password }),
      });
      const staff = staffFromApi(result.staff);
      setActiveStaff(staff);
      setError(null);
      return { ok: true, staff };
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Owner sign-in failed.';
      setError(message);
      return { ok: false, error: message };
    }
  };

  const logoutStaff = async () => {
    try {
      await apiRequest('/api/staff/session', { method: 'DELETE' });
      setActiveStaff(null);
      setTokens([]);
      setStaffUsers([]);
      return true;
    } catch (reason) {
      reportError(reason);
      return false;
    }
  };

  const refreshAfterAction = async () => {
    await refreshQueue();
    if (activeStaff?.role === 'OWNER') await refreshOwnerData();
  };

  const approveToken = (tokenId: string, mode: PaymentMode, applyReward = false) => run(async () => {
    await apiRequest(`/api/counter/tokens/${encodeURIComponent(tokenId)}/approve`, {
      method: 'POST',
      body: JSON.stringify({ paymentMode: mode, applyReward }),
    });
    await refreshAfterAction();
  });

  const rejectToken = (tokenId: string, reason = 'UNPAID') => run(async () => {
    await apiRequest(`/api/counter/tokens/${encodeURIComponent(tokenId)}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason: reason === 'CANCELLED' ? 'CANCELLED' : 'UNPAID' }),
    });
    await refreshAfterAction();
  });

  const adjustTokenItems = (tokenId: string, items: OrderItem[]) => run(async () => {
    await apiRequest(`/api/counter/tokens/${encodeURIComponent(tokenId)}/adjust`, {
      method: 'PATCH',
      body: JSON.stringify(items.map(({ menuItemId, qty }) => ({ menuItemId, qty }))),
    });
    await refreshQueue();
  });

  const reviveAndApproveToken = (tokenId: string, mode: PaymentMode) => run(async () => {
    await apiRequest(`/api/counter/tokens/${encodeURIComponent(tokenId)}/revive`, {
      method: 'POST',
      body: JSON.stringify({ paymentMode: mode }),
    });
    await refreshAfterAction();
  });

  const createWalkInOrder = async (items: OrderItem[], mode: PaymentMode, phone?: string) => {
    try {
      const result = await apiRequest<{
        orderId: string;
        tokenCode: string;
        totalInr: number;
        paymentMode: PaymentMode;
      }>('/api/counter/walk-in', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          items: items.map(({ menuItemId, qty }) => ({ menuItemId, qty })),
          paymentMode: mode,
        }),
      });
      await refreshAfterAction();
      return {
        id: result.orderId,
        tokenCode: result.tokenCode,
        customerPhone: '',
        optInWhatsapp: false,
        items,
        totalInr: result.totalInr,
        status: 'APPROVED_PAID',
        paymentMode: result.paymentMode,
        createdAt: new Date().toISOString(),
        expiresAt: new Date().toISOString(),
      } satisfies OrderToken;
    } catch (reason) {
      reportError(reason);
      return null;
    }
  };

  const updateMenuItem = (itemId: string, values: { priceInr?: number; mealWindow?: MealWindow; isAvailable?: boolean }) =>
    run(async () => {
      await apiRequest(`/api/owner/menu/${encodeURIComponent(itemId)}`, {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      await refreshMenu();
    });

  const updateMenuItemPrice = (itemId: string, priceInr: number) => updateMenuItem(itemId, { priceInr });
  const updateMenuItemMealWindow = (itemId: string, mealWindow: MealWindow) => updateMenuItem(itemId, { mealWindow });
  const toggleMenuItemAvailability = (itemId: string) => {
    const item = menuItems.find((candidate) => candidate.id === itemId);
    if (!item) return Promise.resolve();
    return updateMenuItem(itemId, { isAvailable: !item.isAvailable });
  };

  const addMenuItem = (item: Omit<MenuItem, 'id'>) => run(async () => {
    await apiRequest('/api/owner/menu', {
      method: 'POST',
      body: JSON.stringify(item),
    });
    await refreshMenu();
  });

  const staffAction = (staffId: string, action: string, pin?: string) =>
    run(async () => {
      await apiRequest(`/api/owner/staff/${encodeURIComponent(staffId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, pin }),
      });
      await refreshOwnerData();
    });

  const voidAuditEvent = (auditId: string, reason: string) =>
    run(async () => {
      await apiRequest('/api/owner/closeout', {
        method: 'PATCH',
        body: JSON.stringify({ auditId, reason }),
      });
      await refreshOwnerData();
    });

  const value: MurlidharState = {
    menuItems,
    cart,
    tokens,
    staffUsers,
    activeStaff,
    auditEvents,
    customerStamps,
    customerVisits,
    error,
    clearError: () => setError(null),
    addToCart: (menuItemId) => setCart((previous) => ({
      ...previous,
      [menuItemId]: (previous[menuItemId] || 0) + 1,
    })),
    removeFromCart: (menuItemId) => setCart((previous) => {
      const next = { ...previous };
      if ((next[menuItemId] || 0) <= 1) delete next[menuItemId];
      else next[menuItemId] -= 1;
      return next;
    }),
    setCartQty: (menuItemId, qty) => setCart((previous) => {
      const next = { ...previous };
      if (qty <= 0) delete next[menuItemId];
      else next[menuItemId] = qty;
      return next;
    }),
    clearCart: () => setCart({}),
    createToken,
    loadToken,
    loginWithPin,
    loginWithPassword,
    logoutStaff,
    refreshQueue,
    approveToken,
    rejectToken,
    adjustTokenItems,
    reviveAndApproveToken,
    createWalkInOrder,
    voidAuditEvent,
    updateMenuItemPrice,
    updateMenuItemMealWindow,
    toggleMenuItemAvailability,
    addMenuItem,
    resetStaffPin: (staffId, pin) => staffAction(staffId, 'set_pin', pin),
    toggleStaffActive: (staffId) => staffAction(staffId, 'toggle_active'),
  };

  return <MurlidharContext.Provider value={value}>{children}</MurlidharContext.Provider>;
}

export function useMurlidhar() {
  const ctx = useContext(MurlidharContext);
  if (!ctx) throw new Error('useMurlidhar must be used inside MurlidharProvider');
  return ctx;
}
