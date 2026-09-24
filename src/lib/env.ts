import { z } from "zod";

const serverSchema = z.object({
  DATABASE_URL: z.string().url(),
  DIRECT_URL: z.string().url(),
  NEXT_PUBLIC_APP_URL: z.string().url(),
});

// We only parse at runtime on the server. During `next build` on CI (without
// real env vars) we fall back to a permissive shape so the build does not
// crash. Actual API routes should call `getServerEnv()` from server code.
export function getServerEnv() {
  return serverSchema.parse({
    DATABASE_URL: process.env.DATABASE_URL,
    DIRECT_URL: process.env.DIRECT_URL,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });
}

export function getPublicAppUrl(): string {
  return process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
}

export const publicEnv = {
  get appUrl() {
    return getPublicAppUrl();
  },
};
