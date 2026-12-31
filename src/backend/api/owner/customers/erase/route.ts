import { NextResponse } from 'next/server';
import { z } from 'zod';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { normalizeIndianPhone } from '@/backend/server/phone';
import { callDatabaseFunction } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

const bodySchema = z.object({ phone: z.string().min(10).max(16) });

export async function POST(request: Request) {
  const parsed = await readJson(request, bodySchema);
  if ('response' in parsed) return parsed.response;

  try {
    const auth = await requireStaff(request, ['OWNER']);
    if ('response' in auth) return auth.response;
    const phone = normalizeIndianPhone(parsed.data.phone);
    if (!phone) return NextResponse.json({ error: 'Enter a valid Indian mobile number.' }, { status: 400 });

    return NextResponse.json(
      await callDatabaseFunction<{ found: boolean; orders: number }>('erase_customer', [auth.staff.id, phone])
    );
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
