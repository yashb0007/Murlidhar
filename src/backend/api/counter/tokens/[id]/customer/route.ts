import { NextResponse } from 'next/server';
import { z } from 'zod';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { normalizeIndianPhone } from '@/backend/server/phone';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

// Without a phone, the number the customer typed with the online order is confirmed.
const bodySchema = z.object({ phone: z.string().min(10).max(16).optional() });

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const parsed = await readJson(request, bodySchema);
  if ('response' in parsed) return parsed.response;

  try {
    const auth = await requireStaff(request);
    if ('response' in auth) return auth.response;
    const phone = parsed.data.phone === undefined ? null : normalizeIndianPhone(parsed.data.phone);
    if (parsed.data.phone !== undefined && !phone) return NextResponse.json({ error: 'Enter a valid Indian mobile number.' }, { status: 400 });

    const { id } = await context.params;
    const data = await callDatabaseFunction<unknown>('link_order_customer', [id, auth.staff.id, phone]);
    return NextResponse.json(data);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
