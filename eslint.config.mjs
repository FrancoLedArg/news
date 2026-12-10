import { defineConfig, globalIgnores } from 'eslint/config'
import nextVitals from 'eslint-config-next/core-web-vitals'
import nextTs from 'eslint-config-next/typescript'
import noNeedlessEffect from 'eslint-plugin-react-you-might-not-need-an-effect'

// #188: admin text boxes come from Field, which adds the `field` class itself.
const fieldBox = {
  selector:
    "JSXOpeningElement[name.name=/^(input|textarea|select)$/] > JSXAttribute[name.name='className'] :matches(Literal[value=/(^|\\s)field(\\s|$)/], TemplateElement[value.raw=/(^|\\s)field(\\s|$)/])",
  message:
    'Use `Input`, `Textarea` or `Select` from `@/components/admin/Field` (#188, AGENTS.md Code layout).',
}
// #188: form values are read with useWatch, which re-renders only what reads them.
const watchCall = {
  selector:
    ":matches(CallExpression[callee.type='MemberExpression'][callee.property.name='watch'], VariableDeclarator[init.callee.name=/^use(Form|FormContext)$/] > ObjectPattern > Property[key.name='watch'])",
  message:
    'Read form values with `useWatch` or `<Watch>` from react-hook-form, not `form.watch()` (#188, CODING_STANDARDS.md Agreed stack).',
}

// Imports the agreed stack replaces (CODING_STANDARDS.md Agreed stack).
const stackImports = {
  paths: [
    // #188: one package fewer; react-hook-form ships the same component.
    {
      name: '@hookform/error-message',
      message: 'Import `ErrorMessage` from `react-hook-form` (#188).',
    },
    // React 19 (vercel-composition-patterns): context through use(), ref as a plain prop.
    {
      name: 'react',
      importNames: ['useContext', 'forwardRef'],
      message:
        'Read a context with `use(Context)`, and take `ref` as a prop instead of `forwardRef` (React 19, CODING_STANDARDS.md).',
    },
  ],
  patterns: [
    // ADR 0019: Hugeicons only.
    {
      group: ['lucide-react', 'react-icons', 'react-icons/*', '@heroicons/*'],
      message:
        'Icons are Hugeicons only: `@hugeicons/react` + `@hugeicons/core-free-icons` (ADR 0019).',
    },
    // ADR 0019: React Bits Pro first, then our own part.
    {
      group: ['@radix-ui/*', 'sonner', 'input-otp'],
      message:
        'No Radix, sonner or input-otp: look in React Bits Pro first, then build our own part (ADR 0019).',
    },
  ],
}

// ADR 0015: only src/utils/db/ reads and writes the database (plus its setup in src/lib/db/ and Better Auth's adapter).
const dbFolders = ['src/utils/db/**', 'src/lib/db/**', 'src/lib/auth/**']
const dbImports = {
  patterns: [
    {
      group: ['drizzle-orm', 'drizzle-orm/*', 'pg', '@/lib/db', '@/lib/db/*'],
      message:
        'Read and write the database through a function in `src/utils/db/` (ADR 0015, AGENTS.md Code layout).',
    },
  ],
}

// ADR 0017: the browser's auth client serves only the login screen; everything else asks the server.
const loginFolder = 'src/app/(admin)/admin/ingresar/**'
const authClientImports = {
  paths: [
    {
      name: '@/lib/auth/client',
      message:
        '`authClient` is only for the login screen; elsewhere use `auth` on the server (ADR 0017, CODING_STANDARDS.md Agreed stack).',
    },
  ],
}

/** One `no-restricted-imports` setting from several lists, since a later block replaces an earlier one's. */
const restrictImports = (...lists) => [
  'error',
  {
    paths: lists.flatMap((list) => list.paths ?? []),
    patterns: lists.flatMap((list) => list.patterns ?? []),
  },
]

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      // Plain <img>: one WebP per image, made at upload (ADR 0016); next/image would make more.
      '@next/next/no-img-element': 'off',
    },
  },
  // A rule's options don't merge across blocks: the last block that matches a file wins, so each lists all its own.
  {
    files: ['src/**'],
    rules: {
      'no-restricted-syntax': ['error', watchCall],
      'no-restricted-imports': restrictImports(stackImports, dbImports, authClientImports),
      // CODING_STANDARDS.md Secrets: settings are checked with zod in one place.
      'no-restricted-properties': [
        'error',
        {
          object: 'process',
          property: 'env',
          message:
            'Read settings from `env` in `src/config/env.ts`, which checks them (CODING_STANDARDS.md Secrets).',
        },
      ],
    },
  },
  { files: ['src/config/env.ts'], rules: { 'no-restricted-properties': 'off' } },
  // CODING_STANDARDS.md Agreed stack: an effect that copies what React or a library already holds is a bug.
  { ...noNeedlessEffect.configs.strict, files: ['src/**/*.{ts,tsx}'] },
  {
    files: dbFolders,
    rules: { 'no-restricted-imports': restrictImports(stackImports, authClientImports) },
  },
  {
    files: [loginFolder],
    rules: { 'no-restricted-imports': restrictImports(stackImports, dbImports) },
  },
  {
    files: ['src/app/(admin)/**', 'src/components/admin/**'],
    ignores: ['src/components/admin/Field/**'],
    rules: { 'no-restricted-syntax': ['error', watchCall, fieldBox] },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    'src/lib/db/migrations/**',
    'test-results/**',
    'playwright-report/**',
    '.vitest/**',
    // Agent worktrees: other checkouts of this repo.
    '.claude/**',
  ]),
])
