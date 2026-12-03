'use client'

import { formatTimeToNow, useDocumentInfo, useTranslation } from '@payloadcms/ui'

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
