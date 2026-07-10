import { handler, ok } from '@/server/http'
import { destroySession } from '@/server/auth/session'

export const POST = handler(async () => {
  await destroySession()
  return ok({ loggedOut: true })
})
