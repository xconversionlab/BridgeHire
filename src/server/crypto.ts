import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'
import { env } from './env'

/**
 * App-layer cryptography:
 *  - AES-256-GCM field encryption for KYC identifiers (PRD §13 "encrypted or hashed where possible")
 *  - HMAC token hashing for sessions / OTPs / invites (never store raw secrets)
 */

function key(): Buffer {
  const raw = Buffer.from(env.APP_ENCRYPTION_KEY, 'base64')
  if (raw.length >= 32) return raw.subarray(0, 32)
  // Derive a stable 32-byte key from shorter material (dev convenience)
  return createHash('sha256').update(env.APP_ENCRYPTION_KEY).digest()
}

export function encryptField(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key(), iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `enc.v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${enc.toString('base64url')}`
}

export function decryptField(stored: string): string {
  const parts = stored.split('.')
  if (parts.length !== 5 || parts[0] !== 'enc' || parts[1] !== 'v1') {
    // Legacy/plain value — return as-is (defensive)
    return stored
  }
  const [, , ivB64, tagB64, dataB64] = parts
  const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(ivB64!, 'base64url'))
  decipher.setAuthTag(Buffer.from(tagB64!, 'base64url'))
  return Buffer.concat([decipher.update(Buffer.from(dataB64!, 'base64url')), decipher.final()]).toString('utf8')
}

/** Opaque random token (returned to client once); store only its hash. */
export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString('base64url')
}

export function hashToken(token: string): string {
  return createHmac('sha256', env.SESSION_SECRET).update(token).digest('hex')
}

export function generateOtp(): string {
  return String(randomInt(0, 1000000)).padStart(6, '0')
}

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a)
  const bb = Buffer.from(b)
  if (ab.length !== bb.length) return false
  return timingSafeEqual(ab, bb)
}
