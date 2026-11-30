import { NextResponse } from 'next/server';
import { serverErrorResponse } from '@/backend/server/api-response';
import { query } from '@/backend/server/postgres';

interface CampaignRecipient {
  campaign_id: string;
  customer_id: string;
  phone_e164: string;
  customer_name: string | null;
}

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: 'Cron authorization is not configured.' }, { status: 503 });
  if (request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  }

  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const apiVersion = process.env.WHATSAPP_API_VERSION;
  const templateName = process.env.WHATSAPP_TEMPLATE_NAME;
  const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE;
  if (!accessToken || !phoneNumberId || !apiVersion || !templateName || !language) {
    return NextResponse.json({ error: 'WhatsApp campaign configuration is incomplete.' }, { status: 503 });
  }

  try {
    await query(
      `UPDATE public.whatsapp_campaigns
       SET status = 'failed', failure_reason = 'Recovered stale queued campaign'
       WHERE shop_id = (SELECT id FROM public.shops WHERE slug = $1)
         AND status = 'queued' AND created_at < now() - interval '2 hours'`,
      ['murlidhar']
    );
    const { rows: recipients } = await query<CampaignRecipient>(
      'SELECT * FROM public.claim_winback_candidates($1, $2, $3)',
      ['murlidhar', templateName, 25]
    );

    let sentCount = 0;
    let failedCount = 0;
    for (const recipient of recipients) {
      try {
        const { rows: customers } = await query<{ opt_in_whatsapp: boolean }>(
          'SELECT opt_in_whatsapp FROM public.customers WHERE id = $1 LIMIT 1',
          [recipient.customer_id]
        );
        const customer = customers[0];
        if (!customer?.opt_in_whatsapp) {
          await query(
            "UPDATE public.whatsapp_campaigns SET status = 'opted_out' WHERE id = $1",
            [recipient.campaign_id]
          );
          continue;
        }

        const response = await fetch(
          `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`,
          {
            method: 'POST',
            headers: {
              authorization: `Bearer ${accessToken}`,
              'content-type': 'application/json',
            },
            body: JSON.stringify({
              messaging_product: 'whatsapp',
              to: recipient.phone_e164.replace('+', ''),
              type: 'template',
              template: {
                name: templateName,
                language: { code: language },
                components: [{
                  type: 'body',
                  parameters: [{ type: 'text', text: recipient.customer_name || 'there' }],
                }],
              },
            }),
            cache: 'no-store',
          }
        );
        const payload = await response.json() as { messages?: Array<{ id?: string }>; error?: { message?: string } };
        if (!response.ok || !payload.messages?.[0]?.id) {
          throw new Error(payload.error?.message ?? `WhatsApp API returned HTTP ${response.status}.`);
        }

        await query(
          `UPDATE public.whatsapp_campaigns
           SET status = 'sent', wa_message_id = $2, sent_at = $3 WHERE id = $1`,
          [recipient.campaign_id, payload.messages[0].id, new Date()]
        );
        await query(
          'UPDATE public.customers SET cooldown_until = $2 WHERE id = $1',
          [recipient.customer_id, new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)]
        );
        sentCount += 1;
      } catch (error) {
        const message = error instanceof Error ? error.message : 'WhatsApp send failed.';
        console.error('WhatsApp campaign send failed:', message);
        try {
          await query(
            `UPDATE public.whatsapp_campaigns
             SET status = 'failed', failure_reason = $2 WHERE id = $1`,
            [recipient.campaign_id, message.slice(0, 500)]
          );
        } catch (statusError) {
          console.error('Unable to mark WhatsApp campaign failed:', statusError);
        }
        failedCount += 1;
      }
    }
    return NextResponse.json({ sentCount, failedCount });
  } catch (error) {
    return serverErrorResponse(error);
  }
}
