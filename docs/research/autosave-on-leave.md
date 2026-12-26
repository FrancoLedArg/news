# The posts' autosave, and what happens on leaving the page

Checked on 2026-12-21 for `next` 16.5.1, `react` 19.3.1, `next-safe-action` 8.7.4, `react-hook-form` 7.93.0 and `use-debounce` 10.1.1; brought up to date on 2026-12-25 with React Hook Form's page `advanced-usage/autosave`, published the day before. **Measured** marks what no doc says.

## Why a route handler and not a server action

Next sends a server action to the page on screen (`guides/server-actions.md`, "Security"), so a save sent after leaving goes to another page. A fixed address doesn't depend on the page: `PATCH /api/posts/[id]`, called with `fetch`. Payload (a CMS on Next's App Router) and Taxonomy (shadcn's example app) save their posts the same way.

It is sent without `keepalive`, whose limit is 64 KiB (MDN, `RequestInit`) while a text can hold 100,000 characters. Closing the tab shows the `beforeunload` warning instead.

## Next to two editors

Read in their source, Gutenberg at `2fcd284` and Ghost at `3df74af`:

- Both save through a plain HTTP address, never two requests at once, and retry or save again when something is new. So does ours.
- Both show the browser's `beforeunload` warning on closing the tab, and neither sends a save there. So does ours.
- Ghost makes a navigation inside the app wait for the save. Ours doesn't: it sends the save and lets the page go.
- Both keep a copy in the browser. Ours doesn't: the form opens with what the database holds (#252, story 43).
- Several people writing one text at once is a separate layer in Gutenberg and a lock in Ghost. Ours has neither: the last save wins (#252).

## How each part is built

- **Follow the values, wait for a pause, save**: React Hook Form, `advanced-usage/autosave`: `subscribe` and a debounce. `use-debounce` gives the wait and its limit ("maxWait")
- **One save at a time, and at most one more waiting, which takes the text on screen when its turn comes**: `advanced-usage/autosave`, "A change during a save". Each waits for the promise of the one before (`docs/useform/handlesubmit`)
- **What was sent is the new starting point**: `advanced-usage/autosave`: `resetDefaultValues(sent)`, `sent` being a deep copy
- **What the server stored otherwise: a photo or a cover that is gone, a deleted category**: `advanced-usage/editing-saved-data`, "When the user and the server change the same field". The route answers with those fields as the form holds them, and the form takes each with `resetField`, unless the person changed it meanwhile: then it goes with the next save
- **A failed save**: `advanced-usage/server-errors`: `setError("root.server")`, with the status as its `type`. Unlike `advanced-usage/autosave`, which waits for the next change, it is retried by itself (#252, story 40)
- **The last words on leaving**: `use-debounce`, `flushOnExit`, only in its types: it runs when Next hides the page. Leaving a field sends what waits too ("Flush method")
- **The handler checks where the request comes from, then the session**: Better Auth, `reference/security`, "Your own routes that call `auth.api`"; Next, `guides/authentication.md`, "Route Handlers"
- **Fresh data after a save, on this page or on the one opened since**: Next, `use-router.md`, `router.refresh()`
- **That refresh never undoes what is being typed**: `advanced-usage/editing-saved-data`: `defaultValues` are read once
- **A link opens the post with what the database holds, unless something was never saved; Back brings the page back as it was left**: Next keeps the form of a page that was left (`guides/preserving-ui-state.md`). `bfcacheId` (`use-router.md`) changes only when a link opens the page anew; then `reset(values)`
- **Another person on the same browser gets a form of their own**: `guides/preserving-ui-state.md`, "State and authentication": a `key` with their ID. The route also refuses a save whose writer is not the one logged in
- **Publicar, Descartar and Eliminar, which must not overtake a save**: They wait in the same queue; saves asked for after the click wait for them. No page shows actions beside an autosave. When the page was left meanwhile they are not sent, and a toast says so
- **Nothing is written while Descartar or Eliminar run**: MDN, `inert`, which also covers Lexical's text. After Eliminar it lasts until Next hides the page
- **An action that hangs**: No page. The wait ends after 30 s as a failure, so the next saves can go; a late answer is still followed, with its notice
- **Deshacer after Eliminar, on whatever page the toast is over**: A server action called by a provider in the `(frame)` layout, so it is part of every admin page (`getting-started/layouts-and-pages.md`: a layout stays on navigation)
- **Deshacer after Descartar**: `docs/useform/reset`, `keepDefaultValues`: the text is unsaved again, and the autosave takes it. The toast closes when Next hides the page, whose form saves nothing by then, and at the first change made after Descartar (`docs/useform/subscribe`), which Deshacer would erase
- **Not `useActionState` for the queue**: React: "If there are multiple ongoing Actions, React batches them together". **Measured**: with a save of 3 s on its way, a link did not leave the page until it ended

## Limits

- A save that fails after leaving is retried on opening the post again, by Back or by a link, not before.
- A save answered 404 is not retried by itself. If the post comes back from the Papelera, the text is saved at the next change, or before Publicar, Descartar or Eliminar.
- Next keeps the last 3 pages. A post left with a failed save and opened again after more pages than that shows what the database holds.
- The `beforeunload` warning works while the page is on screen. Closing the tab right after leaving the page can cut its last save without a warning.
- A save that timed out in the browser after 30 s and still reaches the server after Descartar brings the discarded edit back. The full fix is a revision number on the post, a new column.
- A Descartar that answers after its 30 s takes what was typed since the failure notice off the screen; its Deshacer brings that back. When some of it was already saved, the database keeps it, and the post says Con cambios.
- A post unpublished on its writing page, gone back to with Back, and published again: the link to its summary goes to the writing page once more, and works the next time. Next keeps the hidden summary with the redirect it answered with while the post was a draft. Despublicar on the summary itself leaves with `router.replace` (`getting-started/mutating-data.md`, "Redirect after a mutation"), so it doesn't happen there.
- Next runs server actions one at a time, so one queued behind another, or behind a navigation, may be posted to the next page. It fails there and says so.
- Each save sends the whole post, so with the same post open in two tabs the last save wins (#252).
