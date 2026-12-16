import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { Button } from '@/components/ui/button'
import { POWERED_BY } from '@/lib/constants'

export function LegalShell({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-40 border-b bg-white/80 backdrop-blur">
        <div className="container flex h-16 items-center justify-between">
          <Link href="/"><Logo /></Link>
          <Button asChild variant="ghost" size="sm"><Link href="/"><ArrowLeft className="h-4 w-4" /> Home</Link></Button>
        </div>
      </header>
      <div className="container max-w-3xl py-12">
        <h1 className="font-display text-3xl font-bold tracking-tight text-ink">{title}</h1>
        <p className="mt-2 text-sm text-muted-foreground">Last updated {updated}</p>
        <div className="prose prose-sm mt-8 max-w-none text-foreground/80 [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-ink [&_h2]:mt-8 [&_h2]:mb-2 [&_p]:mb-3 [&_ul]:mb-3 [&_li]:mb-1">
          {children}
        </div>
        <p className="mt-12 text-xs text-muted-foreground">
          <a href={POWERED_BY.href} className="hover:text-foreground" rel="noopener noreferrer">{POWERED_BY.label}</a>
        </p>
      </div>
    </div>
  )
}
