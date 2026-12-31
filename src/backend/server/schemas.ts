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
  // Left out by a signed-in customer.
  phone: z.string().min(10).max(16).optional(),
  items: menuOrderItemsSchema,
});

export const paymentModeSchema = z.enum(['CASH', 'COUNTER_UPI']);
