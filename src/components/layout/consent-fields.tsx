'use client'

import Link from 'next/link'
import { Checkbox } from '@/components/ui/checkbox'

export interface ConsentState {
  termsPrivacy: boolean
  processingMatching: boolean
  notificationsEmail: boolean
}

export function ConsentFields({
  value,
  onChange,
}: {
  value: ConsentState
  onChange: (next: ConsentState) => void
}) {
  const set = (k: keyof ConsentState) => (checked: boolean | 'indeterminate') =>
    onChange({ ...value, [k]: checked === true })

  return (
    <div className="space-y-3 rounded-lg border bg-muted/30 p-4">
      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <Checkbox checked={value.termsPrivacy} onCheckedChange={set('termsPrivacy')} className="mt-0.5" />
        <span className="text-foreground/80">
          I agree to the{' '}
          <Link href="/legal/terms" target="_blank" className="font-medium text-primary hover:underline">Terms of Service</Link>{' '}
          and{' '}
          <Link href="/legal/privacy" target="_blank" className="font-medium text-primary hover:underline">Privacy Policy</Link>.
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <Checkbox checked={value.processingMatching} onCheckedChange={set('processingMatching')} className="mt-0.5" />
        <span className="text-foreground/80">
          I consent to BridgeHire processing my profile to match me with roles and share it with consultancies I apply to.
        </span>
      </label>
      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <Checkbox checked={value.notificationsEmail} onCheckedChange={set('notificationsEmail')} className="mt-0.5" />
        <span className="text-foreground/80">Send me email updates about my applications and account. (Recommended)</span>
      </label>
    </div>
  )
}
