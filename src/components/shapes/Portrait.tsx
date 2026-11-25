import { Card, type ShapePost } from './parts'

/** The tall card beside the lead: a 4/5 photo, headline and summary. */
export function Portrait({ post, className = '' }: { post: ShapePost; className?: string }) {
  return (
    <Card post={post} size="third" photo="portrait" aspect="aspect-[4/5]" className={className} />
  )
}
