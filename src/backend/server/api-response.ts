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
    code === '23505' || message.includes('ALREADY_SAVED') || message.includes('ACCOUNT_REQUIRED') ? 409 :
    code === '22P02' || code === '22003' ? 400 :
    message.includes('NOT_FOUND') ? 404 :
    message.includes('FORBIDDEN') ? 403 :
    message.includes('NOT_VOIDABLE') || message.includes('LATER_CUSTOMER_ACTIVITY')
      || message.includes('SELF_DEACTIVATION') || message.includes('LAST_ACTIVE_OWNER') ? 409 :
    message.includes('RATE_LIMITED') || message.includes('PENDING_ORDER_LIMIT') ? 429 :
    message.includes('INVALID') || message.includes('UNAVAILABLE') || message.includes('DUPLICATE') ? 400 :
    message.includes('CLOSED') || message.includes('EXPIRED') || message.includes('REDEEMABLE') || message.includes('REWARD_NOT_READY') ? 409 :
    500;

  if (status === 500) console.error('Database request failed:', error);
  const publicMessage =
    status === 500 ? 'Database request failed.' :
    code === '23505' ? 'A record with these details already exists.' :
    message.includes('ACCOUNT_REQUIRED') ? 'This number has no account yet. The customer can create one from the menu.' :
    message.includes('ALREADY_SAVED') ? 'This order was already saved. Check Done today before entering it again.' :
    message.includes('NOT_FOUND') ? 'The requested record was not found.' :
    message.includes('FORBIDDEN') ? 'You are not allowed to perform this action.' :
    message.includes('SELF_DEACTIVATION') ? 'You cannot deactivate your own owner account.' :
    message.includes('LAST_ACTIVE_OWNER') ? 'The shop must keep at least one active owner.' :
    message.includes('MENU_ITEM_UNAVAILABLE') ? 'One or more items are no longer available. Refresh the menu.' :
    message.includes('DUPLICATE_MENU_ITEM') ? 'A menu item with this name already exists.' :
    message.includes('RATE_LIMITED') || message.includes('PENDING_ORDER_LIMIT') ? 'Too many requests. Please try again later.' :
    message.includes('REWARD_NOT_READY') || message.includes('NOT_REDEEMABLE') ? 'This order is not eligible for a reward.' :
    message.includes('EXPIRED') || message.includes('CLOSED') ? 'This order has expired or is already closed.' :
    message.includes('INVALID') ? 'Some provided values are invalid.' :
    'The request could not be completed.';
  return NextResponse.json(
    { error: publicMessage },
    { status }
  );
}

export function serverErrorResponse(error: unknown) {
  console.error('API request failed:', error);
  return NextResponse.json({ error: 'The server could not complete the request.' }, { status: 500 });
}
