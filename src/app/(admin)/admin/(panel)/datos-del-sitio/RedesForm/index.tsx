'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useHookFormAction } from '@next-safe-action/adapter-react-hook-form/hooks'
import type { ReactNode } from 'react'

import { updateSocialLinks } from '@/actions/updateSocialLinks'
import { useLeaveGuard } from '@/components/admin/AdminLink'
import { AdminPage } from '@/components/admin/AdminPage'
import { useToast } from '@/components/admin/Toasts'
import { type SocialLinksForm, socialLinksSchema, socialNetworks } from '@/utils/socialLinks'

/**
 * Datos del sitio (#113 option A): the page with Guardar on top, Redes, then `children` (the read-only readings).
 * The client side because Guardar sits in the page's title row and must know whether a save is running.
 */
export function RedesForm({ links, children }: { links: SocialLinksForm; children: ReactNode }) {
  const toast = useToast()
  const { form, action, handleSubmitWithAction } = useHookFormAction(
    updateSocialLinks,
    zodResolver(socialLinksSchema),
    {
      formProps: { defaultValues: links },
      actionProps: {
        onSuccess: ({ data }) => {
          form.reset(data)
          toast({ message: 'Cambios guardados.' })
        },
        onError: ({ error }) => {
          if (error.serverError) toast({ message: error.serverError, tone: 'error' })
        },
      },
    },
  )
  const { errors, isDirty } = form.formState
  useLeaveGuard(isDirty)

  return (
    <AdminPage
      title="Datos del sitio"
      crumbs={[{ label: 'Datos del sitio' }]}
      actions={
        <button type="submit" form="redes" className="btn" disabled={action.isPending}>
          Guardar
        </button>
      }
    >
      <div className="grid max-w-[760px] gap-[22px]">
        <form
          id="redes"
          onSubmit={handleSubmitWithAction}
          noValidate
          className="grid gap-[22px]"
          aria-labelledby="redes-title"
        >
          <h2 id="redes-title" className="text-[17px] font-semibold">
            Redes
          </h2>
          <p className="text-[12.5px] leading-[1.45] text-muted">
            Aparecen en el pie del sitio. Cada campo acepta solo un enlace de esa red. Al guardar,
            el sitio se actualiza enseguida.
          </p>
          {(Object.keys(socialNetworks) as (keyof SocialLinksForm)[]).map((network) => {
            const { label, domains } = socialNetworks[network]
            const error = errors[network]?.message
            const help = error ?? (form.watch(network) ? null : 'Vacío: no aparece en el sitio.')
            return (
              <div key={network} className="grid gap-[7px]">
                <label htmlFor={network} className="text-[13px] font-semibold">
                  {label}
                </label>
                <input
                  id={network}
                  type="url"
                  inputMode="url"
                  autoComplete="off"
                  placeholder={`https://www.${domains[0]}/…`}
                  aria-invalid={Boolean(error)}
                  aria-describedby={help ? `${network}-help` : undefined}
                  className={`field ${error ? 'border-hot-fg' : ''}`}
                  {...form.register(network)}
                />
                {help && (
                  <span
                    id={`${network}-help`}
                    className={`text-[12.5px] ${error ? 'font-semibold text-hot-fg' : 'text-muted'}`}
                  >
                    {help}
                  </span>
                )}
              </div>
            )
          })}
        </form>
        <hr className="my-1.5 border-line" />
        {children}
      </div>
    </AdminPage>
  )
}
