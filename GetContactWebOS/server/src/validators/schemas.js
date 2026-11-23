import { z } from 'zod';

export const accountNameSchema = z
  .string()
  .trim()
  .min(1, 'Account alias is required.')
  .max(64, 'Account alias must be 64 characters or fewer.')
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9 ._-]*$/,
    'Use letters, numbers, spaces, dots, dashes, or underscores. The alias must start with a letter or number.',
  );

export const loginSchema = z.object({
  token: z.string().min(1, 'Access token is required.').max(4096),
});

export const accountCreateSchema = z.object({
  name: accountNameSchema,
  token: z
    .string()
    .trim()
    .min(8, 'Token must be at least 8 characters.')
    .max(4096, 'Token is too long.')
    .refine((value) => !/[\r\n\t]/.test(value), 'Token contains invalid characters.'),
  finalKey: z
    .string()
    .trim()
    .regex(/^[a-fA-F0-9]{64}$/, 'Final key must be exactly 64 hexadecimal characters.'),
  deviceId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{8,128}$/, 'Device ID must be 8-128 letters, numbers, dashes, or underscores.')
    .optional(),
  phone: z.string().trim().max(30).optional().or(z.literal('')),
  description: z.string().trim().max(200, 'Description must be 200 characters or fewer.').optional().or(z.literal('')),
  overwrite: z.boolean().optional().default(false),
});

export const accountIdSchema = z.object({ id: accountNameSchema });

export const lookupSchema = z.object({
  phone: z.string().min(1, 'Phone number is required.').max(40),
  country: z.string().length(2).default('ID'),
  type: z.enum(['profile', 'tags']).default('profile'),
  account: accountNameSchema.optional(),
});

export const quotaQuerySchema = z.object({
  account: accountNameSchema.optional(),
  force: z
    .union([z.literal('true'), z.literal('false'), z.literal('1'), z.literal('0')])
    .optional()
    .transform((value) => value === 'true' || value === '1'),
});

export const captchaStartSchema = z.object({
  account: accountNameSchema.optional(),
});

export const captchaVerifySchema = z.object({
  captchaId: z.string().uuid('Invalid CAPTCHA session.'),
  answer: z.string().trim().min(1, 'Enter the CAPTCHA text.').max(32, 'CAPTCHA answer is too long.'),
});

export const batchOptionsSchema = z.object({
  type: z.enum(['profile', 'tags']).default('tags'),
  delayMs: z.coerce.number().int().min(0).max(60000).default(1500),
  account: accountNameSchema.optional(),
  confirmed: z
    .union([z.literal('true'), z.literal('false'), z.boolean()])
    .optional()
    .transform((value) => value === true || value === 'true'),
});

export const registrationStartSchema = z.object({
  phone: z.string().min(1, 'Phone number is required.').max(40),
  country: z.string().length(2).default('ID'),
  accountName: accountNameSchema.optional(),
});

export const historyIdSchema = z.object({
  id: z.string().uuid('Invalid history identifier.'),
});
