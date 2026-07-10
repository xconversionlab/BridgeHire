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

const localDriver: StorageDriver = {
  async put(key, data) {
    const filePath = path.join(env.LOCAL_STORAGE_DIR, key)
    await mkdir(path.dirname(filePath), { recursive: true })
    await writeFile(filePath, data)
  },
  async get(key) {
    try {
      return await readFile(path.join(env.LOCAL_STORAGE_DIR, key))
    } catch {
      throw ApiError.notFound('File not found in storage.')
    }
  },
  async delete(key) {
    await unlink(path.join(env.LOCAL_STORAGE_DIR, key)).catch(() => {})
  },
}

function s3Url(key: string): string {
  const endpoint = env.S3_ENDPOINT ?? `https://s3.${env.S3_REGION}.amazonaws.com`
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
