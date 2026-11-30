import { NextResponse } from 'next/server';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { hashStaffSession, readStaffSessionToken } from '@/backend/server/staff-session';

export interface StaffRecord {
  id: string;
  shop_id: string;
  display_name: string;
  role: 'CASHIER' | 'OWNER';
}

export async function resolveStaffSessionToken(token: string): Promise<StaffRecord | null> {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  return callDatabaseFunction<StaffRecord | null>(
    'resolve_staff_session',
    [hashStaffSession(token)]
  );
}

export async function requireStaff(
  request: Request,
  roles: StaffRecord['role'][] = ['CASHIER', 'OWNER']
): Promise<{ staff: StaffRecord } | { response: NextResponse }> {
  const token = readStaffSessionToken(request);
  if (!token) {
    return { response: NextResponse.json({ error: 'Staff authentication is required.' }, { status: 401 }) };
  }

  let staff: StaffRecord | null;
  try {
    staff = await resolveStaffSessionToken(token);
  } catch (error) {
    console.error('Unable to resolve staff session:', error);
    return { response: NextResponse.json({ error: 'Unable to verify staff access.' }, { status: 503 }) };
  }
  if (!staff) {
    return { response: NextResponse.json({ error: 'Staff session is invalid or expired.' }, { status: 401 }) };
  }
  if (!roles.includes(staff.role)) {
    return { response: NextResponse.json({ error: 'This account is not permitted to perform this action.' }, { status: 403 }) };
  }
  return { staff };
}
