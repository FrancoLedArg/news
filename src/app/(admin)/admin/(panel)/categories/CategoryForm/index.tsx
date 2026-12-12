'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useHookFormAction } from '@next-safe-action/adapter-react-hook-form/hooks'
import { useRouter } from 'next/navigation'
import { type ReactNode, useId } from 'react'
import { Watch } from 'react-hook-form'

import { saveCategoryAction } from '@/actions/categories'
import { AdminForm } from '@/components/admin/AdminForm'
import { AdminPage } from '@/components/admin/AdminPage'
import { Field, Input, Textarea } from '@/components/admin/Field'
import { useLeaveGuard } from '@/components/admin/LeaveGuard'
import { useToast } from '@/components/admin/Toasts'
import { categoryFormInput } from '@/utils/categoryInput'
import { failedMessage } from '@/utils/refused'
import { slugify } from '@/utils/slugify'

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

/** A category's page, or "Nueva categoría" without `category`. `actions` sit before Guardar. */
export function CategoryForm({ category, actions }: { category?: Saved; actions?: ReactNode }) {
  const router = useRouter()
  const formId = useId()
  const title = category?.name ?? 'Nueva categoría'
  const toast = useToast()
  const { form, action, handleSubmitWithAction } = useHookFormAction(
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
          if (category) {
            // The title, the breadcrumb and the old addresses come from the server.
            router.refresh()
            toast({ message: 'Cambios guardados' })
          } else {
            if (data) router.replace(`/categories/${data.id}`)
            toast({ message: 'Categoría creada' })
          }
        },
        onError: ({ error }) => {
          if (error.serverError) toast({ message: error.serverError, tone: 'error' })
          else if (error.thrownError) toast({ message: failedMessage, tone: 'error' })
        },
      },
    },
  )
  useLeaveGuard(form.formState.isDirty)

  return (
    <AdminPage
      title={title}
      crumbs={[{ label: 'Categorías', href: '/categories' }, { label: title }]}
      actions={
        <div className="flex items-center gap-2">
          {actions}
          <button type="submit" form={formId} className="btn" disabled={action.isPending}>
            Guardar
          </button>
        </div>
      }
    >
      <AdminForm
        form={form}
        onSubmit={handleSubmitWithAction}
        id={formId}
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
                <p className={readOnly}>/category/{slugify(name) || category?.slug}</p>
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
                  <li key={old}>/category/{old}</li>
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
    </AdminPage>
  )
}
