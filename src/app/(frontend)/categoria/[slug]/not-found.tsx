import { Banner } from '@/components/Banner'
import { NotFoundMessage } from '@/components/NotFoundMessage'

export default function CategoryNotFound() {
  return (
    <>
      <Banner />
      <NotFoundMessage title="Categoría no encontrada" />
    </>
  )
}
