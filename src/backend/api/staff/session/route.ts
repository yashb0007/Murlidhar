import { NextResponse } from 'next/server';
import { resolveStaffSessionToken } from '@/backend/server/staff-auth';
import { hashStaffSession, readStaffSessionToken, staffSessionCookie } from '@/backend/server/staff-session';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { serverErrorResponse } from '@/backend/server/api-response';

export async function GET(request: Request) {
  try {
    // Every visitor asks this, so being signed out is a normal answer and not an error.
    const token = readStaffSessionToken(request);
    const staff = token ? await resolveStaffSessionToken(token) : null;
    return NextResponse.json({
      staff: staff && {
        id: staff.id,
        shopId: staff.shop_id,
        name: staff.display_name,
        role: staff.role,
        status: 'Active',
      },
    });
  } catch (error) {
    return serverErrorResponse(error);
  }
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
