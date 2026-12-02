import configPromise from '@payload-config'
import { getPayloadAuth } from 'payload-auth/better-auth'

// Better Auth's endpoints (the login screen's calls). Unlike the documented top-level await,
// Payload starts on the first request, so `next build` (the Docker image) needs no database.
const handler = async (req: Request) =>
  (await getPayloadAuth(configPromise)).betterAuth.handler(req)

export { handler as GET, handler as POST }
