import { env } from '../env'
import { logger } from '../logger'

/**
 * Transactional email (PRD FR-16, §16). Drivers:
 *  - console: logs subject + text body (development / demo)
 *  - resend: production sends via Resend API
 * Emails are best-effort: failures are logged, never surfaced to the user flow.
 */

export interface EmailMessage {
  to: string
  subject: string
  heading: string
  bodyLines: string[]
  cta?: { label: string; url: string }
}

function renderHtml(msg: EmailMessage): string {
  const cta = msg.cta
    ? `<tr><td style="padding:24px 0 8px">
        <a href="${msg.cta.url}" style="display:inline-block;background:#1E4FD1;color:#fff;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:8px;font-size:14px">${msg.cta.label}</a>
      </td></tr>`
    : ''
  const paragraphs = msg.bodyLines
    .map((l) => `<p style="margin:0 0 12px;color:#3A4657;font-size:14px;line-height:1.6">${l}</p>`)
    .join('')
  return `<!doctype html><html><body style="margin:0;background:#F4F7FB;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" style="max-width:520px;background:#ffffff;border-radius:12px;border:1px solid #E3E9F2" cellpadding="0" cellspacing="0">
      <tr><td style="padding:28px 32px 0">
        <div style="font-size:17px;font-weight:800;color:#0F1B2D;letter-spacing:-0.3px">Bridge<span style="color:#1E4FD1">Hire</span></div>
      </td></tr>
      <tr><td style="padding:20px 32px 4px">
        <h1 style="margin:0 0 12px;font-size:19px;color:#0F1B2D;letter-spacing:-0.2px">${msg.heading}</h1>
        ${paragraphs}
      </td></tr>
      ${cta}
      <tr><td style="padding:20px 32px 28px">
        <p style="margin:16px 0 0;color:#8794A6;font-size:12px;line-height:1.5">You’re receiving this because of activity on your BridgeHire account. Manage notification preferences from Settings.</p>
      </td></tr>
    </table>
    <p style="color:#98A4B5;font-size:11px;margin-top:16px">© ${new Date().getFullYear()} BridgeHire · Verified consultancies, transparent journeys</p>
  </td></tr></table>
</body></html>`
}

export async function sendEmail(msg: EmailMessage): Promise<void> {
  if (env.EMAIL_DRIVER === 'resend' && env.RESEND_API_KEY) {
    try {
      const { Resend } = await import('resend')
      const resend = new Resend(env.RESEND_API_KEY)
      await resend.emails.send({
        from: env.EMAIL_FROM,
        to: msg.to,
        subject: msg.subject,
        html: renderHtml(msg),
        text: [msg.heading, '', ...msg.bodyLines, msg.cta ? `${msg.cta.label}: ${msg.cta.url}` : ''].join('\n'),
      })
    } catch (e) {
      logger.error('Resend send failed', { error: e instanceof Error ? e.message : String(e) })
    }
    return
  }
  logger.info(`[EMAIL → ${msg.to}] ${msg.subject} — ${msg.bodyLines[0] ?? ''}${msg.cta ? ` (${msg.cta.url})` : ''}`)
}
