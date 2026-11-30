import { NextResponse } from 'next/server';
import { z } from 'zod';
import { serverErrorResponse } from '@/backend/server/api-response';
import { query } from '@/backend/server/postgres';

const uuidV4Schema = z.string().uuid().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

export async function GET(
  _request: Request,
  context: { params: Promise<{ uuid: string }> }
) {
  const { uuid } = await context.params;
  if (!uuidV4Schema.safeParse(uuid).success) {
    return NextResponse.json({ error: 'Token was not found.' }, { status: 404 });
  }

  try {
    const { rows: orders } = await query<{
      id: string;
      token_code: string;
      items_json: unknown;
      total_inr: number;
      reward_applied_inr: number;
      status: string;
      payment_mode: string | null;
      reject_reason: string | null;
      expires_at: Date;
      approved_at: Date | null;
      created_at: Date;
      adjusted_note: string | null;
    }>(
      `SELECT id, token_code, items_json, total_inr, reward_applied_inr, status, payment_mode,
              reject_reason, adjusted_note, expires_at, approved_at, created_at
       FROM public.orders WHERE id = $1 LIMIT 1`,
      [uuid]
    );
    const order = orders[0];
    if (!order) return NextResponse.json({ error: 'Token was not found.' }, { status: 404 });

    const status = order.status === 'PENDING_COUNTER_PAY' && order.expires_at.getTime() <= Date.now()
      ? 'EXPIRED'
      : order.status;
    return NextResponse.json({
      id: order.id,
      tokenCode: order.token_code,
      items: order.items_json,
      totalInr: order.total_inr,
      rewardAppliedInr: order.reward_applied_inr,
      adjustedNote: order.adjusted_note,
      status,
      paymentMode: order.payment_mode,
      rejectReason: order.reject_reason,
      expiresAt: order.expires_at,
      approvedAt: order.approved_at,
      createdAt: order.created_at,
    });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
