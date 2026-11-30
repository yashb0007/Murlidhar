import { NextResponse } from 'next/server';
import { z } from 'zod';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { menuOrderItemsSchema, paymentModeSchema } from '@/backend/server/schemas';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

const bodySchema = z.object({
  phone: z.string().max(16).optional(),
  items: menuOrderItemsSchema,
  paymentMode: paymentModeSchema,
});

export async function POST(request: Request) {
  const parsed = await readJson(request, bodySchema);
  if ('response' in parsed) return parsed.response;

  try {
    const auth = await requireStaff(request);
    if ('response' in auth) return auth.response;

    let phone: string | null = null;
    if (parsed.data.phone?.trim()) {
      const digits = parsed.data.phone.replace(/\D/g, '');
      const national = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
      if (!/^[6-9]\d{9}$/.test(national)) {
        return NextResponse.json({ error: 'Enter a valid Indian mobile number.' }, { status: 400 });
      }
      phone = `+91${national}`;
    }

    const data = await callDatabaseFunction<unknown>('create_walk_in_order', [
      'murlidhar',
      auth.staff.id,
      phone,
      parsed.data.items,
      parsed.data.paymentMode,
    ]);
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
