/**
 * Duplicate and suspicious job detection.
 * Same-org exact repeats are blocked. Cross-org near copies are flagged for
 * review and still published — a false positive must not hide a real opening.
 */

export function normalizeTitle(title: string): string {
  return title
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export function normalizeLocations(locations: string[]): string[] {
  return Array.from(new Set(locations.map((l) => l.toLowerCase().trim()).filter(Boolean))).sort()
}

function tokens(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length > 2),
  )
}

/** Jaccard similarity over word tokens. 1 = identical vocabulary. */
export function textSimilarity(a: string, b: string): number {
  const left = tokens(a)
  const right = tokens(b)
  if (left.size === 0 && right.size === 0) return 1
  if (left.size === 0 || right.size === 0) return 0
  let inter = 0
  for (const word of left) if (right.has(word)) inter++
  const union = left.size + right.size - inter
  return union === 0 ? 0 : inter / union
}

export function locationsOverlap(a: string[], b: string[]): boolean {
  const left = new Set(normalizeLocations(a))
  if (left.size === 0 && normalizeLocations(b).length === 0) return true
  return normalizeLocations(b).some((loc) => left.has(loc))
}

export interface JobIdentity {
  title: string
  locations: string[]
  description?: string
}

/** Same consultancy already has this opening. */
export function isSameOrgDuplicate(candidate: JobIdentity, existing: JobIdentity): boolean {
  if (normalizeTitle(candidate.title) !== normalizeTitle(existing.title)) return false
  return locationsOverlap(candidate.locations, existing.locations)
}

/** Different consultancy, same role title and a very similar description. */
export function isSuspiciousCopy(candidate: JobIdentity, existing: JobIdentity): boolean {
  if (normalizeTitle(candidate.title) !== normalizeTitle(existing.title)) return false
  const descA = candidate.description ?? ''
  const descB = existing.description ?? ''
  if (descA.length < 40 || descB.length < 40) return false
  return textSimilarity(descA, descB) >= 0.72
}
