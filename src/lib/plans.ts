/**
 * Subscription catalogue. Display and admin configuration only.
 * Billing is not active: these limits must not block posting or ranking.
 */

export const PLAN_TIERS = ['FREE', 'GROWTH', 'ENTERPRISE'] as const
export type PlanTier = (typeof PLAN_TIERS)[number]

export interface PlanDefinition {
  tier: PlanTier
  name: string
  jobLimit: number | null
  seatLimit: number | null
  highlights: string[]
}

export interface SubscriptionConfig {
  /** Always false until a real payment provider and commercial terms exist. */
  billingEnabled: false
  plans: PlanDefinition[]
}

export const DEFAULT_SUBSCRIPTION_CONFIG: SubscriptionConfig = {
  billingEnabled: false,
  plans: [
    {
      tier: 'FREE',
      name: 'Starter',
      jobLimit: 5,
      seatLimit: 2,
      highlights: ['Verified job listings', 'Pipeline and StageTrack', 'Candidate search'],
    },
    {
      tier: 'GROWTH',
      name: 'Growth',
      jobLimit: 30,
      seatLimit: 10,
      highlights: ['Higher open-job allowance', 'Team seats', 'Export'],
    },
    {
      tier: 'ENTERPRISE',
      name: 'Enterprise',
      jobLimit: null,
      seatLimit: null,
      highlights: ['Limits agreed with BridgeHire', 'Priority verification review'],
    },
  ],
}

export function planForTier(config: SubscriptionConfig, tier: string): PlanDefinition {
  return config.plans.find((p) => p.tier === tier) ?? config.plans[0]!
}
