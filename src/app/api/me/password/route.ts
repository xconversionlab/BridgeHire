import { handler, ok, parseBody } from '@/server/http'
import { requireUser } from '@/server/auth/guards'
import { passwordChangeSchema } from '@/lib/validation'
import { setPassword } from '@/server/services/users'

export const POST = handler(async (req) => {
  const user = await requireUser()
  const body = await parseBody(req, passwordChangeSchema)
  await setPassword(user.id, body)
  return ok({ updated: true })
})
