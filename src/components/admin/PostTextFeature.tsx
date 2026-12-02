'use client'

import type { ToolbarGroupItem } from '@payloadcms/richtext-lexical'
import {
  $createUploadNode,
  createClientFeature,
  INSERT_BLOCK_COMMAND,
  toolbarAddDropdownGroupWithItems,
  toolbarFeatureButtonsGroupWithItems,
} from '@payloadcms/richtext-lexical/client'
import {
  $getNodeByKey,
  $getPreviousSelection,
  $getRoot,
  $getSelection,
  $isRangeSelection,
  $setSelection,
  COMMAND_PRIORITY_HIGH,
  type LexicalCommand,
  type LexicalEditor,
} from '@payloadcms/richtext-lexical/lexical'
import {
  $isListNode,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  REMOVE_LIST_COMMAND,
} from '@payloadcms/richtext-lexical/lexical/list'
import { useLexicalComposerContext } from '@payloadcms/richtext-lexical/lexical/react/LexicalComposerContext'
import {
  $findMatchingParent,
  $insertNodeToNearestRoot,
} from '@payloadcms/richtext-lexical/lexical/utils'
import { useDocumentDrawer } from '@payloadcms/ui'
import { useEffect, useRef } from 'react'

import { Icon, type IconName } from './icons'

const icon = (name: IconName) =>
  function ToolbarIcon() {
    return <Icon className="icon" name={name} size={20} />
  }

// Lista and Lista numerada are buttons next to Enlace, not items in the Párrafo menu (#107).
const listButton = (
  key: string,
  label: string,
  name: IconName,
  type: 'bullet' | 'number',
  order: number,
): ToolbarGroupItem => ({
  ChildComponent: icon(name),
  key,
  label,
  order,
  isActive: ({ selection }) =>
    $isRangeSelection(selection) &&
    selection.getNodes().every((node) => {
      const list = $findMatchingParent(node, $isListNode)
      return $isListNode(list) && list.getListType() === type
    }),
  onSelect: ({ editor, isActive }) => {
    if (isActive) editor.dispatchCommand(REMOVE_LIST_COMMAND, undefined)
    else if (type === 'bullet') editor.dispatchCommand(INSERT_UNORDERED_LIST_COMMAND, undefined)
    else editor.dispatchCommand(INSERT_ORDERED_LIST_COMMAND, undefined)
  },
})

// The blocks join Foto in one "Insertar" menu; Payload's own Bloques menu is hidden with CSS.
const blockItem = (
  blockType: string,
  label: string,
  name: IconName,
  order: number,
): ToolbarGroupItem => ({
  ChildComponent: icon(name),
  key: `insert-${blockType}`,
  label,
  order,
  onSelect: ({ editor }) =>
    editor.dispatchCommand(INSERT_BLOCK_COMMAND, { blockName: '', blockType } as never),
})

type UploadDrawerPayload = { replace?: { nodeKey: string } | false } | undefined

// shortcut: Payload doesn't export its INSERT_UPLOAD_WITH_DRAWER_COMMAND, so it is found by its name among the editor's
// commands; tests/e2e/postText.e2e.spec.ts fails if a Payload update renames it.
const uploadCommand = (editor: LexicalEditor) =>
  [
    ...(editor as unknown as { _commands: Map<LexicalCommand<unknown>, unknown> })._commands.keys(),
  ].find((c) => c.type === 'INSERT_UPLOAD_WITH_DRAWER_COMMAND') as
    LexicalCommand<UploadDrawerPayload> | undefined

// Foto comes first in Insertar; Payload's own Foto item (which has no order) is hidden with CSS.
const photoItem: ToolbarGroupItem = {
  ChildComponent: icon('photo'),
  key: 'insert-photo',
  label: 'Foto',
  order: 1,
  onSelect: ({ editor }) => {
    const command = uploadCommand(editor)
    if (command) editor.dispatchCommand(command, { replace: false })
  },
}

/**
 * Photos in the text come only from the computer (#109): "Foto" and "Cambiar" open the new-image form
 * (file and Descripción) instead of Payload's list of earlier images.
 */
function PhotoFromComputer() {
  const [editor] = useLexicalComposerContext()
  const [DocumentDrawer, , { closeDrawer, openDrawer }] = useDocumentDrawer({
    collectionSlug: 'images',
  })
  const replaceKey = useRef<null | string>(null)

  useEffect(() => {
    let unregister = () => {}
    let retry: ReturnType<typeof setTimeout>
    // Payload registers its command a moment after the editor mounts.
    const takeOver = () => {
      const command = uploadCommand(editor)
      if (!command) return void (retry = setTimeout(takeOver, 100))
      unregister = editor.registerCommand(
        command,
        (payload) => {
          replaceKey.current = payload?.replace ? payload.replace.nodeKey : null
          openDrawer()
          return true
        },
        COMMAND_PRIORITY_HIGH,
      )
    }
    takeOver()
    return () => {
      clearTimeout(retry)
      unregister()
    }
  }, [editor, openDrawer])

  return (
    <DocumentDrawer
      onSave={({ doc }) => {
        closeDrawer()
        editor.update(() => {
          const old = replaceKey.current ? $getNodeByKey(replaceKey.current) : null
          const node = $createUploadNode({
            data: { fields: {}, relationTo: 'images', value: doc.id } as never,
          })
          if (old) return void old.replace(node)
          if (!$getSelection()) {
            const previous = $getPreviousSelection()
            if (previous) $setSelection(previous.clone())
            else $getRoot().selectEnd()
          }
          $insertNodeToNearestRoot(node)
        })
      }}
    />
  )
}

export const PostTextFeatureClient = createClientFeature({
  plugins: [{ Component: PhotoFromComputer, position: 'normal' }],
  toolbarFixed: {
    groups: [
      toolbarFeatureButtonsGroupWithItems([
        listButton('list', 'Lista', 'list', 'bullet', 2),
        listButton('listNumbered', 'Lista numerada', 'listNumbered', 'number', 3),
      ]),
      toolbarAddDropdownGroupWithItems([
        photoItem,
        blockItem('embed', 'Video o red social', 'video', 2),
        blockItem('quote', 'Cita', 'quote', 3),
        blockItem('question', 'Pregunta', 'question', 4),
      ]),
    ],
  },
})
