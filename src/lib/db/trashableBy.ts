import { and, eq, isNull } from "drizzle-orm";

import { posts } from "./schema";

// What someone may send to the Papelera, bring back from it or delete forever: an Invitado, only their own drafts.
export function trashableBy(user: { id: string; role?: string | null }) {
  if (user.role === "admin") return undefined;
  return and(
    eq(posts.authorId, Number(user.id)),
    isNull(posts.publishedVersionId),
  );
}
