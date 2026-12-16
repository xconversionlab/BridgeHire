/**
 * BridgeHire smoke test — exercises the real HTTP API end-to-end against a
 * running server + seeded DB. Not a unit test: it verifies the wiring works.
 *
 * Run:  BASE=http://localhost:3000 tsx scripts/smoke.ts
 */
const BASE = process.env.BASE ?? 'http://localhost:3000'
const SEED_PASSWORD = process.env.SEED_PASSWORD ?? 'Bridge@123'

function assertLocalTarget(base: string) {
  let host = ''
  try { host = new URL(base).hostname } catch { host = '' }
  if (host !== 'localhost' && host !== '127.0.0.1' && host !== '::1') {
    console.error(`Refusing to run smoke against non-local host "${host || 'unknown'}".`)
    process.exit(1)
  }
}
assertLocalTarget(BASE)

let pass = 0
let fail = 0
const failures: string[] = []

function check(name: string, cond: boolean, detail?: string) {
  if (cond) {
    pass++
    console.log(`  ✓ ${name}`)
  } else {
    fail++
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

/** Cookie jar per session. */
class Session {
  cookies: Record<string, string> = {}
  private cookieHeader() {
    return Object.entries(this.cookies).map(([k, v]) => `${k}=${v}`).join('; ')
  }
  private store(res: Response) {
    const sc = res.headers.get('set-cookie')
    if (!sc) return
    // naive parse: name=value; ...
    for (const part of sc.split(/,(?=[^ ;]+=)/)) {
      const m = part.match(/^\s*([^=]+)=([^;]*)/)
      if (m) this.cookies[m[1]!.trim()] = m[2]!
    }
  }
  async req(method: string, path: string, body?: unknown, isForm = false) {
    const headers: Record<string, string> = {}
    const cookie = this.cookieHeader()
    if (cookie) headers['Cookie'] = cookie
    let payload: BodyInit | undefined
    if (isForm) payload = body as FormData
    else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body) }
    const res = await fetch(`${BASE}${path}`, { method, headers, body: payload, redirect: 'manual' })
    this.store(res)
    const ct = res.headers.get('content-type') ?? ''
    const data = ct.includes('application/json') ? await res.json().catch(() => null) : await res.text()
    return { status: res.status, data }
  }
  get = (p: string) => this.req('GET', p)
  post = (p: string, b?: unknown) => this.req('POST', p, b)
  patch = (p: string, b?: unknown) => this.req('PATCH', p, b)
  del = (p: string) => this.req('DELETE', p)
}

// Production prohibits the universal OTP. Use only the existing seeded, verified
// accounts for this offline HTTP suite; live email delivery is a separate check.
async function loginSeeded(s: Session, email: string) {
  return s.post('/api/auth/login', { email, password: SEED_PASSWORD })
}

async function main() {
  console.log(`\n🔥 BridgeHire smoke test → ${BASE}\n`)

  // ── Health ──────────────────────────────────────────────────────────────
  console.log('Health & public')
  const health = await new Session().get('/api/health')
  check('health endpoint ok', health.status === 200 && health.data?.data?.status === 'healthy')

  const anon = new Session()
  const forbiddenOtp = await anon.post('/api/auth/otp/verify', { email: 'arjun.k@example.com', code: '000000' })
  check('production rejects universal OTP', forbiddenOtp.status >= 400)
  const legacyRegister = await anon.post('/api/auth/register', {})
  check('legacy registration rejected', legacyRegister.status === 400)
  const publicJobs = await anon.get('/api/jobs?sort=recent')
  check('public job search returns jobs', publicJobs.status === 200 && Array.isArray(publicJobs.data?.data?.jobs) && publicJobs.data.data.jobs.length > 0, `got ${publicJobs.data?.data?.jobs?.length}`)
  const firstJob = publicJobs.data?.data?.jobs?.[0]
  check('public jobs are verified-only (have org)', !!firstJob?.org?.slug)

  const jobDetail = firstJob ? await anon.get(`/api/jobs/${firstJob.id}`) : { status: 0, data: null }
  check('public job detail loads', jobDetail.status === 200 && jobDetail.data?.data?.id === firstJob?.id)

  // ── Seeker flow ─────────────────────────────────────────────────────────
  console.log('\nSeeker flow')
  const seeker = new Session()
  const sLogin = await loginSeeded(seeker, 'arjun.k@example.com') // Arjun
  check('seeker seeded password login', sLogin.status === 200 && sLogin.data?.data?.role === 'SEEKER')

  const me = await seeker.get('/api/me')
  check('seeker /me returns profile', me.status === 200 && me.data?.data?.user?.role === 'SEEKER')

  const myApps = await seeker.get('/api/applications/mine')
  check('seeker sees own applications', myApps.status === 200 && Array.isArray(myApps.data?.data))
  const existingAppJobIds = new Set((myApps.data?.data ?? []).map((a: { job: { id: string } }) => a.job.id))

  // Find a job the seeker has NOT applied to
  const allJobs = (await seeker.get('/api/jobs?sort=recent&limit=20')).data?.data?.jobs ?? []
  const freshJob = allJobs.find((j: { id: string }) => !existingAppJobIds.has(j.id))
  check('found an un-applied job to test apply', !!freshJob)

  let newAppId: string | null = null
  if (freshJob) {
    const apply = await seeker.post('/api/applications', { jobId: freshJob.id, seekerNote: 'Smoke test application.' })
    check('seeker can apply to a job', (apply.status === 200 || apply.status === 201) && !!apply.data?.data?.id, `status ${apply.status}`)
    newAppId = apply.data?.data?.id ?? null

    // Duplicate prevention
    const dup = await seeker.post('/api/applications', { jobId: freshJob.id })
    check('duplicate application rejected (409)', dup.status === 409 && dup.data?.error?.code === 'DUPLICATE_APPLICATION', `status ${dup.status}, code ${dup.data?.error?.code}`)
  }

  // Application detail + timeline
  if (newAppId) {
    const appDetail = await seeker.get(`/api/applications/${newAppId}`)
    check('application detail has event timeline', appDetail.status === 200 && Array.isArray(appDetail.data?.data?.events) && appDetail.data.data.events.length >= 1)
  }

  // Seeker dashboard
  const sDash = await seeker.get('/api/dashboard/seeker')
  check('seeker dashboard loads', sDash.status === 200 && typeof sDash.data?.data?.profile?.completenessScore === 'number')

  // Notifications
  const sNotif = await seeker.get('/api/notifications')
  check('seeker notifications load', sNotif.status === 200 && Array.isArray(sNotif.data?.data?.items))

  // ── Consultancy flow ────────────────────────────────────────────────────
  console.log('\nConsultancy flow')
  const consult = new Session()
  const cLogin = await loginSeeded(consult, 'rahul@apextalent.in') // Rahul (Apex owner)
  check('consultancy seeded password login', cLogin.status === 200 && cLogin.data?.data?.role === 'CONSULTANCY')

  const org = await consult.get('/api/org')
  check('org is verified', org.status === 200 && org.data?.data?.verificationStatus === 'VERIFIED')
  check('org owner role matches settings contract', org.data?.data?.myRole === 'OWNER')

  const orgJobs = await consult.get('/api/org/jobs')
  check('consultancy sees own jobs', orgJobs.status === 200 && Array.isArray(orgJobs.data?.data) && orgJobs.data.data.length > 0)

  const pipeline = await consult.get('/api/pipeline')
  check('consultancy pipeline loads with candidates', pipeline.status === 200 && Array.isArray(pipeline.data?.data?.candidates) && pipeline.data.data.candidates.length > 0, `${pipeline.data?.data?.candidates?.length} candidates`)

  // Pick a candidate in NEW to move
  const candidates = pipeline.data?.data?.candidates ?? []
  const movable = candidates.find((c: { status: string }) => c.status === 'NEW') ?? candidates[0]
  check('found a candidate to move', !!movable)

  if (movable) {
    const detail = await consult.get(`/api/pipeline/candidates/${movable.id}`)
    check('candidate detail loads with match breakdown', detail.status === 200 && !!detail.data?.data?.matchDetail)

    const version = detail.data?.data?.version ?? movable.version
    const move = await consult.patch(`/api/applications/${movable.id}/status`, { toStatus: 'SCREENING', version })
    const moved = move.status === 200 || (movable.status === 'SCREENING')
    check('status change (advance stage) works', moved, `status ${move.status} ${JSON.stringify(move.data?.error ?? '')}`)

    // Stale version → conflict
    const stale = await consult.patch(`/api/applications/${movable.id}/status`, { toStatus: 'SHORTLISTED', version: 0 })
    check('stale version rejected (409 STALE_UPDATE)', stale.status === 409 && stale.data?.error?.code === 'STALE_UPDATE', `status ${stale.status}, code ${stale.data?.error?.code}`)

    // Add a note
    const note = await consult.post(`/api/applications/${movable.id}/notes`, { body: 'Smoke test note.' })
    check('add note to candidate', note.status === 200 || note.status === 201)

    // Reject requires reason
    const badReject = await consult.patch(`/api/applications/${movable.id}/status`, { toStatus: 'REJECTED', version: (detail.data?.data?.version ?? 1) + 1 })
    check('reject without reason rejected', badReject.status >= 400, `status ${badReject.status}`)
  }

  // Analytics
  const analytics = await consult.get('/api/analytics?days=90')
  check('analytics payload assembles', analytics.status === 200 && Array.isArray(analytics.data?.data?.funnel) && !!analytics.data?.data?.totals)

  // Talent search (applied scope)
  const talent = await consult.get('/api/talent/search?scope=applied')
  check('talent search (applied) works', talent.status === 200 && Array.isArray(talent.data?.data?.results))

  // Team
  const team = await consult.get('/api/org/invites')
  check('team endpoint returns members', team.status === 200 && Array.isArray(team.data?.data?.members) && team.data.data.members.length >= 1)

  // Create a new job
  const createJob = await consult.post('/api/jobs', {
    title: 'Smoke Test Engineer', description: 'This is a smoke-test job posting created via the API to verify the create flow works end to end.',
    mustSkills: ['React', 'TypeScript'], goodSkills: ['Node.js'], minExpYears: 2, maxExpYears: 6,
    jobType: 'FULL_TIME', locations: ['Remote'], salaryDisclosed: true, salaryMin: 1200000, salaryMax: 2000000, status: 'OPEN',
  })
  check('consultancy can create a job', (createJob.status === 200 || createJob.status === 201) && !!createJob.data?.data?.id, `status ${createJob.status} ${JSON.stringify(createJob.data?.error ?? '')}`)

  // ── Admin flow ──────────────────────────────────────────────────────────
  console.log('\nAdmin flow')
  const adminS = new Session()
  const aLogin = await loginSeeded(adminS, 'admin@bridgehire.in')
  check('admin seeded password login', aLogin.status === 200 && aLogin.data?.data?.role === 'ADMIN')

  const stats = await adminS.get('/api/admin/stats')
  check('admin platform stats load', stats.status === 200 && typeof stats.data?.data?.users?.total === 'number')

  const queue = await adminS.get('/api/admin/verification-queue?filter=PENDING')
  check('admin verification queue loads', queue.status === 200 && Array.isArray(queue.data?.data))
  const pendingOrg = (queue.data?.data ?? []).find((o: { verificationStatus: string }) => o.verificationStatus === 'PENDING')
  check('has a pending org to verify', !!pendingOrg)
  check('verification queue supplies owner and document count', !!pendingOrg?.owner?.fullName && typeof pendingOrg?.kycCount === 'number')

  if (pendingOrg) {
    const review = await adminS.get(`/api/admin/orgs/${pendingOrg.id}`)
    const gst = review.data?.data?.gstNumber ?? ''
    check('admin can view decrypted org for review', review.status === 200 && !!review.data?.data?.owner?.fullName && /^[0-9]{2}[A-Z0-9]{13}$/.test(gst), `gst=${JSON.stringify(gst).slice(0, 40)}`)

    const verify = await adminS.post(`/api/admin/orgs/${pendingOrg.id}/verify`, { decision: 'VERIFIED', notes: 'Smoke test verification.' })
    check('admin can verify a consultancy', verify.status === 200, `status ${verify.status}`)
  }

  const users = await adminS.get('/api/admin/users?limit=10')
  check('admin user list loads', users.status === 200 && Array.isArray(users.data?.data?.users))

  const audit = await adminS.get('/api/admin/audit-logs')
  check('admin audit log loads', audit.status === 200 && Array.isArray(audit.data?.data?.logs) && audit.data.data.logs.length > 0)

  const flags = await adminS.get('/api/admin/flags?status=OPEN')
  check('admin flags list loads', flags.status === 200 && Array.isArray(flags.data?.data))

  // Trust journey: use the consultancy just approved, a newly posted job, and
  // the same candidate throughout. No live email delivery is asserted here.
  console.log('\nPlacement and isolation journey')
  const pending = new Session()
  const otherSeeker = new Session()
  check('newly verified owner login', (await loginSeeded(pending, 'vikram@northstar.in')).status === 200)
  check('other seeker login', (await loginSeeded(otherSeeker, 'divya.s@example.com')).status === 200)
  const jobInput = {
    title: 'Audit Journey Engineer', description: 'A local audit job to verify the complete placement and isolation journey.',
    mustSkills: ['React'], goodSkills: ['TypeScript'], minExpYears: 1, maxExpYears: 5,
    jobType: 'FULL_TIME', locations: ['Remote'], salaryDisclosed: false, status: 'OPEN',
  }
  const posted = await pending.post('/api/jobs', jobInput)
  const jobId = posted.data?.data?.id
  check('approved consultancy posts job', posted.status === 201 && !!jobId, `status ${posted.status}`)
  if (jobId) {
    check('same-org duplicate blocked', (await pending.post('/api/jobs', jobInput)).status === 409)
    check('save job', (await seeker.post('/api/saved-jobs', { jobId })).status === 200)
    check('saved job visible only to owner', (await seeker.get('/api/saved-jobs')).data?.data?.some((r: any) => r.job.id === jobId) && !(await otherSeeker.get('/api/saved-jobs')).data?.data?.some((r: any) => r.job.id === jobId))
    const apply = await seeker.post('/api/applications', { jobId })
    const id = apply.data?.data?.id
    check('candidate applies to newly verified org', apply.status === 201 && !!id, `status ${apply.status}`)
    if (id) {
      check('other seeker cannot see application', (await otherSeeker.get(`/api/applications/${id}`)).status === 404)
      check('other org cannot access candidate', (await consult.get(`/api/pipeline/candidates/${id}`)).status === 404)
      check('other org cannot move candidate', (await consult.patch(`/api/applications/${id}/status`, { status: 'JOINED' })).status === 404)
      check('candidate cannot confirm before joined', (await seeker.post(`/api/applications/${id}/placement`)).status === 400)
      const move = async (status: string) => {
        const r = await pending.patch(`/api/applications/${id}/status`, { status })
        check(`move to ${status}`, r.status === 200 && r.data?.data?.application?.status === status, `status ${r.status}`)
      }
      await move('SHORTLISTED')
      const interview = await pending.post(`/api/applications/${id}/interview`, { scheduledAt: new Date(Date.now() + 86400000).toISOString(), mode: 'VIDEO', detail: 'Local audit interview' })
      check('interview scheduled', interview.status === 200)
      await move('INTERVIEWED')
      await move('OFFER_EXTENDED')
      await move('OFFER_ACCEPTED')
      await pending.patch(`/api/applications/${id}/tags`, { tags: ['internal-only'] })
      await pending.post(`/api/applications/${id}/notes`, { body: 'internal-only note' })
      await move('JOINED')
      const before = await seeker.get(`/api/applications/${id}`)
      check('joined requires candidate confirmation', !!before.data?.data?.placement?.recruiterConfirmedAt && !before.data?.data?.placement?.seekerConfirmedAt)
      check('private tags and notes absent from seeker detail', !('tags' in (before.data?.data ?? {})) && !('notes' in (before.data?.data ?? {})))
      check('other seeker cannot confirm placement', (await otherSeeker.post(`/api/applications/${id}/placement`)).status === 404)
      const confirm = await seeker.post(`/api/applications/${id}/placement`)
      check('candidate confirms placement', confirm.status === 200 && !!confirm.data?.data?.seekerConfirmedAt)
      const stats = await pending.get(`/api/analytics?jobId=${jobId}`)
      check('conversion hidden below ten applications', stats.status === 200 && stats.data?.data?.totals?.conversionRate === null)
    }
    const gst = await pending.patch('/api/org', { gstNumber: '33ABCDE1234F1Z5' })
    check('GST change returns verified consultancy to pending', gst.status === 200 && gst.data?.data?.verificationStatus === 'PENDING' && !('gstNumberEnc' in (gst.data?.data ?? {})))
    check('pending consultancy cannot post', (await pending.post('/api/jobs', { ...jobInput, title: 'Blocked pending job' })).status >= 400)
    check('pending consultancy job no longer public', (await anon.get(`/api/jobs/${jobId}`)).status === 404)
  }

  // ── Authorization checks ────────────────────────────────────────────────
  console.log('\nAuthorization')
  const seekerHitsAdmin = await seeker.get('/api/admin/stats')
  check('seeker blocked from admin endpoint', seekerHitsAdmin.status === 403 || seekerHitsAdmin.status === 401, `status ${seekerHitsAdmin.status}`)

  const anonHitsMe = await anon.get('/api/me')
  check('anon /me returns null user (not 500)', anonHitsMe.status === 200 && anonHitsMe.data?.data?.user === null)

  const anonHitsPipeline = await anon.get('/api/pipeline')
  check('anon blocked from pipeline', anonHitsPipeline.status === 401 || anonHitsPipeline.status === 403, `status ${anonHitsPipeline.status}`)

  // ── Result ──────────────────────────────────────────────────────────────
  console.log(`\n${'━'.repeat(52)}`)
  console.log(`  ${pass} passed, ${fail} failed`)
  if (failures.length) {
    console.log(`\n  Failures:`)
    for (const f of failures) console.log(`    · ${f}`)
  }
  console.log(`${'━'.repeat(52)}\n`)
  process.exit(fail > 0 ? 1 : 0)
}

main().catch((e) => {
  console.error('Smoke test crashed:', e)
  process.exit(1)
})
