import { getSession } from "@/lib/auth/getSession";

import { NameMenu } from "./NameMenu";

export async function StaffMenu() {
  const session = await getSession();
  if (!session) return null;

  return <NameMenu name={session.user.name} />;
}
