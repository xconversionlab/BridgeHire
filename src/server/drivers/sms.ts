import { env } from '../env'
import { logger } from '../logger'

/**
 * SMS driver (config-driven per PRD §6/§16):
 *  - console: logs the message (development / demo)
 *  - msg91: India-first transactional SMS (production; template-based)
 * Failures never throw into the auth flow — OTP issuance already succeeded;
 * the user can retry delivery.
 */
export async function sendSms(phone: string, message: string): Promise<void> {
  if (env.SMS_DRIVER === 'msg91' && env.MSG91_AUTH_KEY) {
    try {
      const res = await fetch('https://control.msg91.com/api/v5/flow/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', authkey: env.MSG91_AUTH_KEY },
        body: JSON.stringify({
          template_id: env.MSG91_TEMPLATE_ID,
          sender: env.MSG91_SENDER_ID,
          recipients: [{ mobiles: phone.replace('+', ''), message }],
        }),
      })
      if (!res.ok) logger.error('MSG91 send failed', { status: res.status })
    } catch (e) {
      logger.error('MSG91 send error', { error: e instanceof Error ? e.message : String(e) })
    }
    return
  }
  // console driver
  logger.info(`[SMS → ${phone}] ${message}`)
}
