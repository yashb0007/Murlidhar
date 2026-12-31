export type MealWindow = 'breakfast' | 'main_course' | 'all_day';

export type MenuCategory =
  | "Pune's Favourites"
  | 'Thalis & Platters'
  | 'Rice & Comfort Combos'
  | 'Dal Specials'
  | 'Veg Specials'
  | 'Punjabi Specials'
  | 'Indian Breads'
  | 'Desserts & Beverages';

export interface MenuItem {
  id: string;
  name: string;
  priceInr: number;
  category: MenuCategory;
  mealWindow: MealWindow;
  description: string;
  isAvailable: boolean;
  imageUrl?: string | null;
}

export type OrderStatus =
  | 'PENDING_COUNTER_PAY'
  | 'APPROVED_PAID'
  | 'REJECTED'
  | 'EXPIRED'
  | 'VOIDED';

export type PaymentMode = 'CASH' | 'COUNTER_UPI';

export interface OrderItem {
  menuItemId: string;
  name: string;
  priceInr: number;
  qty: number;
}

export interface OrderToken {
  id: string; // UUIDv4
  tokenCode: string; // e.g. #M-104
  customerName?: string | null; // the account this order counts for
  phoneLast4?: string | null; // the number on that account
  contactPhoneLast4?: string | null; // typed with the order, may have no account
  hasAccount?: boolean;
  items: OrderItem[];
  totalInr: number;
  rewardAppliedInr?: number;
  status: OrderStatus;
  paymentMode?: PaymentMode;
  rejectReason?: string;
  createdAt: string; // ISO
  expiresAt: string; // ISO
  approvedBy?: string;
  approvedAt?: string;
  adjustedNote?: string;
  revivedAt?: string;
}

export type StaffRole = 'CASHIER' | 'OWNER';

export interface StaffUser {
  id: string;
  name: string;
  role: StaffRole;
  status: 'Active' | 'Inactive';
  lastApproval?: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  staffName: string;
  action: string;
  tokenCode: string;
  amountDeltaInr: number;
  detail: string;
  voided?: boolean;
}
