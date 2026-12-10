import { ESLint } from 'eslint'
import { describe, expect, test } from 'vitest'

const eslint = new ESLint()

/** The rules a snippet breaks, linted as if it were the file at `path`. */
async function brokenRules(code: string, path: string) {
  const [result] = await eslint.lintText(code, { filePath: path })
  return result.messages.map((message) => message.ruleId)
}

describe('admin text boxes come from Field (#188)', () => {
  const plain = 'export const Box = () => <input className="field" />'
  const template =
    'export const Box = ({ x }: { x: string }) => <textarea className={`field ${x}`} />'

  test('a raw box with the field class is refused in the admin', async () => {
    expect(await brokenRules(plain, 'src/components/admin/Box/index.tsx')).toContain(
      'no-restricted-syntax',
    )
    expect(await brokenRules(template, 'src/app/(admin)/admin/(panel)/box/page.tsx')).toContain(
      'no-restricted-syntax',
    )
  })

  test('Field itself, and other classes with "field" in them, pass', async () => {
    expect(await brokenRules(plain, 'src/components/admin/Field/index.tsx')).not.toContain(
      'no-restricted-syntax',
    )
    const line = 'export const Box = () => <input className="border-field-line" />'
    expect(await brokenRules(line, 'src/components/admin/Box/index.tsx')).not.toContain(
      'no-restricted-syntax',
    )
  })
})

test('useWatch, not form.watch (#188)', async () => {
  const code =
    "export const title = (form: { watch: (name: string) => string }) => form.watch('title')"
  expect(await brokenRules(code, 'src/utils/title.ts')).toContain('no-restricted-syntax')
  // The admin's own no-restricted-syntax list (Field boxes) must keep this one too.
  expect(await brokenRules(code, 'src/components/admin/Box/index.tsx')).toContain(
    'no-restricted-syntax',
  )
})

describe('banned imports, everywhere in src', () => {
  const cases: [string, string][] = [
    [
      'ErrorMessage comes from react-hook-form (#188)',
      "import { ErrorMessage } from '@hookform/error-message'",
    ],
    ['use(Context), not useContext', "import { useContext } from 'react'"],
    ['ref is a prop in React 19, not forwardRef', "import { forwardRef } from 'react'"],
    ['icons are Hugeicons (ADR 0019)', "import { X } from 'lucide-react'"],
    [
      'icons are Hugeicons: no @heroicons/* (ADR 0019)',
      "import { XMarkIcon } from '@heroicons/react/24/solid'",
    ],
    [
      'UI parts are React Bits Pro first: no @radix-ui/* (ADR 0019)',
      "import * as Dialog from '@radix-ui/react-dialog'",
    ],
    ['toasts are our own: no sonner (ADR 0019)', "import { toast } from 'sonner'"],
  ]
  test.each(cases)('%s', async (_, line) => {
    expect(await brokenRules(`${line}\nconsole.log(0)`, 'src/components/Box/index.tsx')).toContain(
      'no-restricted-imports',
    )
  })

  test('other imports from react pass', async () => {
    const code = "import { use, useState } from 'react'\nconsole.log(use, useState)"
    expect(await brokenRules(code, 'src/components/Box/index.tsx')).not.toContain(
      'no-restricted-imports',
    )
  })
})

describe('the database only through src/utils/db/ (ADR 0015)', () => {
  const imports = [
    "import { eq } from 'drizzle-orm'",
    "import { pgTable } from 'drizzle-orm/pg-core'",
    "import { Pool } from 'pg'",
    "import { db } from '@/lib/db'",
    "import { posts } from '@/lib/db/schema'",
  ]

  test.each(imports)('refused in a page: %s', async (line) => {
    expect(await brokenRules(`${line}\nconsole.log(0)`, 'src/app/(site)/page.tsx')).toContain(
      'no-restricted-imports',
    )
  })

  test.each(['src/utils/db/posts.ts', 'src/lib/db/migrate.ts', 'src/lib/auth/index.ts'])(
    'allowed in %s',
    async (path) => {
      for (const line of imports)
        expect(await brokenRules(`${line}\nconsole.log(0)`, path)).not.toContain(
          'no-restricted-imports',
        )
    },
  )
})

describe('authClient only on the login screen (ADR 0017)', () => {
  const code = "import { authClient } from '@/lib/auth/client'\nconsole.log(authClient)"

  test.each(['src/components/admin/Box/index.tsx', 'src/utils/db/staff.ts'])(
    'refused in %s',
    async (path) => {
      expect(await brokenRules(code, path)).toContain('no-restricted-imports')
    },
  )

  test('allowed on the login screen, which still keeps the other bans', async () => {
    const login = 'src/app/(admin)/admin/ingresar/LoginForm/login.ts'
    expect(await brokenRules(code, login)).not.toContain('no-restricted-imports')
    expect(await brokenRules("import { db } from '@/lib/db'\nconsole.log(db)", login)).toContain(
      'no-restricted-imports',
    )
  })
})

test('settings come from env: process.env only in src/config/env.ts', async () => {
  const code = 'console.log(process.env.SITE_URL)'
  expect(await brokenRules(code, 'src/utils/links.ts')).toContain('no-restricted-properties')
  expect(await brokenRules(code, 'src/config/env.ts')).not.toContain('no-restricted-properties')
})

test('no needless effects: one that copies a prop into state is refused', async () => {
  const code = `'use client'
import { useEffect, useState } from 'react'

export function Title({ title }: { title: string }) {
  const [shown, setShown] = useState('')
  useEffect(() => {
    setShown(title.toUpperCase())
  }, [title])
  return <h1>{shown}</h1>
}`
  const rules = await brokenRules(code, 'src/components/Title/index.tsx')
  expect(rules.some((rule) => rule?.startsWith('react-you-might-not-need-an-effect/'))).toBe(true)
})

test('useWatch, not watch taken out of useForm (#188)', async () => {
  const code =
    "import { useForm } from 'react-hook-form'\nexport function useTitle() {\n  const { watch } = useForm()\n  return watch('title')\n}"
  expect(await brokenRules(code, 'src/hooks/useTitle.ts')).toContain('no-restricted-syntax')
})

test('the database folders and the login screen still refuse the stack bans', async () => {
  const code = "import { X } from 'lucide-react'\nconsole.log(X)"
  for (const path of ['src/utils/db/posts.ts', 'src/app/(admin)/admin/ingresar/LoginForm/login.ts'])
    expect(await brokenRules(code, path)).toContain('no-restricted-imports')
})
