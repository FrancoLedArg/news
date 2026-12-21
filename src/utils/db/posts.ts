import { and, eq, isNotNull, isNull, sql } from "drizzle-orm";

import { posts } from "@/lib/db/schema";

// The posts a staff member works with: an Invitado only their own, and nobody the Papelera's.
export function staffPosts(staff: { id: string; role?: string | null }) {
  return and(
    isNull(posts.trashedAt),
    staff.role === "admin" ? undefined : eq(posts.authorId, Number(staff.id)),
  );
}

// One state per post: a draft has no published version; a published one may have unpublished changes.
export const postState = sql<"draft" | "published" | "changes">`case
  when ${posts.publishedVersionId} is null then 'draft'
  when ${posts.hasChanges} then 'changes'
  else 'published' end`;

export const inPostState = {
  draft: isNull(posts.publishedVersionId),
  published: and(
    isNotNull(posts.publishedVersionId),
    eq(posts.hasChanges, false),
  ),
  changes: and(isNotNull(posts.publishedVersionId), eq(posts.hasChanges, true)),
};
