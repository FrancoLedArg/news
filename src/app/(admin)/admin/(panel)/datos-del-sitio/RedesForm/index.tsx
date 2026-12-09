'use client'

import type { ReactNode } from 'react'
import { useWatch } from 'react-hook-form'

import { updateSocialLinks } from '@/actions/updateSocialLinks'
import { AdminForm } from '@/components/admin/AdminForm'
import { AdminPage } from '@/components/admin/AdminPage'
import { Field, Input } from '@/components/admin/Field'
import { useAdminForm } from '@/hooks/useAdminForm'
import { type SocialLinksForm, socialLinksSchema, socialNetworks } from '@/utils/socialLinks'

/**
 * Datos del sitio (#113 option A): the page with Guardar on top, Redes, then `children` (the read-only readings).
 * The client side because Guardar sits in the page's title row and must know whether a save is running.
 */
export function RedesForm({ links, children }: { links: SocialLinksForm; children: ReactNode }) {
  const { form, action, handleSubmitWithAction } = useAdminForm(
    updateSocialLinks,
    socialLinksSchema,
    { defaultValues: links, onSaved: () => 'Cambios guardados.' },
  )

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
        <AdminForm
          form={form}
          onSubmit={handleSubmitWithAction}
          id="redes"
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
          {(Object.keys(socialNetworks) as (keyof SocialLinksForm)[]).map((network) => (
            <NetworkField key={network} network={network} />
          ))}
        </AdminForm>
        <hr className="my-1.5 border-line" />
        {children}
      </div>
    </AdminPage>
  )
}

/** One network's link; empty, it says it won't show on the site. */
function NetworkField({ network }: { network: keyof SocialLinksForm }) {
  const { label, domains } = socialNetworks[network]
  const value = useWatch<SocialLinksForm>({ name: network })
  return (
    <Field name={network} label={label} help={value ? null : 'Vacío: no aparece en el sitio.'}>
      <Input
        type="url"
        inputMode="url"
        autoComplete="off"
        placeholder={`https://www.${domains[0]}/…`}
      />
    </Field>
  )
}
