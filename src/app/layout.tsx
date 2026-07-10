import type { Metadata, Viewport } from 'next'
import '@fontsource-variable/inter'
import '@fontsource-variable/bricolage-grotesque'
import './globals.css'
import { Providers } from './providers'
import { Toaster } from '@/components/ui/sonner'
import { APP_NAME, TAGLINE } from '@/lib/constants'

export const metadata: Metadata = {
  title: { default: `${APP_NAME} — ${TAGLINE}`, template: `%s · ${APP_NAME}` },
  description:
    'BridgeHire connects verified job consultancies with job seekers through transparent, trackable hiring journeys. Verified consultancies, real-time application status, and placements that stick.',
  applicationName: APP_NAME,
  authors: [{ name: APP_NAME }],
  keywords: ['job consultancy', 'recruitment', 'ATS', 'hiring', 'India jobs', 'verified consultancies'],
  openGraph: { title: APP_NAME, description: TAGLINE, type: 'website' },
  robots: { index: true, follow: true },
}

export const viewport: Viewport = {
  themeColor: '#1E4FD1',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
        <Toaster />
      </body>
    </html>
  )
}
