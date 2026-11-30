import { createHmac, timingSafeEqual } from 'node:crypto';
import { NextResponse } from 'next/server';
import { serverErrorResponse } from '@/backend/server/api-response';
import { query } from '@/backend/server/postgres';

interface WhatsAppWebhookPayload {
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{
          from?: string;
          text?: { body?: string };
          button?: { text?: string };
          interactive?: { button_reply?: { title?: string } };
        }>;
        statuses?: Array<{
          status?: string;
          recipient_id?: string;
          errors?: Array<{ code?: number }>;
        }>;
      };
    }>;
  }>;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const expectedToken = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  const mode = url.searchParams.get('hub.mode');
  const token = url.searchParams.get('hub.verify_token');
  const challenge = url.searchParams.get('hub.challenge');
  if (!expectedToken) {
    return NextResponse.json({ error: 'WhatsApp webhook verification is not configured.' }, { status: 503 });
  }
  if (mode !== 'subscribe' || token !== expectedToken || !challenge) {
    return NextResponse.json({ error: 'Webhook verification failed.' }, { status: 403 });
  }
  return new Response(challenge, { status: 200, headers: { 'content-type': 'text/plain' } });
}

export async function POST(request: Request) {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret) {
    return NextResponse.json({ error: 'WhatsApp webhook signatures are not configured.' }, { status: 503 });
  }

  const rawBody = await request.text();
  const received = request.headers.get('x-hub-signature-256')?.replace(/^sha256=/, '');
  const expected = createHmac('sha256', appSecret).update(rawBody).digest();
  const receivedBytes = received && /^[a-f0-9]{64}$/i.test(received)
    ? Buffer.from(received, 'hex')
    : Buffer.alloc(0);
  if (receivedBytes.length !== expected.length || !timingSafeEqual(receivedBytes, expected)) {
    return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody) as WhatsAppWebhookPayload;
    const stoppedPhones = new Set<string>();
    for (const entry of payload.entry ?? []) {
      for (const change of entry.changes ?? []) {
        for (const message of change.value?.messages ?? []) {
          const text = [
            message.text?.body,
            message.button?.text,
            message.interactive?.button_reply?.title,
          ].find(Boolean)?.trim().toUpperCase();
          const digits = (message.from ?? '').replace(/\D/g, '');
          const national = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
          if (text && /^(STOP|UNSUBSCRIBE|CANCEL)$/.test(text) && /^[6-9]\d{9}$/.test(national)) {
            stoppedPhones.add(`+91${national}`);
          }
        }
        for (const status of change.value?.statuses ?? []) {
          const digits = (status.recipient_id ?? '').replace(/\D/g, '');
          const national = digits.startsWith('91') && digits.length === 12 ? digits.slice(2) : digits;
          const undeliverable = status.errors?.some((error) => error.code === 131026);
          if (status.status === 'failed' && undeliverable && /^[6-9]\d{9}$/.test(national)) {
            stoppedPhones.add(`+91${national}`);
          }
        }
      }
    }

    if (stoppedPhones.size) {
      const { rows: shops } = await query<{ id: string }>(
        "SELECT id FROM public.shops WHERE slug = 'murlidhar' LIMIT 1"
      );
      const shop = shops[0];
      if (!shop) return NextResponse.json({ error: 'Shop not found.' }, { status: 404 });

      const { rows: optedOutCustomers } = await query<{ id: string }>(
        `UPDATE public.customers SET opt_in_whatsapp = false, cooldown_until = NULL
         WHERE shop_id = $1 AND phone_e164 = ANY($2::text[]) RETURNING id`,
        [shop.id, [...stoppedPhones]]
      );
      const customerIds = optedOutCustomers.map((customer) => customer.id);
      if (customerIds.length) {
        await query(
          `UPDATE public.whatsapp_campaigns SET status = 'opted_out'
           WHERE customer_id = ANY($1::uuid[]) AND status = 'queued'`,
          [customerIds]
        );
      }
    }
    return NextResponse.json({ received: true });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
