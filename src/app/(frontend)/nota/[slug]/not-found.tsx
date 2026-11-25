import { Banner } from '@/components/Banner'
import { NotFoundMessage } from '@/components/NotFoundMessage'

export default function PostNotFound() {
  return (
    <>
      <Banner />
      <NotFoundMessage title="Nota no encontrada" />
    </>
  )
}
