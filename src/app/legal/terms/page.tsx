import { LegalShell } from '@/components/layout/legal-shell'

export const metadata = { title: 'Terms of Service' }

export default function TermsPage() {
  return (
    <LegalShell title="Terms of Service" updated="July 2026">
      <p>By using BridgeHire you agree to these terms. This is a product demonstration; adapt this text with your own counsel before production use.</p>

      <h2>Accounts</h2>
      <p>You’re responsible for the accuracy of the information you provide and for activity under your account. Seeker and consultancy accounts have different capabilities.</p>

      <h2>Consultancy verification</h2>
      <p>Consultancies must submit valid documents for verification before posting jobs or contacting seekers. Submitting false information may result in suspension. Verification is a good-faith review, not a guarantee.</p>

      <h2>Acceptable use</h2>
      <ul>
        <li>No fraudulent, misleading, or spam job postings.</li>
        <li>No charging seekers fees to apply — BridgeHire is built on a no-fee-fraud principle.</li>
        <li>No misuse of candidate data beyond legitimate recruitment for the role applied to.</li>
      </ul>

      <h2>Applications &amp; placements</h2>
      <p>BridgeHire provides tools to connect and track hiring; it is not a party to any employment relationship and does not guarantee any outcome, interview, or placement.</p>

      <h2>Suspension</h2>
      <p>We may suspend accounts that violate these terms or the trust and safety of the platform.</p>

      <h2>Contact</h2>
      <p>Questions about these terms? Contact support@bridgehire.in.</p>
    </LegalShell>
  )
}
