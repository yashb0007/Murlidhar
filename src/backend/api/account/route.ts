import { randomBytes } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import {
  customerCookie,
  readCustomerAccount,
  readCustomerToken,
  type CustomerAccount,
} from '@/backend/server/customer-session';
import { readLoginGuard } from '@/backend/server/login-guard';
import { normalizeIndianPhone } from '@/backend/server/phone';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { hashSession } from '@/backend/server/staff-session';

const signInSchema = z.object({
  name: z.string().trim().min(2).max(60),
  phone: z.string().min(10).max(16),
});

/** Sign-in is only a name and number, so nothing beyond these counts may be returned. */
const publicAccount = (account: CustomerAccount | null) =>
  account && { name: account.name, orders: account.orders, stamps: account.stamps };

export async function GET(request: Request) {
  try {
    return NextResponse.json({ customer: publicAccount(await readCustomerAccount(readCustomerToken(request))) });
  } catch (error) {
    return serverErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const parsed = await readJson(request, signInSchema);
  if ('response' in parsed) return NextResponse.json({ error: 'Enter your name and mobile number.' }, { status: 400 });
  const phone = normalizeIndianPhone(parsed.data.phone);
  if (!phone) return NextResponse.json({ error: 'Enter a valid Indian mobile number.' }, { status: 400 });
  const guard = readLoginGuard(request);
  if (!guard) return NextResponse.json({ error: 'Accounts are not configured on the server.' }, { status: 503 });

  try {
    const token = randomBytes(32).toString('base64url');
    const result = await callDatabaseFunction<{ ok: boolean; reason?: 'NAME_MISMATCH' | 'RATE_LIMITED' }>(
      'customer_sign_in',
      ['murlidhar', phone, parsed.data.name, guard.ipHash, hashSession(token)]
    );
    if (!result.ok) {
      return result.reason === 'RATE_LIMITED'
        ? NextResponse.json({ error: 'Too many attempts. Try again in 15 minutes.' }, { status: 429 })
        : NextResponse.json(
          { error: 'This number is saved under another name. Use the name you signed up with, or ask at the counter.' },
          { status: 401 }
        );
    }
    const response = NextResponse.json({ customer: publicAccount(await readCustomerAccount(token)) });
    response.headers.append('Set-Cookie', customerCookie(token));
    return response;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const token = readCustomerToken(request);
    if (token) await callDatabaseFunction<null>('customer_sign_out', [hashSession(token)]);
    const response = NextResponse.json({ customer: null });
    response.headers.append('Set-Cookie', customerCookie(''));
    return response;
  } catch (error) {
    return serverErrorResponse(error);
  }
}
