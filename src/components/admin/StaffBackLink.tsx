'use client'

import { Link, useConfig, useDocumentInfo } from '@payloadcms/ui'
import { formatAdminURL } from 'payload/shared'

/** "← Volver a Staff" above a person's name (#152), from the description slot (StaffListDescription). */
export function StaffBackLink() {
  const { collectionSlug } = useDocumentInfo()
  const { config } = useConfig()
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
