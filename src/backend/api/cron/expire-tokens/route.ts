import { NextResponse } from 'next/server';
import { serverErrorResponse } from '@/backend/server/api-response';
import { callDatabaseFunction } from '@/backend/server/postgres';

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'Cron authorization is not configured.' }, { status: 503 });
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  try {
    const data = await callDatabaseFunction<number>('expire_order_tokens');
    return NextResponse.json({ expiredCount: data });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
