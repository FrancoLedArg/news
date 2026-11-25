import { Card, type ShapePost } from './parts'

/** The newest post after the cover: the biggest card, a 16/10 photo, headline and summary. */
export function Lead({ post, className = '' }: { post: ShapePost; className?: string }) {
  return <Card post={post} size="lead" photo="wide" aspect="aspect-[16/10]" className={className} />
}
