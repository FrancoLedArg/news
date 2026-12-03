import { getTranslation } from '@payloadcms/translations'
import { Button } from '@payloadcms/ui'
import type { ListViewServerPropsOnly, ViewDescriptionServerProps } from 'payload'
import { formatAdminURL } from 'payload/shared'

import { StaffBackLink } from './StaffPageHeader'

type Props = ViewDescriptionServerProps & Partial<Pick<ListViewServerPropsOnly, 'collectionConfig'>>

/** The Staff list's line under the title, plus "Nuevo Staff"; custom.scss lifts the button onto the title's line (#154). */
export function StaffListDescription({ collectionConfig, description, i18n, payload }: Props) {
  // Payload also renders this slot on a person's page, which gets the way back instead (#152, #155); only the list
  // passes collectionConfig.
  if (!collectionConfig) return <StaffBackLink />
  const newPerson = formatAdminURL({
    adminRoute: payload.config.routes.admin,
    path: `/collections/${collectionConfig.slug}/create`,
  })
  return (
    <div className="staff-list-description">
      <div className="custom-view-description">{getTranslation(description ?? '', i18n)}</div>
      <Button
        className="staff-list-description__new"
        el="link"
        to={newPerson}
        buttonStyle="primary"
        icon="plus"
        iconPosition="left"
        margin={false}
      >
        Nuevo Staff
      </Button>
    </div>
  )
}
