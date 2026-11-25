import { Banner } from '@/components/Banner'
import { NotFoundMessage } from '@/components/NotFoundMessage'

export default function PageNotFound() {
  return (
    <>
      <Banner />
      <NotFoundMessage title="Página no encontrada" />
    </>
  )
}
