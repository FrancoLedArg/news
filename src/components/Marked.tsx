// A title with its key words under the highlighter (the marker utility in styles.css).
export function Marked({ text, mark }: { text: string; mark?: string }) {
  const at = mark ? text.indexOf(mark) : -1
  if (!mark || at < 0) return <>{text}</>
  return (
    <>
      {text.slice(0, at)}
      <mark className="marker">{mark}</mark>
      {text.slice(at + mark.length)}
    </>
  )
}
