---
name: drizzle
description: Drizzle's documented page for each kind of query, relation and migration. Use when writing or reviewing code that reads or writes the database, or that changes its schema.
---

# Drizzle

Every query follows a page of Drizzle's docs, written as the page's example writes it. The pinned version, a 1.0 release candidate, is in `docs/libraries.md`'s table. Some pages still show 0.x: `relations()`, `drizzle({ schema })` and the `casing` option are now `defineRelations()`, `drizzle({ relations })` and `snakeCase.table()`.

## Steps

1. Split the work into its queries: what each one reads, counts or writes.
2. Find each one's page in **Cases**.
3. Read the whole page, never a search snippet: `curl -s https://raw.githubusercontent.com/drizzle-team/drizzle-orm-docs/main/src/content/docs/<path>.mdx`.
4. Write the query as the page's example does. Name the page in the design.

Done when every query names its page. A query no page shows is raised with Franco before it is written.

The review does the same from the diff: it names the page each query follows, and reports a query that follows none, or that differs from its page.

## The example to copy

`getPostsList` in `src/data/posts.ts`: the permission first, one `matching` object, then one block of queries. `getCategoriesList` beside it is the same shape with less.

## Cases

**Reads**: every one goes through `db.query`, also when the rows have nothing related.

| Case | Page |
| --- | --- |
| One thing, or a list's rows, with its related things | `pg/rqb`: `findFirst` or `findMany`, with `columns` and `with` |
| A computed field | `pg/rqb`, "Include custom fields": `extras` |
| A filter | `pg/rqb`, "Select filters": an object. `RAW` only for what neither an object nor a generated column can say |
| A filter on related rows | `pg/rqb`, "Relations Filters" |
| A filter that is there only when asked for | `pg/relations-v1-v2`, "Handle optional filters explicitly": leave the key out, `...(q && { … })` |
| How many rows of a list match | `pg/rqb`, "Select filters": pass the rows' filter object to a `findMany` of only the IDs, and read its `length`. `db.$count` filters only with SQL, so it would need a second copy of the filter |
| How many rows a table has, or a count of related rows in `extras` | `pg/select`, "$count" |
| Text searched without accents or symbols | `pg/generated-columns`: a column with the text as `slugify` writes it, filtered with `like` |
| Order | `pg/rqb`, "Order By"; by a related row's column, `pg/relations-v1-v2`, "Order by related rows" |
| Names from A to Z | `pg/rqb`, "Order By", the callback form: `alphabetical` in `src/utils/`, because the database's own order puts accents after the Z |
| Pages of a list | `guides/limit-offset-pagination`: the order ends in a unique column |
| Sums, averages, grouped totals | `pg/select`, "Aggregations" and "Aggregations helpers": the SQL-style builder, which relational queries can't replace |

**Writes**

| Case | Page |
| --- | --- |
| Insert, update, delete, and what they touched | `pg/insert`, `pg/update`, `pg/delete` ("Returning") |
| Several writes that must all happen | `pg/transactions` |
| A row read to be changed safely | No page: the SQL-style builder's `.for("update")` inside a transaction, as `updateCategory` does |
| SQL that Drizzle has no function for | `pg/sql`: outside data goes in `${}`, which sends it as a parameter |

**Schema**

| Case | Page |
| --- | --- |
| A table | `pg/sql-schema-declaration`, "Camel and Snake casing" |
| A relation | `pg/relations`; many-to-many with `through` |
| A migration | `pg/drizzle-kit-generate`. For a rename, a data loss or a conflict between branches, `node_modules/drizzle-kit/skills/drizzle/SKILL.md`, which ships with the pinned version |

## What the pages don't warn about loudly

- `RAW`, `orderBy` and `extras` use the table their callback receives: the query gives each table an alias, so the imported one points at nothing.
- An `undefined` in an object filter throws. `EmptyFilter` means "no filter", so a filter that decides what someone may see is always a real condition.
- In an object made of spreads, a later key replaces an earlier one. The filter that decides what someone may see goes first, and a later spread that sets the same key is only for those it doesn't limit.
- drizzle-kit rc.6 leaves `NOT NULL` out of the SQL when it adds a generated column: add it to `migration.sql` by hand.
