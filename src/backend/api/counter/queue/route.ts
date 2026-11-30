import { NextResponse } from 'next/server';
import { serverErrorResponse } from '@/backend/server/api-response';
import { query } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const auth = await requireStaff(request);
    if ('response' in auth) return auth.response;

    const now = new Date();
    const reviveCutoff = new Date(now.getTime() - 60 * 60 * 1000);
    const { rows: orders } = await query<{
      id: string;
      customer_id: string | null;
      token_code: string;
      items_json: unknown;
      total_inr: number;
      reward_applied_inr: number;
      status: string;
      payment_mode: string | null;
      expires_at: Date;
      created_at: Date;
    }>(
      `SELECT id, customer_id, token_code, items_json, total_inr, reward_applied_inr, status,
              payment_mode, expires_at, created_at
       FROM public.orders
       WHERE shop_id = $1 AND status IN ('PENDING_COUNTER_PAY', 'EXPIRED') AND expires_at >= $2
       ORDER BY created_at LIMIT 100`,
      [auth.staff.shop_id, reviveCutoff]
    );
    const customerIds = [...new Set(orders.flatMap((order) => order.customer_id ? [order.customer_id] : []))];
    const { rows: customers } = customerIds.length
      ? await query<{ id: string; phone_e164: string }>(
        'SELECT id, phone_e164 FROM public.customers WHERE id = ANY($1::uuid[])',
        [customerIds]
      )
      : { rows: [] };

    const customerById = new Map(customers.map((customer) => [customer.id, customer]));
    const queue = orders
      .filter((order) =>
        order.status === 'PENDING_COUNTER_PAY'
          ? order.expires_at.getTime() > now.getTime()
          : order.expires_at.getTime() <= now.getTime()
      )
      .map((order) => ({
        id: order.id,
        tokenCode: order.token_code,
        items: order.items_json,
        totalInr: order.total_inr,
        rewardAppliedInr: order.reward_applied_inr,
        status: order.status,
        paymentMode: order.payment_mode,
        expiresAt: order.expires_at,
        createdAt: order.created_at,
        phoneLast4: customerById.get(order.customer_id ?? '')?.phone_e164.slice(-4) ?? null,
      }));

    return NextResponse.json({ orders: queue });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
