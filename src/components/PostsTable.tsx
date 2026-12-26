import { CategoryNames } from "@/components/CategoryNames";
import { PostCover } from "@/components/PostCover";
import { PostLink } from "@/components/PostLink";
import { PostState, type State } from "@/components/PostState";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { shortDate } from "@/utils/shortDate";

type Row = {
  id: number;
  title: string;
  state: State;
  cover: { filename: string } | null;
  categories: { name: string }[];
  author: { name: string };
  updatedAt: Date;
};

export function PostsTable({
  posts,
  showAuthor,
}: {
  posts: Row[];
  showAuthor: boolean;
}) {
  const now = new Date();

  return (
    // The frame's width decides, not the screen's: the menu takes some of it.
    <div className="@container">
      <Table className="table-fixed @max-2xl:hidden">
        <TableHeader className="sticky top-0 z-10 bg-background">
          <TableRow className="hover:bg-transparent">
            <TableHead className="w-24">Foto</TableHead>
            <TableHead>Título</TableHead>
            {showAuthor ? (
              <TableHead className="w-40 @max-3xl:hidden">Autor</TableHead>
            ) : null}
            <TableHead className="w-36">Estado</TableHead>
            <TableHead className="w-32">Último cambio</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {posts.map((post) => (
            <TableRow key={post.id} className="relative h-16">
              <TableCell>
                <PostCover cover={post.cover} />
              </TableCell>
              <TableCell>
                <PostLink post={post} className="block truncate" />
                <CategoryNames categories={post.categories} />
              </TableCell>
              {showAuthor ? (
                <TableCell className="truncate text-foreground-soft @max-3xl:hidden">
                  {post.author.name}
                </TableCell>
              ) : null}
              <TableCell>
                <PostState state={post.state} />
              </TableCell>
              <TableCell className="text-muted-foreground">
                {shortDate(post.updatedAt, now)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <ul className="divide-y divide-rule @2xl:hidden">
        {posts.map((post) => (
          <li
            key={post.id}
            className="relative flex gap-3 px-4 py-3 hover:bg-accent"
          >
            <PostCover cover={post.cover} className="mt-0.5 w-20 self-start" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <PostLink post={post} className="line-clamp-2" />
              <CategoryNames categories={post.categories} />
              <div className="flex items-center justify-between gap-2 type-body-sm">
                <PostState state={post.state} />
                <span className="text-muted-foreground">
                  {showAuthor ? `${post.author.name.split(" ")[0]} · ` : null}
                  {shortDate(post.updatedAt, now)}
                </span>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
