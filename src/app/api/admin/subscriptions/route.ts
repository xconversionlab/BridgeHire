import { handler, ok, parseBody } from '@/server/http'
import { requireAdmin } from '@/server/auth/guards'
import { subscriptionConfigSchema } from '@/lib/validation'
import { getSubscriptionConfig, saveSubscriptionConfig } from '@/server/services/engagement'

export const GET = handler(async () => {
  await requireAdmin()
  return ok(await getSubscriptionConfig())
})

export const PUT = handler(async (req) => {
  const admin = await requireAdmin()
  const body = await parseBody(req, subscriptionConfigSchema)
  return ok(await saveSubscriptionConfig(admin.id, body.plans))
})
