import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { createTokenSchema } from '@/backend/server/schemas';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { callDatabaseFunction } from '@/backend/server/postgres';

export const dynamic = 'force-dynamic';

async function verifyTurnstile(token: string, remoteIp: string | null) {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  if (!secret) return { configured: false, verified: false };

  const body = new URLSearchParams({ secret, response: token });
  if (remoteIp) body.set('remoteip', remoteIp);
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body,
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Turnstile verification returned HTTP ${response.status}.`);
  const result = (await response.json()) as { success?: boolean };
  return { configured: true, verified: result.success === true };
}

function normalizePhone(phone: string) {
  const digits = phone.replace(/\D/g, '');
  const national = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(national) ? `+91${national}` : null;
}

export async function POST(request: Request) {
  const parsed = await readJson(request, createTokenSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const phone = normalizePhone(parsed.data.phone);
    if (!phone) return NextResponse.json({ error: 'Enter a valid Indian mobile number.' }, { status: 400 });

    const forwardedIp = request.headers.get('x-real-ip')
      ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      ?? null;
    const turnstile = await verifyTurnstile(parsed.data.turnstileToken, forwardedIp);
    if (!turnstile.configured) {
      return NextResponse.json({ error: 'Turnstile is not configured on the server.' }, { status: 503 });
    }
    if (!turnstile.verified) {
      return NextResponse.json({ error: 'Security check failed. Please try again.' }, { status: 400 });
    }

    const rateLimitPepper = process.env.RATE_LIMIT_PEPPER;
    if (!rateLimitPepper || rateLimitPepper.length < 32) {
      return NextResponse.json({ error: 'Rate limiting is not configured on the server.' }, { status: 503 });
    }
    const ipHash = createHmac('sha256', rateLimitPepper)
      .update(forwardedIp ?? 'unknown')
      .digest('hex');
    const data = await callDatabaseFunction<unknown>('create_customer_order', [
      'murlidhar',
      phone,
      parsed.data.name ?? null,
      parsed.data.optInWa,
      parsed.data.items,
      ipHash,
    ]);
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) {
      return databaseErrorResponse(error as { code?: string; message: string });
    }
    return serverErrorResponse(error);
  }
}
