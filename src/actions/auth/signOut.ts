"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { auth } from "@/lib/auth";
import { authActionClient } from "@/lib/safeAction";

export const signOut = authActionClient.action(async () => {
  await auth.api.signOut({ headers: await headers() });
  redirect("/login");
});
