import { NextResponse } from 'next/server';
import { z } from 'zod';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

const bodySchema = z.object({
  reason: z.enum(['UNPAID', 'CANCELLED']),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const parsed = await readJson(request, bodySchema);
  if ('response' in parsed) return parsed.response;

  try {
    const auth = await requireStaff(request);
    if ('response' in auth) return auth.response;
    const { id } = await context.params;
    const data = await callDatabaseFunction<unknown>('reject_counter_order', [
      id,
      auth.staff.id,
      parsed.data.reason,
    ]);
    return NextResponse.json(data);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
