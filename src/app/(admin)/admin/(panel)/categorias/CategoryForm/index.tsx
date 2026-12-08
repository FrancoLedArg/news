'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useHookFormAction } from '@next-safe-action/adapter-react-hook-form/hooks'
import { useRouter } from 'next/navigation'

import { saveCategoryAction } from '@/actions/categories'
import { useLeaveGuard } from '@/components/admin/AdminLink'
import { useToast } from '@/components/admin/Toasts'
import { categoryFormInput } from '@/utils/categoryInput'
import { slugify } from '@/utils/slugify'

/** The form's id: Guardar sits in the page's title row (AdminPage actions), outside the form. */
export const categoryFormId = 'category-form'

type Saved = {
  id: number
  name: string
  description: string | null
  slug: string
  oldSlugs: string[]
  posts: number
}

const label = 'text-[13px] font-semibold'
const help = 'flex justify-between gap-3 text-[12.5px] text-muted'
const readOnly =
  'rounded-ui border border-line bg-chip/60 px-3 py-2 font-mono text-[13px] break-all text-muted'

/**
 * The category form (#110, `forms-2` fields in the look-A board): Nombre and Descripción on the left; Dirección,
 * Direcciones anteriores and Notas on the right. Without `category` it is "Nueva categoría".
 */
export function CategoryForm({ category }: { category?: Saved }) {
  const router = useRouter()
  const toast = useToast()
  const { form, handleSubmitWithAction } = useHookFormAction(
    saveCategoryAction,
    zodResolver(categoryFormInput),
    {
      formProps: {
        defaultValues: {
          id: category?.id,
          name: category?.name ?? '',
          description: category?.description ?? '',
        },
      },
      actionProps: {
        onSuccess: ({ data, input }) => {
          form.reset(input)
          if (!category) {
            toast({ message: 'Categoría creada' })
            if (data) router.replace(`/categorias/${data.id}`)
            return
          }
          toast({ message: 'Cambios guardados' })
          // The title, the breadcrumb and the old addresses come from the server.
          router.refresh()
        },
        onError: ({ error }) => {
          const message = error.serverError ?? error.validationErrors?._errors?.[0]
          if (message) toast({ message, tone: 'error' })
        },
      },
    },
  )
  const { errors, isDirty, isSubmitting } = form.formState
  useLeaveGuard(isDirty)

  const name = form.watch('name')
  const description = form.watch('description') ?? ''
  const slug = slugify(name) || category?.slug

  return (
    <form
      id={categoryFormId}
      noValidate
      onSubmit={(event) => {
        if (isSubmitting) return event.preventDefault()
        void handleSubmitWithAction(event)
      }}
      className="-mx-4 grid border-t border-line lg:-mx-7 lg:grid-cols-[minmax(0,1fr)_300px]"
    >
      <div className="grid content-start gap-[22px] px-4 py-6 lg:px-7 lg:py-7">
        <div className="grid gap-[7px]">
          <label htmlFor="category-name" className={label}>
            Nombre{' '}
            <i aria-hidden="true" className="text-hot-fg not-italic">
              *
            </i>
          </label>
          <input
            id="category-name"
            className="field"
            autoComplete="off"
            aria-invalid={errors.name ? true : undefined}
            aria-describedby={errors.name ? 'category-name-error' : undefined}
            {...form.register('name')}
          />
          {errors.name && (
            <p id="category-name-error" className="text-[13px] text-hot-fg">
              {errors.name.message}
            </p>
          )}
        </div>
        <div className="grid gap-[7px]">
          <label htmlFor="category-description" className={label}>
            Descripción
          </label>
          <textarea
            id="category-description"
            className="field min-h-[84px] resize-y leading-[1.45]"
            maxLength={160}
            placeholder="Opcional. Sale debajo del nombre, en la página de la categoría."
            aria-describedby="category-description-help"
            {...form.register('description')}
          />
          <div id="category-description-help" className={help}>
            <span>Sale debajo del nombre y en Google.</span>
            <span className="whitespace-nowrap tabular-nums">{description.length} / 160</span>
          </div>
          {errors.description && (
            <p className="text-[13px] text-hot-fg">{errors.description.message}</p>
          )}
        </div>
      </div>

      <div className="grid content-start gap-[22px] border-line px-4 py-6 max-lg:border-t lg:border-l lg:px-6 lg:py-7">
        <div className="grid gap-[7px]">
          <span className={label}>Dirección</span>
          <p className={readOnly}>/categoria/{slug}</p>
          <p className={help}>
            {category
              ? 'Cambia sola con el nombre. La anterior sigue funcionando.'
              : 'Cambia sola con el nombre.'}
          </p>
        </div>
        {category && category.oldSlugs.length > 0 && (
          <div className="grid gap-[7px]">
            <span className={label}>Direcciones anteriores</span>
            <ul className="grid gap-1 font-mono text-[12.5px] break-all text-muted">
              {category.oldSlugs.map((old) => (
                <li key={old}>/categoria/{old}</li>
              ))}
            </ul>
          </div>
        )}
        {category && (
          <div className="grid gap-[7px]">
            <span className={label}>Notas</span>
            <p>{category.posts.toLocaleString('es-AR')}</p>
          </div>
        )}
      </div>
    </form>
  )
}
