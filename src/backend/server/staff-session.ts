import 'server-only';
import { createHash } from 'node:crypto';

export const STAFF_SESSION_COOKIE = 'toi_staff_session';

export function hashStaffSession(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function readStaffSessionToken(request: Request) {
  const cookieHeader = request.headers.get('cookie');
  if (!cookieHeader) return null;

  const pair = cookieHeader
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${STAFF_SESSION_COOKIE}=`));
  const token = pair?.slice(STAFF_SESSION_COOKIE.length + 1);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

export function staffSessionCookie(token: string, maxAge: number) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${STAFF_SESSION_COOKIE}=${token}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}
