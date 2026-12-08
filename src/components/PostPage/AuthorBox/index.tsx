/** "Por <autor>" in an ink box (#92), at the top and at the end of a post. */
export function AuthorBox({ name }: { name: string }) {
  return (
    <span className="bg-ink px-[9px] pt-1.5 pb-[5px] text-meta font-semibold text-paper">
      Por {name}
    </span>
  )
}
