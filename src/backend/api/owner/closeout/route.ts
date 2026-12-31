import { NextResponse } from 'next/server';
import { requireStaff } from '@/backend/server/staff-auth';
import { z } from 'zod';
import { callDatabaseFunction, query } from '@/backend/server/postgres';
import {
  databaseErrorResponse,
  readJson,
  serverErrorResponse,
} from '@/backend/server/api-response';

const voidSchema = z.object({
  auditId: z.string().uuid(),
  reason: z.string().trim().min(3).max(500),
});
const saveSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  openingFloatInr: z.number().int().min(0).max(10_000_000),
  countedCashInr: z.number().int().min(0).max(10_000_000),
  countedUpiInr: z.number().int().min(0).max(10_000_000),
});

export const dynamic = 'force-dynamic';

const indiaToday = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());

function getIndiaDayBounds(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const utcMidnight = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(utcMidnight.getTime()) || utcMidnight.toISOString().slice(0, 10) !== date) return null;
  const start = new Date(utcMidnight.getTime() - (5 * 60 + 30) * 60 * 1000);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
  return { start: start.toISOString(), end: end.toISOString() };
}

export async function GET(request: Request) {
  try {
    const auth = await requireStaff(request, ['OWNER']);
    if ('response' in auth) return auth.response;
    const date = new URL(request.url).searchParams.get('date')
      ?? indiaToday();
    const bounds = getIndiaDayBounds(date);
    if (!bounds) return NextResponse.json({ error: 'Date must use YYYY-MM-DD format.' }, { status: 400 });

    const [paidResult, rejectedResult, auditResult, savedResult] = await Promise.all([
      query<{
        id: string;
        token_code: string;
        total_inr: number;
        reward_applied_inr: number;
        payment_mode: string;
        approved_at: Date | null;
      }>(
        `SELECT id, token_code, total_inr, reward_applied_inr, payment_mode, approved_at
         FROM public.orders
         WHERE shop_id = $1 AND status = 'APPROVED_PAID' AND approved_at >= $2 AND approved_at < $3`,
        [auth.staff.shop_id, bounds.start, bounds.end]
      ),
      query<{ count: number }>(
        `SELECT count(*)::int AS count FROM public.orders
         WHERE shop_id = $1 AND status = 'REJECTED' AND created_at >= $2 AND created_at < $3`,
        [auth.staff.shop_id, bounds.start, bounds.end]
      ),
      query<{
        id: string;
        actor_staff_id: string | null;
        action: string;
        entity_id: string;
        payload_json: Record<string, unknown> | null;
        created_at: Date;
      }>(
        `SELECT id, actor_staff_id, action, entity_id, payload_json, created_at
         FROM public.audit_events WHERE shop_id = $1 AND created_at >= $2 AND created_at < $3
         ORDER BY created_at DESC`,
        [auth.staff.shop_id, bounds.start, bounds.end]
      ),
      query<{
        id: string;
        closeout_date: string;
        opening_float_inr: number;
        expected_cash_inr: number;
        counted_cash_inr: number;
        expected_upi_inr: number;
        counted_upi_inr: number;
        updated_at: Date;
      }>(
        `SELECT id, closeout_date, opening_float_inr, expected_cash_inr, counted_cash_inr,
                expected_upi_inr, counted_upi_inr, updated_at
         FROM public.daily_closeouts WHERE shop_id = $1 AND closeout_date = $2 LIMIT 1`,
        [auth.staff.shop_id, date]
      ),
    ]);

    const orders = paidResult.rows;
    const events = auditResult.rows;
    const staffIds = [...new Set(events.flatMap((event) => event.actor_staff_id ? [event.actor_staff_id] : []))];
    const orderIds = [...new Set(events.map((event) => event.entity_id))];
    const [staffResult, eventOrdersResult] = await Promise.all([
      staffIds.length
        ? query<{ id: string; display_name: string }>(
          'SELECT id, display_name FROM public.staff_users WHERE id = ANY($1::uuid[])',
          [staffIds]
        )
        : Promise.resolve({ rows: [] }),
      orderIds.length
        ? query<{
          id: string;
          token_code: string;
          total_inr: number;
          reward_applied_inr: number;
          status: string;
          phone_last4: string | null;
        }>(
          `SELECT o.id, o.token_code, o.total_inr, o.reward_applied_inr, o.status, right(c.phone_e164, 4) AS phone_last4
           FROM public.orders AS o LEFT JOIN public.customers AS c ON c.id = o.customer_id
           WHERE o.id = ANY($1::uuid[])`,
          [orderIds]
        )
        : Promise.resolve({ rows: [] }),
    ]);

    const staffNames = new Map(staffResult.rows.map((staff) => [staff.id, staff.display_name]));
    const orderById = new Map(eventOrdersResult.rows.map((order) => [order.id, order]));
    const auditEvents = events.map((event) => {
      const payload = (event.payload_json ?? {}) as Record<string, unknown>;
      const order = orderById.get(event.entity_id);
      const mode = payload.paymentMode === 'COUNTER_UPI' ? 'UPI' : 'cash';
      const action = event.action === 'APPROVE_ORDER' || event.action === 'WALK_IN_ORDER'
        ? `Approve ${mode}`
        : event.action === 'REVIVE_ORDER'
          ? `Revive & approve ${mode}`
          : event.action === 'REJECT_ORDER'
            ? 'Reject'
            : event.action === 'ADJUST_ORDER'
              ? 'Adjust'
              : event.action === 'REDEEM_REWARD'
                ? 'Redeem reward'
              : event.action === 'LINK_CUSTOMER'
                ? 'Loyalty phone linked'
              : event.action === 'ORDER_VOIDED'
                  ? 'Void approval'
                  : event.action === 'ADD_MENU_ITEM'
                    ? 'Menu item added'
                    : event.action === 'UPDATE_MENU_ITEM'
                      && payload.oldPriceInr !== payload.newPriceInr
                    ? 'Price change'
                    : event.action === 'UPDATE_MENU_ITEM'
                      ? 'Menu item settings changed'
                    : event.action;
      const oldTotal = typeof payload.oldTotalInr === 'number' ? payload.oldTotalInr : order?.total_inr ?? 0;
      const newTotal = typeof payload.newTotalInr === 'number' ? payload.newTotalInr : oldTotal;
      const amount = event.action === 'ADJUST_ORDER'
        ? newTotal - oldTotal
        : event.action === 'REDEEM_REWARD'
          ? -Number(payload.discountInr ?? 0)
          : event.action === 'LINK_CUSTOMER'
            ? 0
          : event.action === 'ORDER_VOIDED'
            ? -((order?.total_inr ?? 0) - (order?.reward_applied_inr ?? 0))
          : Number(payload.totalInr ?? order?.total_inr ?? 0);
      const detail = event.action === 'ADJUST_ORDER'
        ? `Was ₹${oldTotal} → Now ₹${newTotal}`
        : typeof payload.reason === 'string'
          ? payload.reason
          : event.action === 'LINK_CUSTOMER'
            ? order?.phone_last4 ? `Phone ending ${order.phone_last4}` : 'Phone deleted'
          : typeof payload.stampDelta === 'number'
            ? `${payload.stampDelta > 0 ? '+1 stamp' : 'Visit counted'} · ${mode}`
            : event.action;
      return {
        id: event.id,
        timestamp: new Date(event.created_at).toLocaleTimeString('en-IN', {
          timeZone: 'Asia/Kolkata',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        }),
        staffName: staffNames.get(event.actor_staff_id ?? '') ?? 'Staff',
        action,
        tokenCode: typeof payload.tokenCode === 'string' ? payload.tokenCode : order?.token_code ?? '—',
        amountDeltaInr: amount,
        detail,
        voided: order?.status === 'VOIDED' && event.action !== 'ORDER_VOIDED',
      };
    });
    return NextResponse.json({
      date,
      today: indiaToday(),
      cashTotalInr: orders.filter((order) => order.payment_mode === 'CASH').reduce((sum, order) => sum + order.total_inr - order.reward_applied_inr, 0),
      counterUpiTotalInr: orders.filter((order) => order.payment_mode === 'COUNTER_UPI').reduce((sum, order) => sum + order.total_inr - order.reward_applied_inr, 0),
      rewardsRedeemedInr: orders.reduce((sum, order) => sum + order.reward_applied_inr, 0),
      rejectedCount: rejectedResult.rows[0]?.count ?? 0,
      orders,
      auditEvents,
      savedCloseout: savedResult.rows[0] ?? null,
    });
  } catch (error) {
    return serverErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const parsed = await readJson(request, saveSchema);
  if ('response' in parsed) return parsed.response;

  const bounds = getIndiaDayBounds(parsed.data.date);
  if (!bounds) return NextResponse.json({ error: 'Date must use YYYY-MM-DD format.' }, { status: 400 });
  if (parsed.data.date > indiaToday()) {
    return NextResponse.json({ error: 'You cannot close out a future day.' }, { status: 400 });
  }
  try {
    const auth = await requireStaff(request, ['OWNER']);
    if ('response' in auth) return auth.response;
    const data = await callDatabaseFunction<unknown>('save_daily_closeout', [
      auth.staff.id,
      parsed.data.date,
      parsed.data.openingFloatInr,
      parsed.data.countedCashInr,
      parsed.data.countedUpiInr,
    ]);
    return NextResponse.json(data);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}

export async function PATCH(request: Request) {
  const parsed = await readJson(request, voidSchema);
  if ('response' in parsed) return parsed.response;

  try {
    const auth = await requireStaff(request, ['OWNER']);
    if ('response' in auth) return auth.response;
    const { rows: auditRows } = await query<{ entity_id: string; action: string }>(
      'SELECT entity_id, action FROM public.audit_events WHERE id = $1 AND shop_id = $2 LIMIT 1',
      [parsed.data.auditId, auth.staff.shop_id]
    );
    const audit = auditRows[0];
    if (!audit || !['APPROVE_ORDER', 'REVIVE_ORDER', 'WALK_IN_ORDER'].includes(audit.action)) {
      return NextResponse.json({ error: 'Only paid order approvals can be voided.' }, { status: 409 });
    }

    const data = await callDatabaseFunction<unknown>('void_counter_order', [
      audit.entity_id,
      auth.staff.id,
      parsed.data.reason,
    ]);
    return NextResponse.json(data);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
