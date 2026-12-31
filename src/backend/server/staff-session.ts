import 'server-only';
import { createHash } from 'node:crypto';

export const STAFF_SESSION_COOKIE = 'toi_staff_session';

export function hashStaffSession(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function readCookie(request: Request, name: string) {
  return request.headers.get('cookie')
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1) ?? null;
}

/** HttpOnly, same-site, and HTTPS-only in production. */
export function secureCookie(name: string, value: string, maxAge: number) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${name}=${value}; HttpOnly; Path=/; SameSite=Strict; Max-Age=${maxAge}${secure}`;
}

export function readStaffSessionToken(request: Request) {
  const token = readCookie(request, STAFF_SESSION_COOKIE);
  return token && /^[A-Za-z0-9_-]{43}$/.test(token) ? token : null;
}

export function staffSessionCookie(token: string, maxAge: number) {
  return secureCookie(STAFF_SESSION_COOKIE, token, maxAge);
}
