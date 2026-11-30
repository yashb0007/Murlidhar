import { NextResponse } from 'next/server';
import { z } from 'zod';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

const bodySchema = z.object({
  priceInr: z.number().int().min(1).max(1_000_000).optional(),
  mealWindow: z.enum(['breakfast', 'main_course', 'all_day']).optional(),
  isAvailable: z.boolean().optional(),
}).refine((value) => Object.keys(value).length > 0);

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const parsed = await readJson(request, bodySchema);
  if ('response' in parsed) return parsed.response;

  try {
    const auth = await requireStaff(request, ['OWNER']);
    if ('response' in auth) return auth.response;
    const { id } = await context.params;
    const data = await callDatabaseFunction<unknown>('update_menu_item', [
      'murlidhar',
      auth.staff.id,
      id,
      parsed.data.priceInr ?? null,
      parsed.data.mealWindow ?? null,
      parsed.data.isAvailable ?? null,
    ]);
    return NextResponse.json(data);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
