import { createHmac, randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { readJson, serverErrorResponse } from '@/backend/server/api-response';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { hashStaffSession, staffSessionCookie } from '@/backend/server/staff-session';

const loginSchema = z.object({
  username: z.string().trim().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/),
  password: z.string().min(12).max(128),
});
const SESSION_MAX_AGE = 8 * 60 * 60;

export async function POST(request: Request) {
  const parsed = await readJson(request, loginSchema);
  if ('response' in parsed) return parsed.response;

  const passwordPepper = process.env.OWNER_PASSWORD_PEPPER;
  const rateLimitPepper = process.env.RATE_LIMIT_PEPPER;
  if (!passwordPepper || passwordPepper.length < 32 || !rateLimitPepper || rateLimitPepper.length < 32) {
    return NextResponse.json({ error: 'Owner authentication is not configured.' }, { status: 503 });
  }

  const clientIp = request.headers.get('x-real-ip')
    ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    ?? 'unknown';
  const username = parsed.data.username.toLowerCase();
  const passwordMaterial = createHmac('sha256', passwordPepper)
    .update(parsed.data.password)
    .digest('hex');
  const ipHash = createHmac('sha256', rateLimitPepper).update(clientIp).digest('hex');
  const usernameHash = createHmac('sha256', rateLimitPepper).update(username).digest('hex');
  const sessionToken = randomBytes(32).toString('base64url');

  try {
    const result = await callDatabaseFunction<{
      ok?: boolean;
      rate_limited?: boolean;
      staff?: { id: string; shop_id: string; display_name: string; role: 'OWNER' };
    }>('create_owner_password_session', [
      username,
      passwordMaterial,
      ipHash,
      usernameHash,
      hashStaffSession(sessionToken),
    ]);

    if (!result?.ok || !result.staff) {
      return NextResponse.json(
        { error: result?.rate_limited ? 'Too many attempts. Try again in 15 minutes.' : 'Invalid username or password.' },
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
