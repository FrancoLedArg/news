import { drizzleAdapter } from "@better-auth/drizzle-adapter/relations-v2";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { nextCookies } from "better-auth/next-js";
import { admin as adminPlugin, emailOTP } from "better-auth/plugins";
import { Resend } from "resend";

import { env } from "@/env";
import { db } from "@/lib/db";
import * as authSchema from "@/lib/db/authSchema";

import { createFirstStaff } from "./createFirstStaff";
import { ac, admin, guest } from "./permissions";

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
    sendVerificationOTP: async ({ email, otp }) => {
      const subject = "Entrar al panel de BOTICA";

      if (env.NODE_ENV !== "production") {
        console.info(`Dev mail to ${email}: ${subject}\n  Código: ${otp}`);
        return;
      }

      const resend = new Resend(env.RESEND_API_KEY);
      // Not awaited: a slower answer would tell which addresses belong to staff.
      void resend.emails
        .send({
          from: `BOTICA <${env.EMAIL_FROM_ADDRESS}>`,
          to: email,
          subject,
          html: `<p>Su código para entrar al panel:</p><p style="font-size:24px"><strong>${otp}</strong></p>`,
        })
        .then(({ error }) => {
          if (error) console.error("Login email not sent:", error);
        });
    },
  }),
  adminPlugin({ ac, roles: { admin, guest }, defaultRole: "guest" }),
] as const;

export const auth = betterAuth({
  ...authOptions,
  plugins: [...loginPlugins, nextCookies()],
});
