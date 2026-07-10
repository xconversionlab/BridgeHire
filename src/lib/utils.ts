import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { formatDistanceToNowStrict, format } from 'date-fns'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

/** Format annual INR as Indian-style lakhs, e.g. 1200000 -> "₹12 LPA". */
export function formatLPA(amount?: number | null): string | null {
  if (amount == null) return null
  const lakhs = amount / 100000
  const str = lakhs >= 100 ? `${(lakhs / 100).toFixed(lakhs % 100 === 0 ? 0 : 1)} Cr` : `${Number(lakhs.toFixed(1))} L`
  return `₹${str}`
}

export function formatSalaryRange(min?: number | null, max?: number | null, disclosed = true): string {
  if (!disclosed || (min == null && max == null)) return 'As per industry standards'
  if (min != null && max != null) return `${formatLPA(min)} – ${formatLPA(max)}PA`
  return `${formatLPA(min ?? max)}PA`
}

export function timeAgo(date: string | Date): string {
  return formatDistanceToNowStrict(new Date(date), { addSuffix: true })
}

export function formatDate(date: string | Date, fmt = 'd MMM yyyy'): string {
  return format(new Date(date), fmt)
}

export function formatDateTime(date: string | Date): string {
  return format(new Date(date), 'd MMM yyyy, h:mm a')
}

export function initials(name?: string | null): string {
  if (!name) return '?'
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('')
}

export function pluralize(n: number, singular: string, plural?: string): string {
  return `${n} ${n === 1 ? singular : (plural ?? singular + 's')}`
}

export function truncate(s: string, n: number): string {
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s
}

export function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/** Mask a sensitive identifier, keeping first 2 and last 2 characters. */
export function maskIdentifier(value?: string | null): string | null {
  if (!value) return null
  if (value.length <= 4) return '••••'
  return `${value.slice(0, 2)}${'•'.repeat(Math.min(value.length - 4, 8))}${value.slice(-2)}`
}

export function clampPage(page: unknown, fallback = 1): number {
  const n = Number(page)
  return Number.isFinite(n) && n >= 1 ? Math.floor(n) : fallback
}

export function experienceLabel(years: number): string {
  if (years <= 0) return 'Fresher'
  return `${years} ${years === 1 ? 'yr' : 'yrs'}`
}

export function expRangeLabel(min: number, max?: number | null): string {
  if (min === 0 && !max) return 'Any experience'
  if (max != null) return `${min}–${max} yrs`
  return `${min}+ yrs`
}
