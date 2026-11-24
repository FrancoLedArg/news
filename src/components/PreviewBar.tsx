import { draftMode } from 'next/headers'

import { EndPreview } from '@/components/EndPreview'
import { exitPreview } from '@/lib/exitPreview'
import { isPreviewing } from '@/lib/preview'

/** A thin bar on every page while staff preview drafts, with a button to leave the preview. */
export async function PreviewBar() {
  if (!(await draftMode()).isEnabled) return null
  if (!(await isPreviewing())) return <EndPreview />

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-x-3 bg-amber-100 px-4 py-1 text-sm text-amber-900"
    >
      <span>Vista previa: estás viendo el último borrador guardado</span>
      <form action={exitPreview}>
        <button type="submit" className="font-semibold underline">
          Salir
        </button>
      </form>
    </div>
  )
}
