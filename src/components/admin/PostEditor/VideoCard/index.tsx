'use client'

import { $create, DecoratorNode, type NodeKey, nodeSchema, stringValue, withField } from 'lexical'
import type { ReactNode } from 'react'

import { embedNetwork } from '@/utils/links'
import { missing } from '@/utils/postBody'

import { CardField, CardFrame, cardDOM, useCardField } from '../Card'
import { embedLink } from './embedLink'

const schema = nodeSchema<VideoCardNode>()({
  url: withField(stringValue(), { field: '__url' }),
})

/**
 * Video o red social (#121 3A): saved as `{ type: 'embed', url }` (#169). The editor shows only the link, the
 * network's name and Ver; the real video shows in Vista previa. Publicar needs a YouTube, Instagram, X or Facebook link.
 */
export class VideoCardNode extends DecoratorNode<ReactNode> {
  __url = ''

  $config() {
    return this.config('embed', { extends: DecoratorNode, json: schema })
  }
  createDOM() {
    return cardDOM()
  }
  updateDOM() {
    return false
  }
  isInline() {
    return false
  }
  decorate() {
    return <VideoCard nodeKey={this.__key} url={this.__url} />
  }
}

export const $createVideoCardNode = () => $create(VideoCardNode)

function VideoCard({ nodeKey, url }: { nodeKey: NodeKey; url: string }) {
  const set = useCardField(nodeKey)
  const network = embedNetwork(url)
  return (
    <CardFrame
      nodeKey={nodeKey}
      name="Video o red social"
      extra={
        network && (
          <>
            <span className="text-muted">{network}</span>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer"
              className="ms-auto rounded-[6px] border border-line px-[9px] py-1 font-semibold hover:bg-chip"
            >
              Ver
            </a>
          </>
        )
      }
    >
      <CardField
        label="Enlace"
        value={url}
        placeholder="https://www.youtube.com/watch?v=…"
        onChange={(typed) => set('__url', embedLink(typed))}
        required
        error={!network && missing.embed}
      />
    </CardFrame>
  )
}
