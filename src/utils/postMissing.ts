// What publishing a post needs, in the form's order (#106). The optional fields never show up here.
const required = [
  { path: 'categories', label: 'Categorías' },
  { path: 'title', label: 'Título' },
  { path: 'summary', label: 'Bajada' },
  { path: 'coverImage', label: 'Imagen principal' },
] as const

export type RequiredPath = (typeof required)[number]['path']

/** The "Falta" box: the required fields still empty, empty strings and empty lists included. */
export function missingToPublish(values: Partial<Record<RequiredPath, unknown>>) {
  return required.filter(({ path }) => {
    const value = values[path]
    return Array.isArray(value) ? value.length === 0 : !value
  })
}
