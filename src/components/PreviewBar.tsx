import { draftMode } from 'next/headers'
import { Suspense } from 'react'

import { BackToEdit } from '@/components/BackToEdit'
import { EndPreview } from '@/components/EndPreview'
import { leavePreview } from '@/lib/exitPreview'
import { isPreviewing } from '@/lib/preview'

// Square buttons that fill red with ink text on hover (#89).
const button =
  'px-2 py-0.5 font-semibold underline underline-offset-2 hover:bg-[#ff3b1f] hover:text-[#0d0d0d] hover:no-underline focus-visible:outline-2 focus-visible:outline-[#ff3b1f]'

/** A thin ink bar on every page while staff preview drafts: back to the post in the admin, or leave the preview. */
export async function PreviewBar() {
  if (!(await draftMode()).isEnabled) return null
  if (!(await isPreviewing())) return <EndPreview />

  return (
    <div
      role="status"
      className="flex flex-wrap items-center justify-center gap-x-3 bg-[#0d0d0d] px-4 py-1 text-sm text-[#e2e2da]"
    >
      <span>Vista previa: estás viendo el último borrador guardado</span>
      <Suspense>
        <BackToEdit className={button} />
      </Suspense>
      <form action={leavePreview}>
        <button type="submit" className={button}>
          Salir
        </button>
      </form>
    </div>
  )
}
