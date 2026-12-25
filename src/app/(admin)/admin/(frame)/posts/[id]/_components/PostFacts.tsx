import { PostState } from "@/components/PostState";
import type { getPostOverview } from "@/data/posts";
import { shortDate } from "@/utils/shortDate";

type Overview = NonNullable<Awaited<ReturnType<typeof getPostOverview>>>;

export function PostFacts({ post }: { post: Overview }) {
  const now = new Date();
  const facts = [
    { name: "Estado", value: <PostState state={post.state} /> },
    {
      name: "Categorías",
      value:
        post.categories.map(({ name }) => name).join(", ") || "Sin categorías",
    },
    { name: "Autor", value: post.author.name },
    {
      name: "Publicada",
      value: post.firstPublishedAt
        ? shortDate(post.firstPublishedAt, now, { alwaysHour: true })
        : null,
    },
    { name: "Último cambio", value: shortDate(post.updatedAt, now) },
  ];

  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-4 rounded-lg border px-5 py-4 md:grid-cols-3 lg:grid-cols-5">
      {facts.map(({ name, value }) => (
        <div key={name} className="flex min-w-0 flex-col gap-1">
          <dt className="type-caption text-muted-foreground">{name}</dt>
          <dd className="truncate type-label">{value}</dd>
        </div>
      ))}
    </dl>
  );
}
