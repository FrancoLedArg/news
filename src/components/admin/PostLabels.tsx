'use client'
import { useEffect } from 'react'

// Payload's icon-only buttons in the post form, named as custom.scss labels them on screen (#107, #134).
const names: [selector: string, name: string][] = [
  ['.toolbar-popup__dropdown-add', 'Insertar'],
  ['.LexicalEditorTheme__upload__upload-drawer-toggler', 'Editar datos'],
  ['.LexicalEditorTheme__upload__swap-drawer-toggler', 'Cambiar'],
  ['.LexicalEditorTheme__upload__removeButton', 'Quitar'],
]

function relabel() {
  for (const [selector, name] of names)
    document.querySelectorAll(selector).forEach((button) => {
      if (button.getAttribute('aria-label') !== name) button.setAttribute('aria-label', name)
    })
  // With the Papelera, Payload's "Eliminar" in the ⋯ menu moves the post there (#133).
  const remove = document.getElementById('action-delete')
  if (remove && remove.textContent !== 'Mover a la papelera')
    remove.textContent = 'Mover a la papelera'
}

/**
 * Gives the post form's relabelled Payload buttons the same name for screen readers as on screen.
 * shortcut: depends on Payload's class names and the #action-delete id; tests/e2e/postText.e2e.spec.ts and
 * posts.e2e.spec.ts fail if an update renames them. Drop it if Payload lets these labels be set.
 */
export function PostLabels() {
  useEffect(() => {
    relabel()
    // The ⋯ menu and a photo's card render later, and again after each change.
    const observer = new MutationObserver(relabel)
    observer.observe(document.body, { childList: true, subtree: true })
    return () => observer.disconnect()
  }, [])
  return null
}
