import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { resolveStaffSessionToken } from '@/backend/server/staff-auth';
import { STAFF_SESSION_COOKIE } from '@/backend/server/staff-session';

export const dynamic = 'force-dynamic';

export default async function OwnerLayout({ children }: { children: ReactNode }) {
  const token = (await cookies()).get(STAFF_SESSION_COOKIE)?.value;
  if (!token) redirect('/owner-login');

  const staff = await resolveStaffSessionToken(token);
  if (staff?.role !== 'OWNER') redirect('/owner-login');

  return children;
}
