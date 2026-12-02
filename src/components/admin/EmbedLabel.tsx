'use client'

import { Button, Pill, useFormFields } from '@payloadcms/ui'

import { embedNetwork } from '@/lib/links'

/** The "Video o red social" block's header in the editor: the network's name and a "Ver" link (#121). */
export function EmbedLabel() {
  const url = useFormFields(([fields]) => fields.url?.value)
  const network = typeof url === 'string' ? embedNetwork(url) : undefined
  return (
    <div className="embed-label">
      <Pill pillStyle="white" size="small">
        Video o red social
      </Pill>
      {network && (
        <>
          <span className="embed-label__network">{network}</span>
          <Button
            buttonStyle="secondary"
            el="anchor"
            margin={false}
            newTab
            size="xsmall"
            url={url as string}
          >
            Ver
          </Button>
        </>
      )}
    </div>
  )
}
