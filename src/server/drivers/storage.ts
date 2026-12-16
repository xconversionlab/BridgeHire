import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { env } from '../env'
import { ApiError } from '../errors'

/**
 * File storage driver (PRD §13/§19: resumes + KYC docs in object storage,
 * access ONLY through short-lived authorized routes — no public URLs).
 *  - local: filesystem under LOCAL_STORAGE_DIR (development / single-node)
 *  - s3: any S3-compatible store (AWS S3 / R2 / Supabase Storage) signed with
 *    aws4fetch (SigV4) — no heavyweight AWS SDK dependency.
 * All reads/writes go through this module; the /api/files/* routes enforce
 * the PRD §19 access rule before ever touching storage.
 */

export const RESUME_MAX_BYTES = 5 * 1024 * 1024 // 5 MB (PRD FR-6)
export const KYC_MAX_BYTES = 8 * 1024 * 1024

export const RESUME_MIME_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
}

export const KYC_MIME_TYPES: Record<string, string> = {
  'application/pdf': 'pdf',
  'image/jpeg': 'jpg',
  'image/png': 'png',
}

export function buildFileKey(prefix: 'resumes' | 'kyc', ownerId: string, ext: string): string {
  return `${prefix}/${ownerId}/${randomUUID()}.${ext}`
}

interface StorageDriver {
  put(key: string, data: Buffer, contentType: string): Promise<void>
  get(key: string): Promise<Buffer>
  delete(key: string): Promise<void>
}

function safeLocalPath(key: string): string {
  if (!key || key.includes('..') || key.startsWith('/') || key.includes('\\') || key.includes('\0')) {
    throw ApiError.badRequest('Invalid file reference.')
  }
  const root = path.resolve(env.LOCAL_STORAGE_DIR)
  const full = path.resolve(root, key)
  if (full !== root && !full.startsWith(root + path.sep)) {
    throw ApiError.badRequest('Invalid file reference.')
  }
  return full
}

const localDriver: StorageDriver = {
  async put(key, data) {
    const filePath = safeLocalPath(key)
    await mkdir(path.dirname(filePath), { recursive: true })
    await writeFile(filePath, data)
  },
  async get(key) {
    try {
      return await readFile(safeLocalPath(key))
    } catch (error) {
      if (error instanceof ApiError) throw error
      throw ApiError.notFound('File not found in storage.')
    }
  },
  async delete(key) {
    try {
      await unlink(safeLocalPath(key))
    } catch {
      /* already gone */
    }
  },
}

function s3Url(key: string): string {
  const endpoint = env.S3_ENDPOINT || `https://s3.${env.S3_REGION}.amazonaws.com`
  return `${endpoint.replace(/\/$/, '')}/${env.S3_BUCKET}/${key}`
}

async function s3Client() {
  const { AwsClient } = await import('aws4fetch')
  return new AwsClient({
    accessKeyId: env.S3_ACCESS_KEY_ID!,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY!,
    region: env.S3_REGION,
    service: 's3',
  })
}

const s3Driver: StorageDriver = {
  async put(key, data, contentType) {
    const aws = await s3Client()
    const res = await aws.fetch(s3Url(key), {
      method: 'PUT',
      headers: { 'Content-Type': contentType },
      body: new Uint8Array(data),
    })
    if (!res.ok) throw new ApiError('INTERNAL', `Storage upload failed (${res.status}).`)
  },
  async get(key) {
    const aws = await s3Client()
    const res = await aws.fetch(s3Url(key))
    if (res.status === 404) throw ApiError.notFound('File not found in storage.')
    if (!res.ok) throw new ApiError('INTERNAL', `Storage read failed (${res.status}).`)
    return Buffer.from(await res.arrayBuffer())
  },
  async delete(key) {
    const aws = await s3Client()
    await aws.fetch(s3Url(key), { method: 'DELETE' }).catch(() => {})
  },
}

export const storage: StorageDriver = env.STORAGE_DRIVER === 's3' ? s3Driver : localDriver

/** Validate an uploaded file against size + MIME allow-list. Returns extension. */
export function validateUpload(
  file: { size: number; type: string },
  allowed: Record<string, string>,
  maxBytes: number,
): string {
  if (file.size > maxBytes) {
    throw new ApiError('PAYLOAD_TOO_LARGE', `File is too large. Maximum size is ${Math.round(maxBytes / (1024 * 1024))} MB.`)
  }
  const ext = allowed[file.type]
  if (!ext) {
    throw new ApiError('UNSUPPORTED_FILE', `Unsupported file type. Allowed: ${Object.values(allowed).map((e) => e.toUpperCase()).join(', ')}.`)
  }
  return ext
}

/** Reject files whose bytes do not match the claimed type. */
export function assertFileSignature(buffer: Buffer, ext: string): void {
  const head = buffer.subarray(0, 8)
  const ok =
    (ext === 'pdf' && buffer.subarray(0, 5).toString('utf8') === '%PDF-') ||
    (ext === 'docx' && head[0] === 0x50 && head[1] === 0x4b) ||
    (ext === 'jpg' && head[0] === 0xff && head[1] === 0xd8) ||
    (ext === 'png' && head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47)
  if (!ok) {
    throw new ApiError('UNSUPPORTED_FILE', 'The file contents do not match an allowed document type.')
  }
}
