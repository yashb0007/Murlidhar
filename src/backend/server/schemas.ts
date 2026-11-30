import { z } from 'zod';

export const menuOrderItemsSchema = z
  .array(
    z.object({
      menuItemId: z.string().min(1).max(100),
      qty: z.number().int().min(1).max(50),
    })
  )
  .min(1)
  .max(30)
  .superRefine((items, context) => {
    if (new Set(items.map((item) => item.menuItemId)).size !== items.length) {
      context.addIssue({ code: 'custom', message: 'Each menu item may only appear once.' });
    }
  });

export const createTokenSchema = z.object({
  phone: z.string().min(10).max(16),
  name: z.string().max(100).optional(),
  optInWa: z.boolean().default(false),
  items: menuOrderItemsSchema,
  turnstileToken: z.string().min(1),
});

export const paymentModeSchema = z.enum(['CASH', 'COUNTER_UPI']);
