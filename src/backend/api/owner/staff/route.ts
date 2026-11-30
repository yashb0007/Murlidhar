import { NextResponse } from 'next/server';
import { requireStaff } from '@/backend/server/staff-auth';
import { serverErrorResponse } from '@/backend/server/api-response';
import { query } from '@/backend/server/postgres';

export async function GET(request: Request) {
  try {
    const auth = await requireStaff(request, ['OWNER']);
    if ('response' in auth) return auth.response;
    const { rows: data } = await query<{
      id: string;
      display_name: string;
      role: string;
      is_active: boolean;
    }>(
      `SELECT id, display_name, role, is_active FROM public.staff_users
       WHERE shop_id = $1 ORDER BY created_at`,
      [auth.staff.shop_id]
    );
    return NextResponse.json({
      staff: data.map((user) => ({
        id: user.id,
        name: user.display_name,
        role: user.role,
        status: user.is_active ? 'Active' : 'Inactive',
      })),
    });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
