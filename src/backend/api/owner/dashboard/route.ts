import { NextResponse } from 'next/server';
import { requireStaff } from '@/backend/server/staff-auth';
import { serverErrorResponse } from '@/backend/server/api-response';
import { callDatabaseFunction } from '@/backend/server/postgres';

export async function GET(request: Request) {
  try {
    const auth = await requireStaff(request, ['OWNER']);
    if ('response' in auth) return auth.response;
    const range = new URL(request.url).searchParams.get('range') ?? 'today';
    if (!['today', 'yesterday', 'week'].includes(range)) {
      return NextResponse.json({ error: 'Range must be today, yesterday, or week.' }, { status: 400 });
    }
    const data = await callDatabaseFunction<unknown>('owner_dashboard_summary', [auth.staff.id, range]);
    return NextResponse.json(data);
  } catch (error) {
    return serverErrorResponse(error);
  }
}
