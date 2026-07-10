import { handler, ok } from '@/server/http'
import { requireOrgOwner } from '@/server/auth/guards'
import { uploadKycDoc } from '@/server/services/orgs'
import { ApiError } from '@/server/errors'
import type { KycDocType } from '@prisma/client'

const DOC_TYPES = new Set(['GST_CERTIFICATE', 'PAN_CARD', 'BUSINESS_LICENSE', 'ADDRESS_PROOF', 'OTHER'])

export const POST = handler(async (req) => {
  const ctx = await requireOrgOwner()
  const form = await req.formData().catch(() => { throw ApiError.badRequest('Send the document as multipart form data.') })
  const file = form.get('file')
  const type = String(form.get('type') ?? '')
  if (!(file instanceof File)) throw ApiError.badRequest('Attach a document under the "file" field.')
  if (!DOC_TYPES.has(type)) throw ApiError.badRequest('Invalid document type.')
  const doc = await uploadKycDoc(ctx.org.id, ctx.user.id, type as KycDocType, file)
  return ok(doc, { status: 201 })
})
