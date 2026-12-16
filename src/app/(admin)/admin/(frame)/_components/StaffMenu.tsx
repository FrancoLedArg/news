import { requireAuth } from "@/lib/auth/requireAuth";

import { NameMenu } from "./NameMenu";

export async function StaffMenu() {
  const session = await requireAuth();

  return <NameMenu name={session.user.name} />;
}
