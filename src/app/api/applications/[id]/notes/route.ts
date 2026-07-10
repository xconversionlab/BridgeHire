import { handler, ok, parseBody } from '@/server/http'
import { requireVerifiedOrg } from '@/server/auth/guards'
import { noteSchema } from '@/lib/validation'
import { addNote } from '@/server/services/applications'

export const POST = handler<{ params: Promise<{ id: string }> }>(async (req, ctx) => {
  const { id } = await ctx.params
  const orgCtx = await requireVerifiedOrg()
  const { body } = await parseBody(req, noteSchema)
  return ok(await addNote(orgCtx.org.id, orgCtx.user.id, id, body), { status: 201 })
})
