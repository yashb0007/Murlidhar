import { createHmac } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

const bodySchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('set_pin'), pin: z.string().regex(/^\d{4}$/) }),
  z.object({ action: z.literal('activate') }),
  z.object({ action: z.literal('toggle_active') }),
]);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const parsed = await readJson(request, bodySchema);
  if ('response' in parsed) return parsed.response;

  const auth = await requireStaff(request, ['OWNER']);
  if ('response' in auth) return auth.response;

  try {
    const { id } = await context.params;
    let pinMaterial: string | null = null;
    if (parsed.data.action === 'set_pin') {
      const pepper = process.env.STAFF_PIN_PEPPER;
      if (!pepper || pepper.length < 32) {
        return NextResponse.json({ error: 'Staff PIN management is not configured.' }, { status: 503 });
      }
      pinMaterial = createHmac('sha256', pepper).update(parsed.data.pin).digest('hex');
    }
    const data = await callDatabaseFunction<unknown>('manage_staff_user', [
      auth.staff.id,
      id,
      parsed.data.action,
      pinMaterial,
    ]);
    return NextResponse.json(data);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
