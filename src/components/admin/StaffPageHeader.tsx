'use client'

import { formatTimeToNow, Link, useConfig, useDocumentInfo, useTranslation } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'

/** "← Volver a Staff" above a person's name (#152). The list shares this slot, so it shows only inside a document. */
export function StaffBackLink() {
  const { collectionSlug } = useDocumentInfo()
  const { config } = useConfig()
  if (!collectionSlug) return null
  return (
    <Link
      className="staff-back"
      href={formatAdminURL({
        adminRoute: config.routes.admin,
        path: `/collections/${collectionSlug}`,
      })}
    >
      ← Volver a Staff
    </Link>
  )
}

/** Payload's "Última modificación" as "Modificado hace …", from the same saved document (#152). None on a new person. */
export function StaffModified() {
  const { data } = useDocumentInfo()
  const { i18n } = useTranslation()
  if (!data?.updatedAt) return null
  return (
    <p className="staff-modified">
      Modificado hace {formatTimeToNow({ date: data.updatedAt, i18n })}
    </p>
  )
}
