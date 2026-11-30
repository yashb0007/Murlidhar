import { NextResponse } from 'next/server';
import { z } from 'zod';
import { readJson, serverErrorResponse } from '@/backend/server/api-response';
import { query } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

const bodySchema = z.object({ orderId: z.string().uuid() });

export async function POST(request: Request) {
  const parsed = await readJson(request, bodySchema);
  if ('response' in parsed) return parsed.response;

  try {
    const auth = await requireStaff(request);
    if ('response' in auth) return auth.response;
    const { rows: orders } = await query<{
      id: string;
      customer_id: string | null;
      total_inr: number;
      reward_applied_inr: number;
      status: string;
      expires_at: Date;
    }>(
      `SELECT id, customer_id, total_inr, reward_applied_inr, status, expires_at
       FROM public.orders WHERE id = $1 AND shop_id = $2 LIMIT 1`,
      [parsed.data.orderId, auth.staff.shop_id]
    );
    const order = orders[0];
    if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });
    if (!order.customer_id || order.status !== 'PENDING_COUNTER_PAY' ||
      order.expires_at.getTime() <= Date.now() || order.reward_applied_inr > 0) {
      return NextResponse.json({ error: 'This order cannot use a reward.' }, { status: 409 });
    }

    const [{ rows: ledger }, { rows: shops }] = await Promise.all([
      query<{ delta: number }>(
        'SELECT delta FROM public.stamp_ledger WHERE customer_id = $1',
        [order.customer_id]
      ),
      query<{ reward_cap_inr: number }>(
        'SELECT reward_cap_inr FROM public.shops WHERE id = $1 LIMIT 1',
        [auth.staff.shop_id]
      ),
    ]);
    const shop = shops[0];
    if (!shop) return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });
    const stampBalance = Math.max(0, ledger.reduce((sum, row) => sum + row.delta, 0));
    if (stampBalance < 5) {
      return NextResponse.json({ error: 'Reward is not ready.', stampBalance }, { status: 409 });
    }

    const discountInr = Math.min(shop.reward_cap_inr, order.total_inr);
    return NextResponse.json({
      orderId: order.id,
      discountInr,
      toPayInr: Math.max(0, order.total_inr - discountInr),
      stampBalance,
      applyOnApproval: true,
    });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
