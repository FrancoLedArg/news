import type { ReactNode } from "react";

import { requireAuth } from "@/lib/auth/requireAuth";

export async function AdministradorOnly({ children }: { children: ReactNode }) {
  const session = await requireAuth();

  return session.user.role === "admin" ? children : null;
}
