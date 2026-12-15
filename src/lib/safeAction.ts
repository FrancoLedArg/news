import { betterAuth } from "@next-safe-action/adapter-better-auth";
import { redirect } from "next/navigation";
import { createSafeActionClient } from "next-safe-action";

import { auth } from "@/lib/auth";

export const actionClient = createSafeActionClient({
  handleServerError(error) {
    console.error(error);
    return "Ocurrió un error inesperado. Inténtelo de nuevo.";
  },
});

export const authActionClient = actionClient.use(
  betterAuth(auth, {
    authorize: ({ authData, next }) => {
      if (!authData) redirect("/login");
      return next({ ctx: { auth: authData } });
    },
  }),
);
