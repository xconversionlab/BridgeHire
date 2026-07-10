import { LegalShell } from '@/components/layout/legal-shell'

export const metadata = { title: 'Privacy Policy' }

export default function PrivacyPage() {
  return (
    <LegalShell title="Privacy Policy" updated="July 2026">
      <p>This policy explains how BridgeHire collects, uses, and protects your personal data, in line with India’s Digital Personal Data Protection Act (DPDP). This is a product demonstration; adapt this text with your own counsel before production use.</p>

      <h2>What we collect</h2>
      <ul>
        <li><strong>Seekers:</strong> name, phone, email, resume, and the profile details you provide (skills, experience, expected CTC, locations).</li>
        <li><strong>Consultancies:</strong> organisation details and verification documents (GST, PAN, licence), stored encrypted.</li>
        <li><strong>Usage:</strong> application activity and audit records needed to operate the service.</li>
      </ul>

      <h2>How we use it</h2>
      <p>We use your data to match seekers with roles, let consultancies you apply to review your profile, verify consultancies, send you notifications you’ve opted into, and keep the platform secure.</p>

      <h2>Your consent and control</h2>
      <p>We record your consent at signup for our terms, profile processing, and (optionally) email updates. You can update notification preferences at any time. Talent-pool visibility is off by default and only enabled if you explicitly opt in.</p>

      <h2>Your rights</h2>
      <ul>
        <li><strong>Access &amp; export:</strong> download a copy of your data from Settings.</li>
        <li><strong>Erasure:</strong> delete your account from Settings. We anonymise your personal data; business records of applications are retained by consultancies as permitted by law.</li>
      </ul>

      <h2>Security</h2>
      <p>Resumes and KYC documents are stored privately and only accessible through authorised, access-controlled routes. Sensitive identifiers are encrypted at rest. Passwords are hashed.</p>

      <h2>Contact</h2>
      <p>For any privacy request, contact the platform administrator at support@bridgehire.in.</p>
    </LegalShell>
  )
}
