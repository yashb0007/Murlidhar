import 'server-only';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { hashSession, readCookie, secureCookie } from '@/backend/server/staff-session';

const CUSTOMER_COOKIE = 'toi_customer';
const SESSION_MAX_AGE = 90 * 24 * 60 * 60;

/** Includes the phone, which must stay on the server. */
export interface CustomerAccount {
  phone: string;
  name: string;
  orders: number;
  stamps: number;
}

export function readCustomerToken(request: Request) {
  const token = readCookie(request, CUSTOMER_COOKIE);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

export async function readCustomerAccount(token: string | null) {
  return token ? callDatabaseFunction<CustomerAccount | null>('customer_account', [hashSession(token)]) : null;
}

/** Pass an empty token to sign out. */
export function customerCookie(token: string) {
  return secureCookie(CUSTOMER_COOKIE, token, token ? SESSION_MAX_AGE : 0);
}
