import { handler } from '@/server/http'
import { ApiError } from '@/server/errors'

/** Accounts are created only after an email code is verified. */
export const POST = handler(async () => {
  throw ApiError.badRequest('Create your account with the email code. You can add a password after you sign in.')
})