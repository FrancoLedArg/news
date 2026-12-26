import type { Metadata } from "next";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ListFooter } from "@/components/ListFooter";
import { ListHeader } from "@/components/ListHeader";
import { PostsTable } from "@/components/PostsTable";
import { SearchField } from "@/components/SearchField";
import { buttonVariants } from "@/components/ui/button";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { getCategoryOptions } from "@/data/categories";
import { getPostsList } from "@/data/posts";
import { getAuthorOptions } from "@/data/staff";
import { requireAuth } from "@/lib/auth/requireAuth";

import { NewPostButton } from "./_components/NewPostButton";
import { PostFilters } from "./_components/PostFilters";
import { PostOrder } from "./_components/PostOrder";
import { loadPostsSearchParams } from "./_utils/searchParams";

export const metadata: Metadata = { title: "Notas" };

export default async function PostsPage({
  searchParams,
}: PageProps<"/admin/posts">) {
  const session = await requireAuth();
  const isAdmin = session.user.role === "admin";

  const filters = await loadPostsSearchParams(searchParams);

  const [
    { rows, matchCount, total, pageCount },
    categoryOptions,
    authorOptions,
  ] = await Promise.all([
    getPostsList(filters),
    getCategoryOptions(),
    getAuthorOptions(),
  ]);
  if (filters.page > 1 && filters.page > pageCount) notFound();

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 sm:h-[calc(100svh-(--spacing(12)))] sm:flex-none sm:p-8 sm:pt-4">
      <ListHeader title="Notas">
        <Link
          href="/posts/trash"
          className={buttonVariants({ variant: "outline" })}
        >
          <HugeiconsIcon
            icon={Delete02Icon}
            strokeWidth={2}
            data-icon="inline-start"
            aria-hidden
          />
          Papelera
        </Link>
        <NewPostButton />
      </ListHeader>
      <div className="flex min-h-0 flex-1 flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
          <SearchField
            label="Buscar notas"
            placeholder="Buscar por título"
            className="max-sm:w-full sm:flex-1"
          />
          <PostFilters categories={categoryOptions} authors={authorOptions} />
          <PostOrder />
        </div>
        {total === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>Todavía no hay notas.</EmptyTitle>
              <EmptyDescription>
                Las notas aparecen aquí desde que se crean.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <NewPostButton />
            </EmptyContent>
          </Empty>
        ) : matchCount === 0 ? (
          <Empty className="border">
            <EmptyHeader>
              <EmptyTitle>Ninguna nota coincide.</EmptyTitle>
              <EmptyDescription>
                Pruebe con otra búsqueda o quite los filtros.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border">
            {/* Each page of rows has its own box, so it opens at its top. */}
            <div
              key={filters.page}
              className="min-h-0 flex-1 overflow-auto [&_[data-slot=table-container]]:overflow-visible"
            >
              <PostsTable posts={rows} showAuthor={isAdmin} />
            </div>
            <ListFooter page={filters.page} pageCount={pageCount}>
              {matchCount === total ? total : `${matchCount} de ${total}`}{" "}
              {total === 1 ? "nota" : "notas"}
            </ListFooter>
          </div>
        )}
      </div>
    </div>
  );
}
