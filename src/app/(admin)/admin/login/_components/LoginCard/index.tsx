import type { ReactNode } from 'react'

export function LoginCard({
  title,
  text,
  children,
}: {
  title: string
  text: ReactNode
  children?: ReactNode
}) {
  return (
    <div className="grid w-full max-w-[380px] gap-4">
      <span className="logo mb-2.5 justify-self-center px-3.5 text-[26px]">BOTICA</span>
      <h1 className="text-center text-[26px] font-semibold tracking-[-0.01em]">{title}</h1>
      <p className="text-center leading-normal text-muted">{text}</p>
      {children}
    </div>
  )
}
