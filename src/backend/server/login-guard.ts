import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { readCookie, secureCookie } from '@/backend/server/staff-session';

const DEVICE_COOKIE = 'toi_device';
const DEVICE_MAX_AGE = 180 * 24 * 60 * 60;

export const TOO_MANY_ATTEMPTS =
  'Too many attempts. Try again in 15 minutes, or use a device that has signed in before.';

/**
 * Keys for the sign-in limits. A device that has signed in before is recognised by a signed
 * cookie and gets its own limit. The cookie grants no access. Returns null when unconfigured.
 */
export function readLoginGuard(request: Request) {
  const pepper = process.env.RATE_LIMIT_PEPPER;
  if (!pepper || pepper.length < 32) return null;

  const hash = (value: string) => createHmac('sha256', pepper).update(value).digest('hex');
  const [id = '', signature = ''] = (readCookie(request, DEVICE_COOKIE) ?? '').split('.');
  const known = /^[A-Za-z0-9_-]{43}$/.test(id) && /^[0-9a-f]{64}$/.test(signature)
    && timingSafeEqual(Buffer.from(signature), Buffer.from(hash(`device:${id}`)));
  const deviceId = known ? id : randomBytes(32).toString('base64url');

  return {
    hash,
    ipHash: hash(request.headers.get('x-real-ip')?.trim() || 'unknown'),
    deviceHash: known ? hash(`device-limit:${id}`) : null,
    /** Send after a successful sign-in to remember, or keep remembering, this device. */
    deviceCookie: secureCookie(DEVICE_COOKIE, `${deviceId}.${hash(`device:${deviceId}`)}`, DEVICE_MAX_AGE),
  };
}
