import "server-only";

import { requireAuth } from "@/lib/auth/requireAuth";
import { db } from "@/lib/db";
import { alphabetical } from "@/utils/alphabetical";

export async function getAuthorOptions() {
  const { user } = await requireAuth();
  if (user.role !== "admin") return [];

  const rows = await db.query.user.findMany({
    columns: { id: true, name: true },
    orderBy: (table) => alphabetical(table.name),
  });
  return rows.map(({ id, name }) => ({ value: Number(id), label: name }));
}
