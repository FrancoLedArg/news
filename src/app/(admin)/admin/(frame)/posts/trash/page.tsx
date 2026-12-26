import type { Metadata } from "next";

import { ListHeader } from "@/components/ListHeader";
import { getTrashedPosts } from "@/data/posts";
import { requireAuth } from "@/lib/auth/requireAuth";
import { shortDate } from "@/utils/shortDate";

import { EmptyTrashButton } from "./_components/EmptyTrashButton";
import { TrashTable } from "./_components/TrashTable";

export const metadata: Metadata = { title: "Papelera" };

export default async function TrashPage() {
  const session = await requireAuth();
  const isAdmin = session.user.role === "admin";

  const posts = await getTrashedPosts();
  const now = new Date();

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 sm:h-[calc(100svh-(--spacing(12)))] sm:flex-none sm:p-8 sm:pt-4">
      <ListHeader title="Papelera">
        <EmptyTrashButton ids={posts.map((post) => post.id)} />
      </ListHeader>
      <TrashTable
        rows={posts.map(({ trashedAt, author, ...post }) => ({
          ...post,
          author: author.name,
          trashed: shortDate(trashedAt!, now),
        }))}
        isAdmin={isAdmin}
      />
    </div>
  );
}
