# How Drizzle 1.0 documents its queries

Checked on 2026-12-21 for `drizzle-orm` 1.0.0-rc.6, the version we pin. The source is Drizzle's own docs (`drizzle-team/drizzle-orm-docs`, commit `db7f140` of 2026-12-20, the PostgreSQL pages), and the types of the installed package where the docs say nothing. Pages are named by their address: `rqb` is https://orm.drizzle.team/docs/rqb.

The docs are written for 1.0, with leftovers from 0.x. Ignore `drizzle({ schema })` (still in `transactions` and the pagination guides), `relations()` and the `casing` option: 1.0 removed them (`v0-v1-changes`).

## Summary

- **Related rows: relational queries** (`db.query`). They exist to avoid "multiple joins and complex data mappings" (`rqb`), and always send one SQL query (`data-querying`).
- **Counts: `db.$count`**, which the docs recommend over a hand-written count (`select`, "Aggregations").
- **Totals and grouped results: the SQL-style builder.** Relational queries have no `GROUP BY`; the docs send grouped results to it (`rqb`, "Include custom fields").
- **One filter for a list's rows and its count: one object.** `db.query` takes it for the rows, and again for the IDs of every match, whose `length` is the count. `db.$count` only filters with SQL, so sharing an object with it would need a second copy of the filter. With 20,000 posts, reading the IDs took 3.3 ms and `$count` 1.1 ms (measured here).

## Relational queries

| For                                   | How                                                                                                                                    | Page                                                                             |
| ------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| Declaring relations                   | One `defineRelations(schema, (r) => …)`, passed to `drizzle({ relations })`. Generated or separate parts are spread after the main one | `relations`, "Relations Parts"                                                   |
| A related row that always exists      | `optional: false`, which takes `null` out of the type. It checks nothing in the database                                               | `relations`, "one()"                                                             |
| Two relations between the same tables | `alias` on both ends                                                                                                                   | `relations`, "Disambiguating relations"                                          |
| Many-to-many                          | `r.many.x({ from: ….through(…), to: ….through(…) })`: the query skips the link table                                                   | `relations`, "Many-to-many"                                                      |
| One row, or many                      | `findFirst` (adds `limit 1`), `findMany`                                                                                               | `rqb`, "Find first", "Find many"                                                 |
| Its related rows                      | `with`, nested as deep as needed, each level with its own `columns`, `where`, `orderBy`, `limit` and `offset`                          | `rqb`, "Include relations"                                                       |
| Only some columns                     | `columns: { name: true }`                                                                                                              | `rqb`, "Partial fields select"                                                   |
| A computed field                      | `extras: { x: (t) => sql<T>…`                                                                                                          | `rqb`, "Include custom fields"                                                   |
| How many related rows                 | `extras: { n: (t) => db.$count(posts, eq(posts.authorId, t.id)) }`                                                                     | `rqb`, "Include subqueries"                                                      |
| Filters on its columns                | An object: `where: { id, title: { ilike: "…" } }`, with `AND`, `OR` and `NOT`                                                          | `rqb`, "Select filters"                                                          |
| Filters an object can't say           | `where: { RAW: (t) => sql… }`                                                                                                          | `rqb`, "Select filters"                                                          |
| Filters on a relation                 | `where: { categories: { id: { in: ids } } }`; `true` asks for at least one related row, `false` for none                               | `rqb`, "Relations Filters"; `relations-v1-v2`, "Check whether a relation exists" |
| Order                                 | `orderBy: { id: "desc" }`, or `(t) => sql…` for what an object can't say. It also works inside `with`                                  | `rqb`, "Order By"                                                                |
| Order by related rows                 | `orderBy: { author: { name: "asc" } }`, `orderBy: { posts: "desc(count)" }`                                                            | `relations-v1-v2`, "Order by related rows"                                       |

Two rules that break queries when forgotten:

- `RAW`, `orderBy` and `extras` use the table their callback receives, never the imported one: the query gives each table an alias (`rqb`, "Important").
- An `undefined` in an object filter throws. Leave the key out (`...(q && { … })`), or pass `EmptyFilter` when no filter is really meant (`relations-v1-v2`, "Handle optional filters explicitly"). A filter that decides what someone may see never takes `EmptyFilter`.

## The SQL-style builder

| For                                       | How                                                                                                                                              | Page                                                            |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Rows of one table                         | `db.select({ … }).from(x)`                                                                                                                       | `select`, "Partial select"                                      |
| Counting rows                             | `db.$count(table, filter)`                                                                                                                       | `select`, "$count"                                              |
| Sums, averages, grouped results           | `sum()`, `avg()`, `count()` with `.groupBy()` and `.having()`                                                                                    | `select`, "Aggregations", "Aggregations helpers"                |
| Joins                                     | `.leftJoin(…)`, `.innerJoin(…)`. A joined list comes back as flat rows that our code would have to group, which is what relational queries avoid | `joins`, "Aggregating results"                                  |
| Optional filters                          | `and(q ? ilike(…) : undefined, …)`: here `undefined` is skipped                                                                                  | `guides/conditional-filters-in-query`                           |
| A condition used in several places        | A function that takes the column and returns `sql`                                                                                               | `guides/conditional-filters-in-query`, "custom filter operator" |
| Subqueries                                | `.as("name")` to select from one; `inArray(x.id, db.select(…))` or `exists(…)` in a filter                                                       | `select`, "Select from subquery"; `operators`, "exists"         |
| A function that adds clauses to any query | `.$dynamic()`. Only for shared functions that receive a query, which we don't write                                                              | `dynamic-query-building`                                        |

## Search without accents

A generated column holds the text as `slugify` writes it, and the filter stays an object: `{ searchTitle: { like: … } }` (`generated-columns`). PostgreSQL fills the column on every write. Its expression accepts only immutable functions, so `normalize` works and `unaccent` does not.

## Pages of a list

`limit` and `offset: (page - 1) * perPage`, in both styles. The order must end in a unique column, such as the ID, or a row can repeat or go missing between pages (`guides/limit-offset-pagination`). Cursors (`guides/cursor-based-pagination`) are faster far into a long list but can't jump to a page number.

## Writes and transactions

| For                                 | How                                                                                         | Page                                               |
| ----------------------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Several writes that must all happen | `db.transaction(async (tx) => …)`; anything thrown inside undoes them. `tx.query` works too | `transactions`                                     |
| What a write touched                | `.returning({ id: x.id })`                                                                  | `insert`, `update`, `delete`, "Returning"          |
| Insert unless it is there           | `.onConflictDoNothing({ target })`                                                          | `insert`, "On conflict do nothing"                 |
| Insert or update                    | `.onConflictDoUpdate({ target, set })`                                                      | `insert`, "On conflict do update"; `guides/upsert` |

**Row locks have no page.** `.for("update")` is a method of the SQL-style builder, documented only by the comment on its type (`node_modules/drizzle-orm/pg-core/query-builders/select.d.ts`), which points to PostgreSQL's "FOR UPDATE". Relational queries have no locks, so a row that is read to be changed safely is read with the builder.

## The `sql` operator

It writes what the APIs above can't (`sql`): a collation, `nulls last`. Values put in `${}` travel as parameters, so they are safe; `sql.raw()` escapes nothing and never receives outside data. `sql<T>` only tells TypeScript the type; `.mapWith()` converts the value when the query runs.

## Migrations

| For                                                                     | Page                                                                 |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Moving from 0.x: `drizzle-kit up`, one folder per migration, no journal | `upgrade-v1`                                                         |
| Everything that changed                                                 | `v0-v1-changes`; since rc.5 also `latest-releases/drizzle-orm-v1rc6` |
| snake_case names: `snakeCase.table()`                                   | `sql-schema-declaration`, "Camel and Snake casing"                   |
| `generate`, `migrate`, `check`                                          | `drizzle-kit-generate`, `drizzle-kit-migrate`, `drizzle-kit-check`   |

`drizzle-kit` also ships an agent skill of its own, also named `drizzle`, at `node_modules/drizzle-kit/skills/drizzle/`. It covers migrations and says nothing about how to write queries.

## Better Auth

Its docs ("Drizzle ORM Adapter", "Drizzle Relations v2") use `drizzleAdapter` from `@better-auth/drizzle-adapter/relations-v2` and merge its relations after ours: `relations: { ...relations, ...authRelations }`. Tried here: importing that adapter is what makes its CLI write `defineRelationsPart`. The CLI loads the old generated file first, so a file that still calls `relations()` has to lose that part before the first run. The merge replaces whole tables, so relations of ours on `user`, `session` or `account` would be lost without an error: we declare none.
