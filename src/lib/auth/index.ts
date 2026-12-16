import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin as adminPlugin, emailOTP } from "better-auth/plugins";

import { env } from "@/env";
import { db } from "@/lib/db";
import * as authSchema from "@/lib/db/authSchema";

import { createFirstStaff } from "./createFirstStaff";
import { ac, admin, guest } from "./permissions";
import { sendLoginEmail } from "./sendLoginEmail";

export const authOptions = {
  appName: "BOTICA",
  baseURL: env.ADMIN_URL,
  secret: env.BETTER_AUTH_SECRET,
  database: drizzleAdapter(db, { provider: "pg", schema: authSchema }),
  advanced: { database: { generateId: "serial" } },
  hooks: { before: createFirstStaff },
} satisfies BetterAuthOptions;

export const loginPlugins = [
  emailOTP({
    disableSignUp: true,
    expiresIn: 5 * 60,
    allowedAttempts: 3,
    storeOTP: "encrypted",
    sendVerificationOTP: sendLoginEmail,
  }),
  adminPlugin({ ac, roles: { admin, guest }, defaultRole: "guest" }),
] as const;

export const auth = betterAuth({
  ...authOptions,
  plugins: [...loginPlugins, nextCookies()],
});
