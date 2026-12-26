---
name: nuqs
description: nuqs's documented page for each way of reading or writing the URL's search params. Use when writing or reviewing a page or control that keeps state in the URL, such as a search, filters, an order or pages.
---

# nuqs

Every read or write of a search param follows a page of nuqs's docs, written as the page's example writes it. The pinned version is in `docs/libraries.md`'s table, and its git tag has the docs of that version.

## Steps

1. Split the work into its params: who reads each one, who writes it, and what a valid value is.
2. Find each part's page in **Cases**.
3. Read the whole page, never a search snippet: `curl -s https://raw.githubusercontent.com/47ng/nuqs/v<version>/packages/docs/content/docs/<path>.mdx`.
4. Write the part as the page's example does. Name the page in the design.

Done when every part names its page. A part no page shows is raised with Franco before it is written.

The review does the same from the diff: it names the page each part follows, and reports a part that follows none, or that differs from its page.

## The example to copy

The posts list. `src/utils/listSearchParams.ts` defines the params every list has, and `posts/_utils/searchParams.ts` adds the posts' filters and the loader the page reads. `SearchField` and `OrderMenu` each write their own param; `PostOrder` gives `OrderMenu` the list's `order` definition; `CategoryOrder` gives its own, from `categories/_utils/searchParams.ts`, because that list has one more order. `PostFilters` writes the filters and hands plain values to the controls inside it.

## Cases

| Case | Page |
| --- | --- |
| The params of a list, defined once for the page and its controls | `server-side`, "Loaders": an object of parsers, imported from `nuqs/server` |
| A page reading its params | `server-side`, "Loaders": `createLoader` |
| What counts as a valid value | `parsers/making-your-own`: `createParser`, whose `parse` runs a zod schema and gives `null` when it fails. The built-in number and text parsers accept any number or text |
| One value of a fixed list | `parsers/built-in`, "Literals" |
| Several values, the param repeated | `parsers/built-in`, "Native Arrays" |
| A control that writes its param | `batching`, "useQueryStates", with `page: null` in the same call, so the list goes back to its first page. Controls that share one component also share one function that writes their param and clears `page`, as `PostFilters` does ("Multiple updates") |
| Clearing several params | `batching`, the tip under "Options": pass `null` to the setter |
| A search that waits while someone types | `options`, "Debounce": on the call that writes the search; at once when the field is emptied or Enter is pressed. `page: null` goes in a call of its own, not debounced, because each debounced param has its own timer |
| What a server-rendered part shows, such as the page marked in the pagination | A prop from the page. A nuqs hook changes at once, before the rows do |
| A default value written in the URL or left out | `options`, "Clear on default": left out, unless `clearOnDefault: false` |
| A change Back undoes | `options`, "History" |
| A link that changes a param | `utilities`, "Base parameter": `createSerializer` over the current URL |
| The library's setup | `adapters`, "App router"; options for every param, `options`, "Global defaults override" |
| The Suspense boundary the hooks need | `troubleshooting`; the segment's `loading.tsx` is the boundary |
| A box someone types in, drawn by the server | React, `useSyncExternalStore`, "Adding support for server rendering": `disabled` until hydration, as `SearchField` is, because what is typed before is lost |

## What the pages don't warn about loudly

- A parser holds functions, so a Server Component can't pass it to a control: the control imports the definition.
- Two hooks on one param use the same parser, or one overwrites the other's value (`troubleshooting`, "Different parsers on the same key").
- `shallow: false`, which makes the server answer a change, is set once for the admin, in the adapter of its layout. The site has no adapter: nuqs's hooks fail there until it gets one.
