---
name: react-hook-form
description: React Hook Form's documented page for each part of a form, and an index of every docs page. Use when building or reviewing a form: its fields, steps, requests and their pending state, server errors, custom controls, lists of fields.
---

# React Hook Form

Every part of a form follows a page of React Hook Form's docs, written as the page's example writes it. The pinned version is in `docs/libraries.md`'s table; the docs' `master` branch documents that 7.x line. The v8 beta has its own migration page: ignore it.

## Steps

1. Split the form into its parts: the fields, each step, each request with its pending state, its errors.
2. Find each part's page in **Cases**. A part that is not there: scan the **Page index**.
3. Read the whole page, never a search snippet: `curl -s https://raw.githubusercontent.com/react-hook-form/documentation/master/src/content/<path>.mdx`.
4. Write the part as the page's example does: the same hooks and APIs, in the same roles. Name the page in the design.

Done when every part names its page. A part no page shows is raised with Franco before it is written: combining APIs into a pattern no page shows is the mistake this skill exists to stop.

The review does the same from the diff: it names the page each part follows, and reports a part that follows none, or that differs from its page.

## Cases

| Case                                                                                  | Page                                                                                                                                  |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| A form that saves through a next-safe-action action                                   | `useHookFormAction`, in the `safe-action-forms` skill                                                                                 |
| A request that is not a next-safe-action action, such as Better Auth's `authClient`   | `advanced-usage/server-actions`: `handleSubmit` validates, `useActionState` runs the request inside `startTransition`, the button reads its `isPending` |
| A file, picked in the form or sent beside it | `advanced-usage/file-uploads`, "What goes where": what the request sends is in the form; the `File`, its progress and its failures are in the component |
| A `fetch` that must not hold back leaving the page, such as an upload or a save to a route handler | `advanced-usage/server-errors`: the request awaited in the submit handler, `isSubmitting`, `root.server`. A pending `useActionState` runs in a transition, and Next's navigation waits for it |
| Several steps                                                                         | `advanced-usage/multi-step-forms`                                                                                                     |
| Parts of a form in child components                                                   | `docs/formprovider`, `docs/useformcontext`                                                                                            |
| A field: label, control, help and error                                               | `advanced-usage/smart-form-component`: a shared component in `src/components/form/` that takes `name`, knows no form and reads `useFormContext`, with shadcn's `Field` parts as its markup |
| A registered field that is in the server's HTML | `defaultValue={get(defaultValues, name)}` from `useFormState`, as `TextField` does (React, `<input>`, "Providing an initial value"): `register` writes the value only in the browser. The fields stay disabled until `formState.isReady`, as in `PostForm` |
| A control with a single use, such as the login code's boxes                           | `docs/usecontroller` |
| Autosave: a form that saves itself while someone writes                               | `advanced-usage/autosave`, and `advanced-usage/editing-saved-data` ("When the user and the server change the same field") for what the server stored otherwise. The posts' `useAutosave` follows both; what it adds, and its limits, are in `docs/research/autosave-on-leave.md` (repo root) |
| A list of fields                                                                      | `docs/usefieldarray`                                                                                                                  |
| Errors the server returns, on a field or on the whole form                            | `advanced-usage/server-errors`                                                                                                        |
| A form where two fields can be refused at once | `docs/useform` (`shouldFocusError: false`) with `docs/useform/trigger`, as `LinkWindow` does: `handleSubmit(save, () => form.trigger(undefined, { shouldFocus: true }))`. The built-in focus runs again on a timer and moves someone already typing to the next wrong field. |
| A zod schema                                                                          | `integrations/zod`                                                                                                                    |
| A form's starting data: the saved record to edit, or empty fields for a new one       | `docs/useform` (`values`). The page passes what the database has, so each opening shows it. |
| Leaving a form's page and opening it again                                            | Next's guide `node_modules/next/dist/docs/app/guides/preserving-ui-state.md`, "Forms, inputs, and state". Next hides the page instead of unmounting it, so the form calls `resetFormAndAction()` in a `useLayoutEffect` cleanup, as `EditCategoryCard` does. |

## Page index

Each `<path>` below goes into the `curl` of step 3. The line after it is the page's own summary.

**Advanced usage**

- `advanced-usage/accessibility`: connect labels, errors, and focus so every user can complete the form.
- `advanced-usage/autosave`: save while the user types, or save each field when it loses focus, without a submit button.
- `advanced-usage/conditional-fields`: show, hide, and validate fields based on other answers.
- `advanced-usage/connect-form`: give deeply nested inputs access to form methods.
- `advanced-usage/controlled-and-uncontrolled`: use native inputs and controlled UI components in the same form.
- `advanced-usage/custom-hook-with-resolver`: write a resolver to plug any validation library into the form.
- `advanced-usage/editing-saved-data`: load a saved record into a form, keep user edits, and save only what changed.
- `advanced-usage/error-messages`: render validation messages consistently, including multiple errors per field.
- `advanced-usage/file-uploads`: upload files as soon as they are chosen, and submit only when they are ready.
- `advanced-usage/formprovider-performance`: keep components under FormProvider from re-rendering on every change.
- `advanced-usage/isolating-subscriptions`: subscribe to values and form state where they are rendered.
- `advanced-usage/multi-step-forms`: collect one typed payload across several steps and validate it on the server.
- `advanced-usage/opaque-types`: treat rich values such as Dayjs or Decimal as single fields in TypeScript.
- `advanced-usage/server-actions`: validate on the client, then submit to a Server Action with useActionState.
- `advanced-usage/server-errors`: map API validation errors onto fields and report failed requests.
- `advanced-usage/smart-form-component`: build Form and field components once, with field names checked against your form type.
- `advanced-usage/testing`: test validation, submission, and errors the way users interact with the form.
- `advanced-usage/transform-and-parse`: convert between input strings and the types your form stores.
- `advanced-usage/virtualized-lists`: keep values and validation for rows that are not mounted.

**Integrations**

- `integrations/nextjs`: validated Next.js forms with the App Router and Server Actions.
- `integrations/react-19`: React 19 form actions with validation, progressive enhancement, and form state.
- `integrations/shadcn-ui`: accessible, type-safe shadcn/ui forms with React Hook Form and Zod.
- `integrations/zod`: type-safe forms with Zod and zodResolver.
- `integrations/resolvers`: every official schema resolver compared.

**API**

- `docs/useform`: the primary hook. Each of its methods has a page at `docs/useform/<method>`: `clearerrors`, `control`, `form`, `formstate`, `geterrors`, `getfieldstate`, `getvalues`, `handlesubmit`, `register`, `reset`, `resetdefaultvalues`, `resetfield`, `seterror`, `setfocus`, `setvalue`, `setvalues`, `subscribe`, `trigger`, `unregister`, `watch`.
- `docs/formprovider`, `docs/useformcontext`: share the form's methods with nested components.
- `docs/usecontroller`: controlled inputs with full form state access.
- `docs/usefieldarray`: lists of fields.
- `docs/usewatch`, `docs/useformstate`: subscribe to values or form state with isolated re-renders.
- `docs/uselens`: scope form context to a nested field path.
- `docs/createFormControl`: form state outside React components.
- `faqs`: common setup, validation, state, performance, and testing questions.
