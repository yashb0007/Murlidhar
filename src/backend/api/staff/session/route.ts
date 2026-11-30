import { NextResponse } from 'next/server';
import { requireStaff } from '@/backend/server/staff-auth';
import { hashStaffSession, readStaffSessionToken, staffSessionCookie } from '@/backend/server/staff-session';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { serverErrorResponse } from '@/backend/server/api-response';

export async function GET(request: Request) {
  const auth = await requireStaff(request);
  if ('response' in auth) return auth.response;
  return NextResponse.json({
    staff: {
      id: auth.staff.id,
      shopId: auth.staff.shop_id,
      name: auth.staff.display_name,
      role: auth.staff.role,
      status: 'Active',
    },
  });
}

export async function DELETE(request: Request) {
  const token = readStaffSessionToken(request);
  const response = NextResponse.json({ ok: true });

  if (token) {
    try {
      await callDatabaseFunction<null>('revoke_staff_session', [hashStaffSession(token)]);
    } catch (error) {
      return serverErrorResponse(error);
    }
  }

  response.headers.append('Set-Cookie', staffSessionCookie('', 0));
  return response;
}
