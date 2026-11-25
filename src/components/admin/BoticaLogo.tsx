/** BOTICA's logo box (PRODUCT.md, #65), for Payload's login page and nav corner. */
export function BoticaLogo() {
  return (
    <span
      style={{
        display: 'inline-block',
        background: 'var(--theme-text)',
        color: 'var(--theme-bg)',
        fontFamily: '"Archivo Black", "Arial Black", sans-serif',
        fontWeight: 900,
        fontSize: 28,
        lineHeight: 1.2,
        letterSpacing: '0.02em',
        padding: '4px 14px 2px',
      }}
    >
      BOTICA
    </span>
  )
}

export function BoticaIcon() {
  return (
    <span
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: 20,
        height: 20,
        background: 'var(--theme-text)',
        color: 'var(--theme-bg)',
        fontFamily: '"Archivo Black", "Arial Black", sans-serif',
        fontWeight: 900,
        fontSize: 12,
      }}
    >
      B
    </span>
  )
}
