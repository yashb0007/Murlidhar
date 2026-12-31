'use client';

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { ApiError, apiRequest } from '@/frontend/state/api';
import {
  MealWindow,
  MenuItem,
  OrderItem,
  OrderToken,
  PaymentMode,
  StaffUser,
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
  adjustedNote?: string | null;
  expiresAt: string;
  approvedAt?: string;
  createdAt: string;
  customerName?: string | null;
  phoneLast4?: string | null;
  contactPhoneLast4?: string | null;
}

interface ApprovalResult {
  stampDelta: number;
  paidInr: number;
  rewardAppliedInr: number;
}

interface RewardQuote {
  discountInr: number;
  toPayInr: number;
  stampBalance: number;
}

interface WalkInRewardQuote {
  stampBalance: number;
  rewardCapInr: number;
  customerName: string;
}

interface MurlidharState {
  menuItems: MenuItem[];
  menuStatus: 'loading' | 'ready' | 'error';
  cart: Record<string, number>;
  tokens: OrderToken[];
  staffUsers: StaffUser[];
  activeStaff: StaffUser | null;
  staffSessionChecked: boolean;
  error: string | null;
  clearError: () => void;
  addToCart: (menuItemId: string) => void;
  removeFromCart: (menuItemId: string) => void;
  setCartQty: (menuItemId: string, qty: number) => void;
  clearCart: () => void;
  /** Leave the phone out when the customer is signed in. */
  createToken: (params: { phone?: string }) => Promise<OrderToken | null>;
  loadToken: (id: string) => Promise<OrderToken | null>;
  loginWithPin: (pin: string, role?: StaffUser['role']) => Promise<{ ok: boolean; error?: string; staff?: StaffUser }>;
  loginWithPassword: (username: string, password: string) => Promise<{ ok: boolean; error?: string; staff?: StaffUser }>;
  logoutStaff: () => Promise<boolean>;
  refreshQueue: () => Promise<void>;
  quoteReward: (orderId: string) => Promise<RewardQuote | null>;
  quoteWalkInReward: (phone: string) => Promise<WalkInRewardQuote | null>;
  linkOrderCustomer: (orderId: string, phone: string) => Promise<boolean>;
  approveToken: (tokenId: string, mode: PaymentMode, applyReward?: boolean) => Promise<ApprovalResult | null>;
  rejectToken: (tokenId: string, reason?: string) => Promise<boolean>;
  adjustTokenItems: (tokenId: string, items: OrderItem[]) => Promise<boolean>;
  reviveAndApproveToken: (tokenId: string, mode: PaymentMode) => Promise<ApprovalResult | null>;
  createWalkInOrder: (items: OrderItem[], mode: PaymentMode, phone?: string, applyReward?: boolean) => Promise<OrderToken | null>;
  updateMenuItemPrice: (itemId: string, newPriceInr: number) => Promise<void>;
  updateMenuItemMealWindow: (itemId: string, mealWindow: MealWindow) => Promise<void>;
  toggleMenuItemAvailability: (itemId: string) => Promise<void>;
  addMenuItem: (item: Omit<MenuItem, 'id'>) => Promise<boolean>;
  resetStaffPin: (staffId: string, newPin: string) => Promise<void>;
  toggleStaffActive: (staffId: string) => Promise<void>;
}

const CART_STORAGE_KEY = 'murlidhar_cart_v1';
const MurlidharContext = createContext<MurlidharState | null>(null);

/** Same length and format as a UUID without dashes. randomUUID() needs HTTPS; this does not. */
function newRequestId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

function toOrderToken(token: ApiTokenResponse): OrderToken {
  return {
    id: token.id,
    tokenCode: token.tokenCode,
    items: token.items,
    totalInr: token.totalInr,
    customerName: token.customerName,
    phoneLast4: token.phoneLast4,
    contactPhoneLast4: token.contactPhoneLast4,
    rewardAppliedInr: token.rewardAppliedInr,
    status: token.status,
    paymentMode: token.paymentMode,
    rejectReason: token.rejectReason,
    adjustedNote: token.adjustedNote ?? undefined,
    expiresAt: token.expiresAt,
    approvedAt: token.approvedAt,
    createdAt: token.createdAt,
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
  const [menuStatus, setMenuStatus] = useState<MurlidharState['menuStatus']>('loading');
  const [cart, setCart] = useState<Record<string, number>>({});
  const [cartHydrated, setCartHydrated] = useState(false);
  const [tokens, setTokens] = useState<OrderToken[]>([]);
  const [staffUsers, setStaffUsers] = useState<StaffUser[]>([]);
  const [activeStaff, setActiveStaff] = useState<StaffUser | null>(null);
  const [staffSessionChecked, setStaffSessionChecked] = useState(false);
  // Kept until the server answers, so retrying after a lost connection cannot charge twice.
  const walkInRequestId = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reportError = useCallback((reason: unknown) => {
    if (reason instanceof ApiError && reason.status === 401) {
      setActiveStaff(null);
      setError('Your sign-in has expired. Sign in again.');
      return;
    }
    setError(reason instanceof Error ? reason.message : 'The request could not be completed.');
  }, []);

  const refreshMenu = useCallback(async () => {
    const path = activeStaff?.role === 'OWNER' ? '/api/owner/menu' : '/api/menu?shop=murlidhar';
    const result = await apiRequest<ApiMenuResponse>(path);
    setMenuItems(result.items);
    setMenuStatus('ready');
    const availableIds = new Set(result.items.filter((item) => item.isAvailable).map((item) => item.id));
    setCart((previous) => Object.fromEntries(
      Object.entries(previous).filter(([id, qty]) => qty > 0 && availableIds.has(id))
    ));
  }, [activeStaff?.role]);

  const refreshQueue = useCallback(async () => {
    if (!activeStaff) {
      setTokens([]);
      return;
    }
    const result = await apiRequest<{ orders: ApiTokenResponse[] }>(
      '/api/counter/queue'
    );
    setTokens(result.orders.map(toOrderToken));
  }, [activeStaff]);

  const refreshOwnerData = useCallback(async () => {
    if (activeStaff?.role !== 'OWNER') return;
    const result = await apiRequest<{ staff: StaffUser[] }>('/api/owner/staff');
    setStaffUsers(result.staff);
  }, [activeStaff]);

  useEffect(() => {
    try {
      const savedCart = localStorage.getItem(CART_STORAGE_KEY);
      if (savedCart) {
        const parsed: unknown = JSON.parse(savedCart);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          const validCart: Record<string, number> = {};
          for (const [id, qty] of Object.entries(parsed)) {
            if (typeof qty === 'number' && Number.isInteger(qty) && qty > 0) validCart[id] = qty;
          }
          setCart(validCart);
        }
      }
    } catch (reason) {
      reportError(reason);
    }
    setCartHydrated(true);
  }, [reportError]);

  useEffect(() => {
    void refreshMenu().catch((reason: unknown) => {
      setMenuStatus((current) => (current === 'ready' ? current : 'error'));
      reportError(reason);
    });
  }, [refreshMenu, reportError]);

  useEffect(() => {
    void apiRequest<{ staff: Parameters<typeof staffFromApi>[0] | null }>('/api/staff/session')
      .then(({ staff }) => setActiveStaff(staff && staffFromApi(staff)))
      .catch(reportError)
      .finally(() => setStaffSessionChecked(true));
  }, [reportError]);

  useEffect(() => {
    if (!cartHydrated) return;
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch (reason) {
      reportError(reason);
    }
  }, [cart, cartHydrated, reportError]);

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
      return toOrderToken(result);
    } catch (reason) {
      reportError(reason);
      return null;
    }
  }, [reportError]);

  const createToken: MurlidharState['createToken'] = async ({ phone }) => {
    try {
      const result = await apiRequest<{
        orderId: string;
        tokenCode: string;
        totalInr: number;
        expiresAt: string;
      }>('/api/tokens', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          items: Object.entries(cart)
            .filter(([, qty]) => qty > 0)
            .map(([menuItemId, qty]) => ({ menuItemId, qty })),
        }),
      });
      const items = Object.entries(cart)
        .filter(([, qty]) => qty > 0)
        .flatMap(([menuItemId, qty]) => {
          const item = menuItems.find((candidate) => candidate.id === menuItemId);
          return item ? [{ menuItemId, name: item.name, priceInr: item.priceInr, qty }] : [];
        });
      setCart({});
      return {
        id: result.orderId,
        tokenCode: result.tokenCode,
        items,
        totalInr: result.totalInr,
        status: 'PENDING_COUNTER_PAY',
        createdAt: new Date().toISOString(),
        expiresAt: result.expiresAt,
      };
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
      setStaffSessionChecked(true);
      setError(null);
      return { ok: true, staff };
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Login failed.';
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
      setStaffSessionChecked(true);
      setError(null);
      return { ok: true, staff };
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'Owner sign-in failed.';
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

  const quoteReward = async (orderId: string) => {
    try {
      return await apiRequest<RewardQuote>('/api/counter/rewards/quote', {
        method: 'POST',
        body: JSON.stringify({ orderId }),
      });
    } catch (reason) {
      reportError(reason);
      return null;
    }
  };

  const quoteWalkInReward = async (phone: string) => {
    try {
      return await apiRequest<WalkInRewardQuote>('/api/counter/rewards/quote', {
        method: 'POST',
        body: JSON.stringify({ phone }),
      });
    } catch (reason) {
      reportError(reason);
      return null;
    }
  };

  const linkOrderCustomer = async (orderId: string, phone: string) => {
    try {
      await apiRequest(`/api/counter/tokens/${encodeURIComponent(orderId)}/customer`, {
        method: 'PUT',
        body: JSON.stringify({ phone }),
      });
      await refreshAfterAction().catch(reportError);
      return true;
    } catch (reason) {
      reportError(reason);
      return false;
    }
  };

  const approveToken = async (tokenId: string, mode: PaymentMode, applyReward = false) => {
    try {
      const result = await apiRequest<ApprovalResult>(
        `/api/counter/tokens/${encodeURIComponent(tokenId)}/approve`,
        {
          method: 'POST',
          body: JSON.stringify({ paymentMode: mode, applyReward }),
        }
      );
      await refreshAfterAction().catch(reportError);
      return result;
    } catch (reason) {
      reportError(reason);
      return null;
    }
  };

  const rejectToken = async (tokenId: string, reason = 'UNPAID') => {
    try {
      await apiRequest(`/api/counter/tokens/${encodeURIComponent(tokenId)}/reject`, {
        method: 'POST',
        body: JSON.stringify({ reason: reason === 'CANCELLED' ? 'CANCELLED' : 'UNPAID' }),
      });
      await refreshAfterAction().catch(reportError);
      return true;
    } catch (failure) {
      reportError(failure);
      return false;
    }
  };

  const adjustTokenItems = async (tokenId: string, items: OrderItem[]) => {
    try {
      await apiRequest(`/api/counter/tokens/${encodeURIComponent(tokenId)}/adjust`, {
        method: 'PATCH',
        body: JSON.stringify(items.map(({ menuItemId, qty }) => ({ menuItemId, qty }))),
      });
      await refreshQueue().catch(reportError);
      return true;
    } catch (reason) {
      reportError(reason);
      return false;
    }
  };

  const reviveAndApproveToken = async (tokenId: string, mode: PaymentMode) => {
    try {
      const result = await apiRequest<ApprovalResult>(
        `/api/counter/tokens/${encodeURIComponent(tokenId)}/revive`,
        { method: 'POST', body: JSON.stringify({ paymentMode: mode }) }
      );
      await refreshAfterAction().catch(reportError);
      return result;
    } catch (reason) {
      reportError(reason);
      return null;
    }
  };

  const createWalkInOrder = async (
    items: OrderItem[],
    mode: PaymentMode,
    phone?: string,
    applyReward = false
  ) => {
    walkInRequestId.current ??= newRequestId();
    try {
      const result = await apiRequest<{
        orderId: string;
        tokenCode: string;
        totalInr: number;
        rewardAppliedInr: number;
        paymentMode: PaymentMode;
        hasAccount: boolean;
      }>('/api/counter/walk-in', {
        method: 'POST',
        body: JSON.stringify({
          phone,
          items: items.map(({ menuItemId, qty }) => ({ menuItemId, qty })),
          paymentMode: mode,
          applyReward,
          requestId: walkInRequestId.current,
        }),
      });
      walkInRequestId.current = null;
      await refreshAfterAction().catch(reportError);
      return {
        id: result.orderId,
        tokenCode: result.tokenCode,
        items,
        totalInr: result.totalInr,
        rewardAppliedInr: result.rewardAppliedInr,
        hasAccount: result.hasAccount,
        status: 'APPROVED_PAID',
        paymentMode: result.paymentMode,
        createdAt: new Date().toISOString(),
        expiresAt: new Date().toISOString(),
      } satisfies OrderToken;
    } catch (reason) {
      // Only these answers say this order was refused or already saved. After a lost
      // connection or an expired sign-in, the retry must use the same id.
      if (reason instanceof ApiError && (reason.status === 400 || reason.status === 409)) {
        walkInRequestId.current = null;
        void refreshQueue().catch(reportError);
      }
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

  const addMenuItem = async (item: Omit<MenuItem, 'id'>) => {
    try {
      await apiRequest('/api/owner/menu', {
        method: 'POST',
        body: JSON.stringify(item),
      });
      await refreshMenu();
      return true;
    } catch (reason) {
      reportError(reason);
      return false;
    }
  };

  const staffAction = (staffId: string, action: string, pin?: string) =>
    run(async () => {
      await apiRequest(`/api/owner/staff/${encodeURIComponent(staffId)}`, {
        method: 'PATCH',
        body: JSON.stringify({ action, pin }),
      });
      await refreshOwnerData();
    });

  const value: MurlidharState = {
    menuItems,
    menuStatus,
    cart,
    tokens,
    staffUsers,
    activeStaff,
    staffSessionChecked,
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
    quoteReward,
    quoteWalkInReward,
    linkOrderCustomer,
    loginWithPin,
    loginWithPassword,
    logoutStaff,
    refreshQueue,
    approveToken,
    rejectToken,
    adjustTokenItems,
    reviveAndApproveToken,
    createWalkInOrder,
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
