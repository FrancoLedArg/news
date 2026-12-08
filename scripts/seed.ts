// `pnpm seed`: fills an empty database (DATABASE_URL) with fake data for development (#171).
import 'dotenv/config'

const { env } = await import('@/config/env')
if (env.NODE_ENV === 'production') {
  console.error('pnpm seed only runs in development: it would add fake posts to the real site.')
  process.exit(1)
}

const { migrateDatabase } = await import('@/lib/db/migrate')
await migrateDatabase(env.DATABASE_URL)

const { categoriesAZ } = await import('@/utils/db/categories')
if ((await categoriesAZ()).length > 0) {
  console.error('The database already has data. To start over, drop it first, for example:')
  console.error('  docker compose exec postgres dropdb -U news --force <database name>')
  process.exit(1)
}

const { seedDemo } = await import('./seedData')
const { postTitles, categories } = await seedDemo()
console.info(`Seeded ${categories.length} categories, ${postTitles.length} posts, ads and widgets.`)
process.exit(0)
