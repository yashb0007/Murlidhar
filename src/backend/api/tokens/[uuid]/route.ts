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
      customer_id: string | null;
    }>(
      `SELECT id, token_code, items_json, total_inr, reward_applied_inr, status, payment_mode,
              reject_reason, expires_at, approved_at, created_at, customer_id
       FROM public.orders WHERE id = $1 LIMIT 1`,
      [uuid]
    );
    const order = orders[0];
    if (!order) return NextResponse.json({ error: 'Token was not found.' }, { status: 404 });

    let stamps = 0;
    let customerVisits: {
      id: string;
      label: string;
      amountInr: number;
      stampDelta: 1 | 0 | -5;
      note: string;
    }[] = [];
    if (order.customer_id) {
      const [{ rows: ledger }, { rows: visits }] = await Promise.all([
        query<{ delta: number; order_id: string | null; created_at: Date }>(
          'SELECT delta, order_id, created_at FROM public.stamp_ledger WHERE customer_id = $1',
          [order.customer_id]
        ),
        query<{ id: string; total_inr: number; approved_at: Date | null }>(
          `SELECT id, total_inr, approved_at FROM public.orders
           WHERE customer_id = $1 AND status = 'APPROVED_PAID'
           ORDER BY approved_at DESC LIMIT 10`,
          [order.customer_id]
        ),
      ]);
      stamps = Math.max(0, ledger.reduce((sum, row) => sum + row.delta, 0));

      customerVisits = visits.map((visit) => {
        const orderLedger = ledger.filter((entry) => entry.order_id === visit.id);
        const earned = orderLedger.some((entry) => entry.delta === 1);
        const redeemed = orderLedger.some((entry) => entry.delta === -5);
        return {
          id: visit.id,
          label: new Date(visit.approved_at ?? '').toLocaleString('en-IN', {
            day: 'numeric',
            month: 'short',
            hour: 'numeric',
            minute: '2-digit',
          }),
          amountInr: visit.total_inr,
          stampDelta: earned ? 1 as const : redeemed ? -5 as const : 0 as const,
          note: earned ? '+1 stamp' : redeemed ? 'Reward redeemed' : 'Visit counted',
        };
      });
    }

    const status = order.status === 'PENDING_COUNTER_PAY' && order.expires_at.getTime() <= Date.now()
      ? 'EXPIRED'
      : order.status;
    return NextResponse.json({
      id: order.id,
      tokenCode: order.token_code,
      items: order.items_json,
      totalInr: order.total_inr,
      rewardAppliedInr: order.reward_applied_inr,
      status,
      paymentMode: order.payment_mode,
      rejectReason: order.reject_reason,
      expiresAt: order.expires_at,
      approvedAt: order.approved_at,
      createdAt: order.created_at,
      customerStamps: stamps,
      customerVisits,
    });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
