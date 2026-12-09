/** A photo's caption and credit in one line, left aligned; either may be missing (#92). */
export function Caption({ caption, credit }: { caption?: string | null; credit?: string | null }) {
  if (!caption && !credit) return null
  return (
    <figcaption className="text-meta leading-[1.45] text-text">
      {caption}
      {caption && credit && ' '}
      {credit && <span className="text-muted">{credit}</span>}
    </figcaption>
  )
}
