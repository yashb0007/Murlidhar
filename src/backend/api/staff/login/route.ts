import { createHmac, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { readJson, serverErrorResponse } from '@/backend/server/api-response';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { hashStaffSession, staffSessionCookie } from '@/backend/server/staff-session';

const loginSchema = z.object({
  pin: z.string().regex(/^\d{4}$/),
  role: z.enum(['CASHIER', 'OWNER']).default('CASHIER'),
});
const SESSION_MAX_AGE = 8 * 60 * 60;

function isLocalDatabase() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return false;
  try {
    return ['localhost', '127.0.0.1', '[::1]'].includes(new URL(databaseUrl).hostname);
  } catch {
    return false;
  }
}

export async function POST(request: Request) {
  const parsed = await readJson(request, loginSchema);
  if ('response' in parsed) return parsed.response;

  const pepper = process.env.STAFF_PIN_PEPPER;
  if (!pepper || pepper.length < 32) {
    return NextResponse.json({ error: 'Staff authentication is not configured.' }, { status: 503 });
  }

  const rateLimitPepper = process.env.RATE_LIMIT_PEPPER;
  if (!rateLimitPepper || rateLimitPepper.length < 32) {
    return NextResponse.json({ error: 'Staff login rate limiting is not configured.' }, { status: 503 });
  }

  const clientIp = request.headers.get('x-real-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'unknown';
  const pinMaterial = createHmac('sha256', pepper).update(parsed.data.pin).digest('hex');
  const ipHash = createHmac('sha256', rateLimitPepper).update(clientIp).digest('hex');
  const sessionToken = randomBytes(32).toString('base64url');

  try {
    if (parsed.data.role === 'OWNER' && (
      process.env.NODE_ENV === 'production'
      || !isLocalDatabase()
    )) {
      return NextResponse.json({ error: 'Owner PIN test login is available only with the local development database.' }, { status: 403 });
    }

    const result = await callDatabaseFunction<{
      ok?: boolean;
      rate_limited?: boolean;
      staff?: { id: string; shop_id: string; display_name: string; role: 'CASHIER' | 'OWNER' };
    }>(
      parsed.data.role === 'OWNER' ? 'create_local_test_staff_session' : 'create_staff_pin_session',
      parsed.data.role === 'OWNER'
        ? [pinMaterial, parsed.data.role, ipHash, hashStaffSession(sessionToken)]
        : [pinMaterial, ipHash, hashStaffSession(sessionToken)]
    );
    if (!result?.ok || !result.staff) {
      return NextResponse.json(
        { error: result?.rate_limited ? 'Too many attempts. Try again in 15 minutes.' : 'Invalid or inactive PIN.' },
        { status: result?.rate_limited ? 429 : 401 }
      );
    }

    const response = NextResponse.json({
      staff: {
        id: result.staff.id,
        shopId: result.staff.shop_id,
        name: result.staff.display_name,
        role: result.staff.role,
        status: 'Active',
      },
    });
    response.headers.append('Set-Cookie', staffSessionCookie(sessionToken, SESSION_MAX_AGE));
    return response;
  } catch (error) {
    return serverErrorResponse(error);
  }
}
