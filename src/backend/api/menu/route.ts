import { NextResponse } from 'next/server';
import { serverErrorResponse } from '@/backend/server/api-response';
import { query } from '@/backend/server/postgres';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const shopSlug = new URL(request.url).searchParams.get('shop') ?? 'murlidhar';
    const { rows: shops } = await query<{
      id: string;
      slug: string;
      name: string;
      tagline: string | null;
      phone: string | null;
      maps_url: string | null;
      min_stamp_inr: number;
      reward_cap_inr: number;
      token_ttl_min: number;
    }>(
      `SELECT id, slug, name, tagline, phone, maps_url, min_stamp_inr, reward_cap_inr, token_ttl_min
       FROM public.shops WHERE slug = $1 LIMIT 1`,
      [shopSlug]
    );
    const shop = shops[0];
    if (!shop) return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });

    const { rows: items } = await query<{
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
       FROM public.menu_items
       WHERE shop_id = $1 AND is_available
       ORDER BY sort_order`,
      [shop.id]
    );
    return NextResponse.json({
      shop: {
        slug: shop.slug,
        name: shop.name,
        tagline: shop.tagline,
        phone: shop.phone,
        mapsUrl: shop.maps_url,
        minStampInr: shop.min_stamp_inr,
        rewardCapInr: shop.reward_cap_inr,
        tokenTtlMin: shop.token_ttl_min,
      },
      items: items.map((item) => ({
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
