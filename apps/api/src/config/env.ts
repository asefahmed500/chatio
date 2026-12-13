import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().min(1),
  DATABASE_APP_URL: z.string().min(1),
  DATABASE_ADMIN_URL: z.string().min(1),
  JWT_SECRET: z.string().min(16),
  JWT_REFRESH_SECRET: z.string().min(16),
  JWT_ACCESS_TTL: z.coerce.number().int().positive().default(900),
  JWT_REFRESH_TTL: z.coerce.number().int().positive().default(1_209_600),
  PORT: z.coerce.number().int().positive().default(3101),
  CORS_ORIGIN: z.string().default("http://localhost:3200"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  STRIPE_PRICE_ID: z.string().optional(),
  CSAT_DELAY_HOURS: z.coerce.number().int().nonnegative().default(24),
  EMAIL_POLL_MINUTES: z.coerce.number().int().positive().default(1),
  ENABLE_DEMO_LOGIN: z.string().default("true").transform((v) => v.toLowerCase() === "true"),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(): Env {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment: ${parsed.error.message}`);
  }
  return parsed.data;
}
