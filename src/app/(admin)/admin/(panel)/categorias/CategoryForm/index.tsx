'use client'

import { useRouter } from 'next/navigation'
import { Watch } from 'react-hook-form'

import { saveCategoryAction } from '@/actions/categories'
import { AdminForm } from '@/components/admin/AdminForm'
import { Field, Input, Textarea } from '@/components/admin/Field'
import { useAdminForm } from '@/hooks/useAdminForm'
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
const help = 'text-[12.5px] text-muted'
const readOnly =
  'rounded-ui border border-line bg-chip/60 px-3 py-2 font-mono text-[13px] break-all text-muted'

/**
 * The category form (#110, `forms-2` fields in the look-A board): Nombre and Descripción on the left; Dirección,
 * Direcciones anteriores and Notas on the right. Without `category` it is "Nueva categoría".
 */
export function CategoryForm({ category }: { category?: Saved }) {
  const router = useRouter()
  const { form, handleSubmitWithAction } = useAdminForm(saveCategoryAction, categoryFormInput, {
    defaultValues: {
      id: category?.id,
      name: category?.name ?? '',
      description: category?.description ?? '',
    },
    onSaved: (data) => {
      if (!category) {
        if (data) router.replace(`/categorias/${data.id}`)
        return 'Categoría creada'
      }
      // The title, the breadcrumb and the old addresses come from the server.
      router.refresh()
      return 'Cambios guardados'
    },
  })

  return (
    <AdminForm
      form={form}
      onSubmit={handleSubmitWithAction}
      id={categoryFormId}
      className="-mx-4 grid border-t border-line lg:-mx-7 lg:grid-cols-[minmax(0,1fr)_300px]"
    >
      <div className="grid content-start gap-[22px] px-4 py-6 lg:px-7 lg:py-7">
        <Field name="name" label="Nombre" required>
          <Input autoComplete="off" />
        </Field>
        <Field
          name="description"
          label="Descripción"
          help="Sale debajo del nombre y en Google."
          max={160}
        >
          <Textarea
            className="min-h-[84px] resize-y leading-[1.45]"
            placeholder="Opcional. Sale debajo del nombre, en la página de la categoría."
          />
        </Field>
      </div>

      <div className="grid content-start gap-[22px] border-line px-4 py-6 max-lg:border-t lg:border-l lg:px-6 lg:py-7">
        <div className="grid gap-[7px]">
          <span className={label}>Dirección</span>
          <Watch
            control={form.control}
            names="name"
            render={(name: string) => (
              <p className={readOnly}>/categoria/{slugify(name) || category?.slug}</p>
            )}
          />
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
    </AdminForm>
  )
}
