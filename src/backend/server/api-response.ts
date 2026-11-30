import { NextResponse } from 'next/server';
import { z } from 'zod';

export async function readJson<T>(
  request: Request,
  schema: z.ZodType<T>
): Promise<{ data: T } | { response: NextResponse }> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return { response: NextResponse.json({ error: 'Request body must be valid JSON.' }, { status: 400 }) };
  }

  const result = schema.safeParse(body);
  if (!result.success) {
    return {
      response: NextResponse.json(
        { error: 'Request validation failed.', details: result.error.flatten() },
        { status: 400 }
      ),
    };
  }
  return { data: result.data };
}

export function databaseErrorResponse(error: unknown) {
  const messageText = error instanceof Error ? error.message : 'Unknown database error';
  const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
    ? error.code
    : undefined;
  const message = messageText.toUpperCase();
  const status =
    code === '55P03' ? 409 :
    code === '23505' ? 409 :
    code === '22P02' ? 400 :
    message.includes('NOT_FOUND') ? 404 :
    message.includes('FORBIDDEN') ? 403 :
    message.includes('NOT_VOIDABLE') || message.includes('LATER_CUSTOMER_ACTIVITY') ? 409 :
    message.includes('RATE_LIMITED') || message.includes('PENDING_ORDER_LIMIT') ? 429 :
    message.includes('INVALID') || message.includes('UNAVAILABLE') || message.includes('DUPLICATE') ? 400 :
    message.includes('CLOSED') || message.includes('EXPIRED') || message.includes('REDEEMABLE') || message.includes('REWARD_NOT_READY') ? 409 :
    500;

  if (status === 500) console.error('Database request failed:', error);
  return NextResponse.json(
    { error: status === 500 ? 'Database request failed.' : messageText },
    { status }
  );
}

export function serverErrorResponse(error: unknown) {
  console.error('API request failed:', error);
  return NextResponse.json({ error: 'The server could not complete the request.' }, { status: 500 });
}
