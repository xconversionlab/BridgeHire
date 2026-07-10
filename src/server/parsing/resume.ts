import { SKILL_VOCABULARY } from '@/lib/constants'
import { env } from '../env'
import { logger } from '../logger'

/**
 * Resume parsing (PRD FR-7, §17):
 *  1. Text extraction — unpdf for PDF, mammoth for DOCX (pure JS, serverless-safe).
 *  2. Structured extraction — rule-based heuristics by default (contact regexes,
 *     skills dictionary, section detection, experience estimation).
 *  3. Optional LLM pass (Anthropic) when ANTHROPIC_API_KEY is set — merged over
 *     heuristics, never replacing hard regex facts (email/phone).
 * Runs in-request (target ≤2s p95, PRD §22); on ANY failure we degrade to
 * "manual entry" per §23 — the upload always succeeds, parsing is best-effort.
 */

export interface ParsedResume {
  name?: string
  email?: string
  phone?: string
  headline?: string
  summary?: string
  skills: string[]
  experienceYears?: number
  locations: string[]
  education?: string
  rawTextChars: number
}

export type ParseOutcome =
  | { status: 'PARSED'; data: ParsedResume }
  | { status: 'FAILED'; data: null; reason: string }

// ── Text extraction ─────────────────────────────────────────────────────────

async function extractText(buffer: Buffer, mimeType: string): Promise<string> {
  if (mimeType === 'application/pdf') {
    const { extractText, getDocumentProxy } = await import('unpdf')
    const pdf = await getDocumentProxy(new Uint8Array(buffer))
    const { text } = await extractText(pdf, { mergePages: true })
    return text
  }
  // DOCX
  const mammoth = await import('mammoth')
  const result = await mammoth.extractRawText({ buffer })
  return result.value
}

// ── Heuristics ──────────────────────────────────────────────────────────────

const EMAIL_RE = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/
const PHONE_RE = /(?:\+91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}/
const EXP_RE = /(\d{1,2})(?:\.\d)?\s*\+?\s*(?:years?|yrs?)\b/i
const YEAR_RANGE_RE = /(20\d{2}|19\d{2})\s*[-–—to]+\s*(20\d{2}|present|current|now)/gi

const INDIAN_CITIES = [
  'Bengaluru','Bangalore','Chennai','Coimbatore','Hyderabad','Mumbai','Pune','Delhi','Gurgaon','Gurugram',
  'Noida','Kolkata','Ahmedabad','Kochi','Cochin','Madurai','Trichy','Tiruchirappalli','Salem','Erode',
  'Tiruppur','Mysuru','Mysore','Thiruvananthapuram','Vizag','Visakhapatnam','Jaipur','Indore','Nagpur','Remote',
]

function detectSkills(text: string): string[] {
  const found: string[] = []
  for (const skill of SKILL_VOCABULARY) {
    // Escape regex specials in skill names (C++, C#, .NET, Node.js …)
    const escaped = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    const re = new RegExp(`(^|[^a-zA-Z0-9])${escaped}([^a-zA-Z0-9]|$)`, 'i')
    if (re.test(text)) found.push(skill)
  }
  return found.slice(0, 30)
}

function estimateExperience(text: string): number | undefined {
  const explicit = text.match(EXP_RE)
  if (explicit) {
    const years = parseInt(explicit[1]!, 10)
    if (years >= 0 && years <= 45) return years
  }
  // Sum distinct employment year ranges
  let total = 0
  let m: RegExpExecArray | null
  const nowYear = new Date().getFullYear()
  const re = new RegExp(YEAR_RANGE_RE.source, 'gi')
  while ((m = re.exec(text)) !== null) {
    const start = parseInt(m[1]!, 10)
    const end = /present|current|now/i.test(m[2]!) ? nowYear : parseInt(m[2]!, 10)
    if (end >= start && end - start <= 40) total += end - start
  }
  return total > 0 ? Math.min(total, 45) : undefined
}

function detectName(text: string): string | undefined {
  // First non-empty line that looks like a human name (≤5 words, letters only, not a heading)
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 8)
  for (const line of lines) {
    if (EMAIL_RE.test(line) || PHONE_RE.test(line)) continue
    if (/resume|curriculum|vitae|profile|summary/i.test(line)) continue
    const words = line.split(/\s+/)
    if (words.length >= 1 && words.length <= 5 && /^[A-Za-z.\s']+$/.test(line) && line.length <= 60) {
      return line.replace(/\s+/g, ' ')
    }
  }
  return undefined
}

function detectSection(text: string, headers: string[]): string | undefined {
  const lines = text.split(/\r?\n/)
  const headerRe = new RegExp(`^\\s*(${headers.join('|')})\\s*:?\\s*$`, 'i')
  const anyHeaderRe = /^\s*(experience|work history|employment|education|skills|projects|certifications|summary|objective|profile|achievements|languages)\s*:?\s*$/i
  const idx = lines.findIndex((l) => headerRe.test(l))
  if (idx === -1) return undefined
  const out: string[] = []
  for (let i = idx + 1; i < lines.length && out.join(' ').length < 400; i++) {
    if (anyHeaderRe.test(lines[i]!)) break
    if (lines[i]!.trim()) out.push(lines[i]!.trim())
  }
  return out.length ? out.join(' ').slice(0, 400) : undefined
}

function heuristicParse(text: string): ParsedResume {
  const compact = text.replace(/\u0000/g, ' ')
  return {
    name: detectName(compact),
    email: compact.match(EMAIL_RE)?.[0],
    phone: compact.match(PHONE_RE)?.[0]?.replace(/[\s-]/g, ''),
    summary: detectSection(compact, ['summary', 'objective', 'profile', 'about']),
    skills: detectSkills(compact),
    experienceYears: estimateExperience(compact),
    locations: INDIAN_CITIES.filter((c) => new RegExp(`\\b${c}\\b`, 'i').test(compact))
      .map((c) => (c === 'Bangalore' ? 'Bengaluru' : c === 'Cochin' ? 'Kochi' : c === 'Mysore' ? 'Mysuru' : c))
      .filter((c, i, a) => a.indexOf(c) === i)
      .slice(0, 4),
    education: detectSection(compact, ['education', 'academic', 'qualifications']),
    rawTextChars: compact.length,
  }
}

// ── Optional LLM enrichment ─────────────────────────────────────────────────

async function llmEnrich(text: string, base: ParsedResume): Promise<ParsedResume> {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': env.ANTHROPIC_API_KEY!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 600,
      messages: [
        {
          role: 'user',
          content: `Extract from this resume as strict JSON with keys: name, headline (one line, role + years), summary (2 sentences max), skills (array, max 20), experienceYears (integer), locations (array of Indian cities), education (one line). Use null for unknown. Respond with JSON only, no markdown.\n\nRESUME:\n${text.slice(0, 12000)}`,
        },
      ],
    }),
    signal: AbortSignal.timeout(8000),
  })
  if (!res.ok) throw new Error(`LLM status ${res.status}`)
  const data = (await res.json()) as { content: Array<{ type: string; text?: string }> }
  const raw = data.content.find((c) => c.type === 'text')?.text ?? ''
  const parsed = JSON.parse(raw.replace(/```json|```/g, '').trim()) as Partial<ParsedResume>
  return {
    ...base,
    name: base.name ?? parsed.name ?? undefined,
    headline: parsed.headline ?? base.headline,
    summary: parsed.summary ?? base.summary,
    skills: Array.from(new Set([...(base.skills ?? []), ...((parsed.skills as string[]) ?? [])])).slice(0, 30),
    experienceYears: base.experienceYears ?? (typeof parsed.experienceYears === 'number' ? parsed.experienceYears : undefined),
    locations: base.locations.length ? base.locations : ((parsed.locations as string[]) ?? []).slice(0, 4),
    education: parsed.education ?? base.education,
  }
}

// ── Entry point ─────────────────────────────────────────────────────────────

export async function parseResume(buffer: Buffer, mimeType: string): Promise<ParseOutcome> {
  try {
    const text = await extractText(buffer, mimeType)
    if (!text || text.trim().length < 40) {
      return { status: 'FAILED', data: null, reason: 'Could not read text from this file (it may be a scanned image).' }
    }
    let parsed = heuristicParse(text)
    if (env.ANTHROPIC_API_KEY) {
      try {
        parsed = await llmEnrich(text, parsed)
      } catch (e) {
        logger.warn('LLM parse enrichment skipped', { error: e instanceof Error ? e.message : String(e) })
      }
    }
    return { status: 'PARSED', data: parsed }
  } catch (e) {
    logger.warn('resume parse failed', { error: e instanceof Error ? e.message : String(e) })
    return { status: 'FAILED', data: null, reason: 'We couldn’t auto-read this resume. You can fill the details manually.' }
  }
}
