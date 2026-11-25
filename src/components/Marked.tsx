// A title with its key words under the highlighter (.marker in styles.css).
export function Marked({
  text,
  mark,
  className = 'marker',
}: {
  text: string
  mark?: string
  className?: string
}) {
  const at = mark ? text.indexOf(mark) : -1
  if (!mark || at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className={className}>{mark}</mark>
      {text.slice(at + mark.length)}
    </>
  )
}
