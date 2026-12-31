import { NextResponse } from 'next/server';
import { z } from 'zod';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { menuOrderItemsSchema, paymentModeSchema } from '@/backend/server/schemas';
import { normalizeIndianPhone } from '@/backend/server/phone';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

const bodySchema = z.object({
  phone: z.string().max(16).optional(),
  items: menuOrderItemsSchema,
  paymentMode: paymentModeSchema,
  applyReward: z.boolean().default(false),
  // The same id on a retry returns the saved order instead of charging twice.
  requestId: z.string().regex(/^[0-9a-f]{32}$/).optional(),
});

export async function POST(request: Request) {
  const parsed = await readJson(request, bodySchema);
  if ('response' in parsed) return parsed.response;

  try {
    const auth = await requireStaff(request);
    if ('response' in auth) return auth.response;

    let phone: string | null = null;
    if (parsed.data.phone?.trim()) {
      phone = normalizeIndianPhone(parsed.data.phone);
      if (!phone) {
        return NextResponse.json({ error: 'Enter a valid Indian mobile number.' }, { status: 400 });
      }
    }

    const data = await callDatabaseFunction<unknown>('create_walk_in_order', [
      'murlidhar',
      auth.staff.id,
      phone,
      parsed.data.items,
      parsed.data.paymentMode,
      parsed.data.applyReward,
      parsed.data.requestId ?? null,
    ]);
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
