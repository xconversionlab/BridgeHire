import { handler, ok } from '@/server/http'
import { requireRole } from '@/server/auth/guards'
import { uploadResume } from '@/server/services/seekers'
import { ApiError } from '@/server/errors'

export const POST = handler(async (req) => {
  const user = await requireRole('SEEKER')
  const form = await req.formData().catch(() => { throw ApiError.badRequest('Send the resume as multipart form data.') })
  const file = form.get('file')
  if (!(file instanceof File)) throw ApiError.badRequest('Attach a resume file under the "file" field.')
  return ok(await uploadResume(user.id, file))
})
