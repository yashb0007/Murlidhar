import { NextResponse } from 'next/server';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { readCustomerAccount, readCustomerToken } from '@/backend/server/customer-session';
import { readLoginGuard } from '@/backend/server/login-guard';
import { normalizeIndianPhone } from '@/backend/server/phone';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { createTokenSchema } from '@/backend/server/schemas';

export const dynamic = 'force-dynamic';

/** Anyone can place an order. It counts for nothing until staff approve it at the counter. */
export async function POST(request: Request) {
  const parsed = await readJson(request, createTokenSchema);
  if ('response' in parsed) return parsed.response;
  const guard = readLoginGuard(request);
  if (!guard) {
    return NextResponse.json({ error: 'Rate limiting is not configured on the server.' }, { status: 503 });
  }

  try {
    // A signed-in customer orders with the number on their account.
    const phone = parsed.data.phone === undefined
      ? (await readCustomerAccount(readCustomerToken(request)))?.phone
      : normalizeIndianPhone(parsed.data.phone);
    if (!phone) return NextResponse.json({ error: 'Enter a valid Indian mobile number.' }, { status: 400 });

    const data = await callDatabaseFunction<unknown>('create_customer_order', [
      'murlidhar',
      phone,
      null,
      false,
      parsed.data.items,
      guard.ipHash,
    ]);
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
