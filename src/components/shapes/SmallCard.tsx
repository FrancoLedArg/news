import { Card, type ShapePost } from './parts'

/** A small card: a 3/2 photo and the headline, no summary. */
export function SmallCard({ post, className = '' }: { post: ShapePost; className?: string }) {
  return (
    <Card
      post={post}
      size="third"
      photo="landscape"
      aspect="aspect-[3/2]"
      withSummary={false}
      className={className}
    />
  )
}
