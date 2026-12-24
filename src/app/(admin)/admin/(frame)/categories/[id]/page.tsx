import { notFound } from "next/navigation";
import { createLoader } from "nuqs/server";

import { ListPagination } from "@/components/ListPagination";
import { PostsTable } from "@/components/PostsTable";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "@/components/ui/empty";
import { TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  getCategory,
  getCategoryOptions,
  getCategoryPosts,
  getCategoryUse,
} from "@/data/categories";
import { requireAuth } from "@/lib/auth/requireAuth";
import { idSchema } from "@/lib/validation/id";
import { listSearchParams } from "@/utils/listSearchParams";

import { CategoryTabs } from "./_components/CategoryTabs";
import { DeleteCategoryCard } from "./_components/DeleteCategoryCard";
import { EditCategoryCard } from "./_components/EditCategoryCard";

const loadSearchParams = createLoader({ page: listSearchParams.page });

const dateFormat = new Intl.DateTimeFormat("es-AR", {
  timeZone: "America/Argentina/Buenos_Aires",
  dateStyle: "long",
});

export default async function CategoryPage({
  params,
  searchParams,
}: PageProps<"/admin/categories/[id]">) {
  await requireAuth("admin");

  const { data: id } = idSchema.safeParse((await params).id);
  if (!id) notFound();

  const { page } = await loadSearchParams(searchParams);

  const [category, posts, use, options] = await Promise.all([
    getCategory(id),
    getCategoryPosts({ id, page }),
    getCategoryUse(id),
    getCategoryOptions(),
  ]);
  if (!category || !posts) notFound();
  if (page > 1 && page > posts.pageCount) notFound();

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 sm:p-8">
      <header className="flex flex-col gap-1">
        <h1 className="type-heading-md">{category.name}</h1>
        <p className="type-body-sm text-muted-foreground">
          Creada el {dateFormat.format(category.createdAt)} · Último cambio el{" "}
          {dateFormat.format(category.updatedAt)}
        </p>
      </header>
      <CategoryTabs>
        <TabsList variant="line">
          <TabsTrigger value="summary">Resumen</TabsTrigger>
          <TabsTrigger value="settings">Configuración</TabsTrigger>
        </TabsList>
        <TabsContent value="summary" className="flex flex-col">
          {posts.total === 0 ? (
            <Empty className="border">
              <EmptyHeader>
                <EmptyTitle>Todavía no hay notas publicadas.</EmptyTitle>
                <EmptyDescription>
                  Las notas de esta categoría aparecen aquí desde que se
                  publican.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="flex flex-1 flex-col overflow-hidden rounded-xl border">
              <div className="flex-1">
                <PostsTable posts={posts.rows} showAuthor />
              </div>
              <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-t bg-muted px-4 py-1.5 type-body-sm text-muted-foreground">
                <p>
                  {posts.total} {posts.total === 1 ? "nota" : "notas"}
                </p>
                {posts.pageCount > 1 ? (
                  <ListPagination page={page} pageCount={posts.pageCount} />
                ) : null}
              </div>
            </div>
          )}
        </TabsContent>
        <TabsContent value="settings" className="flex max-w-3xl flex-col gap-6">
          <EditCategoryCard
            id={id}
            values={{
              name: category.name,
              description: category.description ?? "",
            }}
          />
          <DeleteCategoryCard
            id={id}
            name={category.name}
            slug={category.slug}
            use={use}
            others={options.filter((option) => option.value !== id)}
          />
        </TabsContent>
      </CategoryTabs>
    </div>
  );
}
