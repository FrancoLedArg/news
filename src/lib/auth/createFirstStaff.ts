import { createAuthMiddleware } from "better-auth/api";
import * as z from "zod";

import { env } from "@/env";

const codeRequest = z.object({ email: z.email() });

// Codes only go to existing staff, so FIRST_STAFF_EMAIL becomes staff when it asks for one.
export const createFirstStaff = createAuthMiddleware(async (ctx) => {
  if (ctx.path !== "/email-otp/send-verification-otp") return;

  const request = codeRequest.safeParse(ctx.body);
  const firstEmail = env.FIRST_STAFF_EMAIL?.toLowerCase();
  if (!request.success || !firstEmail) return;
  const email = request.data.email.toLowerCase();
  if (email !== firstEmail) return;

  const { internalAdapter } = ctx.context;
  if ((await internalAdapter.countTotalUsers()) > 0) return;

  await internalAdapter.createUser(
    {
      email,
      name: email.split("@")[0] ?? email,
      emailVerified: true,
      role: "admin",
    },
    { method: "admin" },
  );
});
