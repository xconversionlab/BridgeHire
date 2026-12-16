import { handler, ok } from '@/server/http'
import { requireOrgMember } from '@/server/auth/guards'
import { db } from '@/server/db'
import { getSubscriptionConfig } from '@/server/services/engagement'
import { planForTier } from '@/lib/plans'

export const GET = handler(async () => {
  const ctx = await requireOrgMember()
  const org = await db.consultancyOrg.findUnique({ where: { id: ctx.org.id }, select: { subscriptionTier: true } })
  const config = await getSubscriptionConfig()
  return ok({
    tier: org?.subscriptionTier ?? 'FREE',
    plan: planForTier(config, org?.subscriptionTier ?? 'FREE'),
    billingEnabled: false,
    plans: config.plans,
  })
})
