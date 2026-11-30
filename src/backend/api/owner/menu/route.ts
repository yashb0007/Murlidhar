import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { databaseErrorResponse, readJson, serverErrorResponse } from '@/backend/server/api-response';
import { callDatabaseFunction, query } from '@/backend/server/postgres';
import { requireStaff } from '@/backend/server/staff-auth';

const bodySchema = z.object({
  name: z.string().trim().min(1).max(100),
  category: z.enum([
    "Pune's Favourites",
    'Thalis & Platters',
    'Rice & Comfort Combos',
    'Dal Specials',
    'Veg Specials',
    'Punjabi Specials',
    'Indian Breads',
    'Desserts & Beverages',
  ]),
  description: z.string().max(500).default(''),
  priceInr: z.number().int().min(1).max(1_000_000),
  mealWindow: z.enum(['breakfast', 'main_course', 'all_day']),
});

export async function GET(request: Request) {
  try {
    const auth = await requireStaff(request, ['OWNER']);
    if ('response' in auth) return auth.response;
    const { rows: data } = await query<{
      id: string;
      category: string;
      name: string;
      description: string;
      price_inr: number;
      meal_window: string;
      is_available: boolean;
      image_url: string | null;
    }>(
      `SELECT id, category, name, description, price_inr, meal_window, is_available, image_url
       FROM public.menu_items WHERE shop_id = $1 ORDER BY sort_order`,
      [auth.staff.shop_id]
    );
    return NextResponse.json({
      items: data.map((item) => ({
        id: item.id,
        category: item.category,
        name: item.name,
        description: item.description,
        priceInr: item.price_inr,
        mealWindow: item.meal_window,
        isAvailable: item.is_available,
        imageUrl: item.image_url,
      })),
    });
  } catch (error) {
    return serverErrorResponse(error);
  }
}

export async function POST(request: Request) {
  const parsed = await readJson(request, bodySchema);
  if ('response' in parsed) return parsed.response;

  try {
    const auth = await requireStaff(request, ['OWNER']);
    if ('response' in auth) return auth.response;
    const { rows: duplicates } = await query<{ id: string }>(
      `SELECT id
       FROM public.menu_items
       WHERE shop_id = $1 AND lower(btrim(name)) = lower(btrim($2))
       LIMIT 1`,
      [auth.staff.shop_id, parsed.data.name]
    );
    if (duplicates.length > 0) {
      return NextResponse.json(
        { error: 'A menu item with this name already exists.' },
        { status: 409 }
      );
    }
    const slug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'menu-item';
    const data = await callDatabaseFunction<unknown>('create_menu_item', [
      'murlidhar',
      auth.staff.id,
      `${slug}-${randomUUID().slice(0, 8)}`,
      parsed.data.name,
      parsed.data.category,
      parsed.data.description,
      parsed.data.priceInr,
      parsed.data.mealWindow,
    ]);
    return NextResponse.json(data, { status: 201 });
  } catch (error) {
    if (
      error &&
      typeof error === 'object' &&
      'message' in error &&
      typeof error.message === 'string' &&
      error.message.includes('DUPLICATE_MENU_ITEM')
    ) {
      return NextResponse.json(
        { error: 'A menu item with this name already exists.' },
        { status: 409 }
      );
    }
    if (
      error &&
      typeof error === 'object' &&
      'code' in error &&
      error.code === '23505'
    ) {
      return NextResponse.json(
        { error: 'A menu item with this name already exists.' },
        { status: 409 }
      );
    }
    if (error && typeof error === 'object' && 'code' in error) return databaseErrorResponse(error);
    return serverErrorResponse(error);
  }
}
