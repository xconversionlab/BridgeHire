/**
 * BridgeHire seed — a realistic, demo-ready dataset.
 *
 * Creates: 1 admin, 3 consultancies (2 verified with owners + recruiters, 1
 * pending with KYC docs), ~8 seekers with parsed profiles + resume files,
 * ~10 jobs, and ~30 applications spread across every pipeline stage with
 * event history, notes, notifications and audit logs.
 *
 * Run:  tsx prisma/seed.ts   (or `npm run db:seed`)
 * All phone accounts accept the dev OTP (default 000000). Password accounts
 * use SEED_PASSWORD (default Bridge@123).
 */
import { PrismaClient, NotificationType, type ApplicationStatus } from '@prisma/client'
import { PrismaPg } from '@prisma/adapter-pg'
import { config } from 'dotenv'
import bcrypt from 'bcryptjs'
import { createCipheriv, randomBytes, createHash } from 'node:crypto'
import { writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'

config()

const connectionString = process.env.DATABASE_URL!
const adapter = new PrismaPg({ connectionString })
const db = new PrismaClient({ adapter })

const SEED_PASSWORD = process.env.SEED_PASSWORD ?? 'Bridge@123'
const STORAGE_DIR = process.env.LOCAL_STORAGE_DIR ?? path.join(process.cwd(), '.data/uploads')

// ── crypto (exact mirror of src/server/crypto.ts encryptField) ───────────────
function encKey(): Buffer {
  const material = process.env.APP_ENCRYPTION_KEY ?? ''
  const raw = Buffer.from(material, 'base64')
  if (raw.length >= 32) return raw.subarray(0, 32)
  return createHash('sha256').update(material).digest()
}
function encryptField(plain: string): string {
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', encKey(), iv)
  const enc = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `enc.v1.${iv.toString('base64url')}.${tag.toString('base64url')}.${enc.toString('base64url')}`
}

// ── helpers ─────────────────────────────────────────────────────────────────
const lpa = (n: number) => Math.round(n * 100_000)
const daysAgo = (n: number) => new Date(Date.now() - n * 86_400_000)
const pick = <T>(arr: T[], i: number) => arr[i % arr.length]!
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

function assertDisposableDatabase() {
  const raw = process.env.DATABASE_URL ?? ''
  let host = ''
  try {
    host = new URL(raw).hostname
  } catch {
    host = ''
  }
  const local = host === 'localhost' || host === '127.0.0.1' || host === '::1'
  if (!local) {
    console.error(`Refusing to wipe the database at "${host || 'unknown'}". Seed only runs against localhost.`)
    process.exit(1)
  }
}

async function writeResumeFile(key: string, name: string, content: string) {
  const full = path.join(STORAGE_DIR, key)
  await mkdir(path.dirname(full), { recursive: true })
  await writeFile(full, content, 'utf8')
  return name
}

// Seeded addresses are fictional/unauthorized recipients. Keep in-app events
// enabled but explicitly disable every email notification, including in a
// production-shaped local smoke run. This does not change live-account defaults.
const defaultPrefs = Object.fromEntries(Object.values(NotificationType).map((type) => [type, { inApp: true, email: false }]))

async function main() {
  assertDisposableDatabase()
  console.log('🌱 Seeding BridgeHire…')
  const pwHash = await bcrypt.hash(SEED_PASSWORD, 12)

  // Clean slate (respect FK order)
  console.log('  · clearing existing data')
  await db.$transaction([
    db.auditLog.deleteMany(),
    db.notification.deleteMany(),
    db.applicationNote.deleteMany(),
    db.applicationEvent.deleteMany(),
    db.interview.deleteMany(),
    db.placementConfirmation.deleteMany(),
    db.savedJob.deleteMany(),
    db.application.deleteMany(),
    db.jobFlag.deleteMany(),
    db.job.deleteMany(),
    db.kycDocument.deleteMany(),
    db.orgInvite.deleteMany(),
    db.orgMembership.deleteMany(),
    db.consultancyOrg.deleteMany(),
    db.seekerProfile.deleteMany(),
    db.consentRecord.deleteMany(),
    db.emailToken.deleteMany(),
    db.otpCode.deleteMany(),
    db.session.deleteMany(),
    db.user.deleteMany(),
  ])

  // ── Admin ──────────────────────────────────────────────────────────────
  const admin = await db.user.create({
    data: {
      email: 'admin@bridgehire.in',
      phone: '+919000000001',
      passwordHash: pwHash,
      role: 'ADMIN',
      fullName: 'Aditi Rao',
      isEmailVerified: true,
      isPhoneVerified: true,
      notificationPrefs: defaultPrefs,
    },
  })
  console.log('  · admin created')

  // ── Consultancies ────────────────────────────────────────────────────────
  const orgSpecs = [
    {
      name: 'Apex Talent Solutions', city: 'Coimbatore', state: 'Tamil Nadu', pincode: '641012',
      description: 'Specialist tech recruitment across South India — product engineering, data, and design roles for funded startups and GCCs.',
      website: 'https://apextalent.example.in', verified: true,
      gst: '33AABCA1234C1Z9', pan: 'AABCA1234C',
      owner: { fullName: 'Rahul Menon', email: 'rahul@apextalent.in', phone: '+919000000010' },
      recruiters: [{ fullName: 'Sneha Iyer', email: 'sneha@apextalent.in', phone: '+919000000011' }],
    },
    {
      name: 'BlueBridge Staffing', city: 'Bengaluru', state: 'Karnataka', pincode: '560095',
      description: 'Full-stack and cloud hiring partner. We place engineers who ship.',
      website: 'https://bluebridge.example.in', verified: true,
      gst: '29AACCB5678D1Z2', pan: 'AACCB5678D',
      owner: { fullName: 'Priya Nair', email: 'priya@bluebridge.in', phone: '+919000000020' },
      recruiters: [{ fullName: 'Karthik Reddy', email: 'karthik@bluebridge.in', phone: '+919000000021' }],
    },
    {
      name: 'NorthStar Careers', city: 'Chennai', state: 'Tamil Nadu', pincode: '600096',
      description: 'Emerging consultancy focused on early-career and mid-level IT placements.',
      website: 'https://northstar.example.in', verified: false,
      gst: '33AADCN9012E1Z5', pan: 'AADCN9012E',
      owner: { fullName: 'Vikram Shah', email: 'vikram@northstar.in', phone: '+919000000030' },
      recruiters: [],
    },
  ]

  const orgs: { id: string; ownerId: string; recruiterIds: string[]; verified: boolean; name: string }[] = []

  for (const spec of orgSpecs) {
    const owner = await db.user.create({
      data: {
        email: spec.owner.email, phone: spec.owner.phone, passwordHash: pwHash, role: 'CONSULTANCY',
        fullName: spec.owner.fullName, isEmailVerified: true, isPhoneVerified: true, notificationPrefs: defaultPrefs,
      },
    })
    const org = await db.consultancyOrg.create({
      data: {
        ownerUserId: owner.id,
        name: spec.name, slug: slugify(spec.name), description: spec.description, website: spec.website,
        city: spec.city, state: spec.state, pincode: spec.pincode,
        gstNumberEnc: encryptField(spec.gst), panNumberEnc: encryptField(spec.pan),
        verificationStatus: spec.verified ? 'VERIFIED' : 'PENDING',
        verifiedAt: spec.verified ? daysAgo(40) : null,
        verificationNotes: spec.verified ? 'Documents verified.' : null,
      },
    })
    await db.orgMembership.create({ data: { orgId: org.id, userId: owner.id, orgRole: 'OWNER' } })

    const recruiterIds: string[] = []
    for (const r of spec.recruiters) {
      const rec = await db.user.create({
        data: {
          email: r.email, phone: r.phone, passwordHash: pwHash, role: 'CONSULTANCY',
          fullName: r.fullName, isEmailVerified: true, isPhoneVerified: true, notificationPrefs: defaultPrefs,
        },
      })
      await db.orgMembership.create({ data: { orgId: org.id, userId: rec.id, orgRole: 'RECRUITER' } })
      recruiterIds.push(rec.id)
    }

    // KYC docs (uploaded for all; the pending org relies on these for review)
    await db.kycDocument.create({
      data: { orgId: org.id, type: 'GST_CERTIFICATE', fileKey: `kyc/${org.id}/gst.pdf`, fileName: 'gst-certificate.pdf', mimeType: 'application/pdf', uploadedById: owner.id },
    })
    await db.kycDocument.create({
      data: { orgId: org.id, type: 'PAN_CARD', fileKey: `kyc/${org.id}/pan.pdf`, fileName: 'pan-card.pdf', mimeType: 'application/pdf', uploadedById: owner.id },
    })
    await writeResumeFile(`kyc/${org.id}/gst.pdf`, 'gst-certificate.pdf', `GST Certificate (demo) for ${spec.name}\nGSTIN: ${spec.gst}`)
    await writeResumeFile(`kyc/${org.id}/pan.pdf`, 'pan-card.pdf', `PAN Card (demo) for ${spec.name}\nPAN: ${spec.pan}`)

    orgs.push({ id: org.id, ownerId: owner.id, recruiterIds, verified: spec.verified, name: spec.name })
  }
  console.log(`  · ${orgs.length} consultancies created`)

  // ── Seekers ────────────────────────────────────────────────────────────
  const seekerSpecs = [
    { name: 'Arjun Krishnan', email: 'arjun.k@example.com', phone: '+919100000001', headline: 'Senior React Developer · 6 yrs', skills: ['React', 'TypeScript', 'Next.js', 'Node.js', 'GraphQL', 'AWS', 'Redux', 'Jest'], exp: 6, loc: 'Coimbatore', pref: ['Coimbatore', 'Bengaluru', 'Remote'], ctc: [18, 26], cur: 16, notice: 30 },
    { name: 'Divya Subramanian', email: 'divya.s@example.com', phone: '+919100000002', headline: 'Full-Stack Engineer · 4 yrs', skills: ['React', 'Node.js', 'PostgreSQL', 'TypeScript', 'Docker', 'Express'], exp: 4, loc: 'Chennai', pref: ['Chennai', 'Bengaluru'], ctc: [12, 18], cur: 11, notice: 60 },
    { name: 'Mohammed Faisal', email: 'faisal.m@example.com', phone: '+919100000003', headline: 'Backend Engineer · 5 yrs', skills: ['Java', 'Spring Boot', 'Microservices', 'Kafka', 'PostgreSQL', 'Kubernetes', 'AWS'], exp: 5, loc: 'Bengaluru', pref: ['Bengaluru', 'Hyderabad'], ctc: [16, 24], cur: 15, notice: 90 },
    { name: 'Lakshmi Venkatesh', email: 'lakshmi.v@example.com', phone: '+919100000004', headline: 'Frontend Developer · 3 yrs', skills: ['React', 'JavaScript', 'CSS', 'Tailwind', 'Figma', 'HTML'], exp: 3, loc: 'Coimbatore', pref: ['Coimbatore', 'Remote'], ctc: [8, 13], cur: 7, notice: 30 },
    { name: 'Rohan Desai', email: 'rohan.d@example.com', phone: '+919100000005', headline: 'DevOps Engineer · 7 yrs', skills: ['Kubernetes', 'Docker', 'Terraform', 'AWS', 'CI/CD', 'Python', 'Ansible', 'Prometheus'], exp: 7, loc: 'Pune', pref: ['Pune', 'Bengaluru', 'Remote'], ctc: [22, 32], cur: 20, notice: 60 },
    { name: 'Ananya Reddy', email: 'ananya.r@example.com', phone: '+919100000006', headline: 'Data Engineer · 4 yrs', skills: ['Python', 'Spark', 'Airflow', 'SQL', 'AWS', 'Snowflake', 'dbt'], exp: 4, loc: 'Hyderabad', pref: ['Hyderabad', 'Bengaluru'], ctc: [14, 20], cur: 13, notice: 45 },
    { name: 'Sanjay Pillai', email: 'sanjay.p@example.com', phone: '+919100000007', headline: 'Junior Full-Stack Dev · 2 yrs', skills: ['React', 'Node.js', 'MongoDB', 'JavaScript', 'Express'], exp: 2, loc: 'Chennai', pref: ['Chennai', 'Coimbatore'], ctc: [6, 10], cur: 5, notice: 15 },
    { name: 'Meera Joshi', email: 'meera.j@example.com', phone: '+919100000008', headline: 'Product Designer · 5 yrs', skills: ['Figma', 'UI Design', 'UX Research', 'Prototyping', 'Design Systems', 'Webflow'], exp: 5, loc: 'Bengaluru', pref: ['Bengaluru', 'Remote'], ctc: [15, 22], cur: 14, notice: 30 },
  ]

  const seekers: { id: string; userId: string; skills: string[]; exp: number }[] = []
  for (const s of seekerSpecs) {
    const user = await db.user.create({
      data: {
        email: s.email, phone: s.phone, passwordHash: pwHash, role: 'SEEKER',
        fullName: s.name, isEmailVerified: true, isPhoneVerified: true, notificationPrefs: defaultPrefs,
      },
    })
    const resumeKey = `resumes/${user.id}/resume.txt`
    await writeResumeFile(resumeKey, `${slugify(s.name)}-resume.txt`, `${s.name}\n${s.headline}\n\nSkills: ${s.skills.join(', ')}\nExperience: ${s.exp} years\nLocation: ${s.loc}\n`)

    const profile = await db.seekerProfile.create({
      data: {
        userId: user.id, fullName: s.name, headline: s.headline,
        summary: `${s.headline.split('·')[0]!.trim()} with ${s.exp} years of experience. Passionate about building great products and shipping quality work. Currently based in ${s.loc}.`,
        skills: s.skills, experienceYears: s.exp, currentLocation: s.loc, preferredLocations: s.pref,
        expectedCtcMin: lpa(s.ctc[0]!), expectedCtcMax: lpa(s.ctc[1]!), currentCtc: lpa(s.cur), noticePeriodDays: s.notice,
        resumeFileKey: resumeKey, resumeFileName: `${slugify(s.name)}-resume.txt`, resumeMimeType: 'text/plain',
        resumeUploadedAt: daysAgo(20), parseStatus: 'parsed',
        parsedData: { skills: s.skills, experienceYears: s.exp, locations: [s.loc] },
        completenessScore: 100,
        poolOptIn: ['Arjun Krishnan', 'Rohan Desai', 'Ananya Reddy', 'Meera Joshi'].includes(s.name),
      },
    })
    seekers.push({ id: profile.id, userId: user.id, skills: s.skills, exp: s.exp })
  }
  console.log(`  · ${seekers.length} seekers created`)

  // ── Jobs ───────────────────────────────────────────────────────────────
  const jobSpecs = [
    { org: 0, title: 'Senior React Developer', must: ['React', 'TypeScript', 'Next.js'], good: ['GraphQL', 'AWS', 'Redux'], min: 4, max: 8, type: 'FULL_TIME' as const, loc: ['Coimbatore', 'Bengaluru'], sal: [18, 28], desc: 'We are looking for a Senior React Developer to lead frontend architecture for a fast-growing SaaS product. You will own the component system, mentor juniors, and partner with design to ship polished interfaces.\n\nResponsibilities:\n• Architect and build scalable React/Next.js applications\n• Drive frontend best practices and code quality\n• Collaborate closely with product and design\n\nWhat we look for: strong TypeScript, deep React knowledge, and an eye for UX.' },
    { org: 0, title: 'Backend Engineer (Java)', must: ['Java', 'Spring Boot', 'Microservices'], good: ['Kafka', 'Kubernetes', 'AWS'], min: 3, max: 7, type: 'FULL_TIME' as const, loc: ['Coimbatore', 'Remote'], sal: [16, 24], desc: 'Join our backend team building resilient microservices at scale. You will design APIs, own services end-to-end, and help evolve our event-driven architecture.\n\nYou should be comfortable with Spring Boot, distributed systems, and writing clean, testable code.' },
    { org: 0, title: 'Product Designer', must: ['Figma', 'UI Design', 'Design Systems'], good: ['UX Research', 'Prototyping'], min: 3, max: 8, type: 'FULL_TIME' as const, loc: ['Bengaluru', 'Remote'], sal: [15, 24], desc: 'We need a Product Designer who can turn complex problems into simple, elegant experiences. You will own flows end-to-end, contribute to our design system, and work closely with engineering.' },
    { org: 1, title: 'Full-Stack Engineer', must: ['React', 'Node.js', 'PostgreSQL'], good: ['TypeScript', 'Docker', 'AWS'], min: 2, max: 6, type: 'FULL_TIME' as const, loc: ['Bengaluru', 'Chennai'], sal: [12, 20], desc: 'Build features across the stack for a high-growth fintech. From database schema to pixel-perfect UI, you will own it. We value engineers who care about the whole product.' },
    { org: 1, title: 'DevOps Engineer', must: ['Kubernetes', 'Docker', 'Terraform'], good: ['AWS', 'CI/CD', 'Prometheus'], min: 4, max: 9, type: 'FULL_TIME' as const, loc: ['Bengaluru', 'Remote'], sal: [22, 34], desc: 'Own our cloud infrastructure and developer platform. You will build CI/CD pipelines, manage Kubernetes clusters, and champion reliability and observability across the org.' },
    { org: 1, title: 'Data Engineer', must: ['Python', 'Spark', 'SQL'], good: ['Airflow', 'Snowflake', 'dbt'], min: 3, max: 7, type: 'FULL_TIME' as const, loc: ['Bengaluru', 'Hyderabad'], sal: [14, 22], desc: 'Design and build our data platform — pipelines, warehouse models, and the tooling that powers analytics and ML. Strong Python and SQL are a must.' },
    { org: 1, title: 'Frontend Developer (Contract)', must: ['React', 'JavaScript', 'CSS'], good: ['Tailwind', 'TypeScript'], min: 2, max: 5, type: 'CONTRACT' as const, loc: ['Remote'], sal: [10, 16], desc: 'A 6-month contract to help us ship a major product revamp. Strong React and CSS skills required. Remote-first, flexible hours.' },
    { org: 0, title: 'Engineering Manager', must: ['React', 'Node.js', 'Leadership'], good: ['AWS', 'Microservices'], min: 8, max: 14, type: 'FULL_TIME' as const, loc: ['Coimbatore'], sal: [35, 50], desc: 'Lead a team of 6-8 engineers building our core platform. You will balance people leadership, technical direction, and delivery. Prior EM experience and strong engineering background required.' },
    { org: 1, title: 'QA Automation Engineer', must: ['Selenium', 'JavaScript', 'Testing'], good: ['Cypress', 'CI/CD'], min: 3, max: 6, type: 'FULL_TIME' as const, loc: ['Bengaluru'], sal: [12, 18], desc: 'Build and maintain our automated test suites. You will own quality across web and API layers, and partner with dev teams to shift testing left.' },
    { org: 0, title: 'Junior Full-Stack Developer', must: ['React', 'Node.js', 'JavaScript'], good: ['MongoDB', 'Express'], min: 1, max: 3, type: 'FULL_TIME' as const, loc: ['Coimbatore', 'Chennai'], sal: [6, 11], desc: 'A great opportunity for an early-career developer to grow fast. You will work across the stack with mentorship from senior engineers. Solid fundamentals in JS, React and Node expected.' },
  ]

  const jobs: { id: string; orgIdx: number; must: string[]; good: string[]; min: number; max: number }[] = []
  for (let i = 0; i < jobSpecs.length; i++) {
    const j = jobSpecs[i]!
    const o = orgs[j.org]!
    // Only verified orgs get OPEN jobs; pending org has none (matches gating)
    if (!o.verified) continue
    const postedBy = o.recruiterIds[0] ?? o.ownerId
    const job = await db.job.create({
      data: {
        orgId: o.id, postedByUserId: postedBy, title: j.title, description: j.desc,
        mustSkills: j.must, goodSkills: j.good, minExpYears: j.min, maxExpYears: j.max,
        jobType: j.type, locations: j.loc, salaryDisclosed: true, salaryMin: lpa(j.sal[0]!), salaryMax: lpa(j.sal[1]!),
        status: 'OPEN', postedAt: daysAgo(25 - i), viewsCount: 40 + i * 17,
        expiresAt: i === 0 ? daysAgo(-5) : null, // first job expiring soon
      },
    })
    jobs.push({ id: job.id, orgIdx: j.org, must: j.must, good: j.good, min: j.min, max: j.max })
  }
  console.log(`  · ${jobs.length} jobs created`)

  // ── Applications across all stages ───────────────────────────────────────
  // Distribute stages so every column and terminal state is represented.
  const STAGE_PLAN: ApplicationStatus[] = [
    'NEW', 'NEW', 'SCREENING', 'SCREENING', 'SHORTLISTED', 'SHORTLISTED',
    'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFER_EXTENDED', 'OFFER_ACCEPTED',
    'JOINED', 'REJECTED', 'REJECTED', 'WITHDRAWN',
  ]
  const STAGE_ORDER: ApplicationStatus[] = ['NEW', 'SCREENING', 'SHORTLISTED', 'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFER_EXTENDED', 'OFFER_ACCEPTED', 'JOINED']

  // simple inline match (mirror matching weights loosely for realistic scores)
  function score(seekerSkills: string[], must: string[], good: string[], exp: number, min: number, max: number) {
    const set = new Set(seekerSkills.map((x) => x.toLowerCase()))
    const mustHit = must.filter((s) => set.has(s.toLowerCase())).length
    const goodHit = good.filter((s) => set.has(s.toLowerCase())).length
    const denom = 2 * must.length + good.length
    const skillScore = denom > 0 ? (2 * mustHit + goodHit) / denom : 0
    let expFit = 1
    if (exp < min) expFit = Math.max(0, 1 - (min - exp) / Math.max(min, 1))
    else if (exp > max) expFit = Math.max(0.4, 1 - (exp - max) / 10)
    return Math.round((skillScore * 0.75 + expFit * 0.25) * 100)
  }

  let appCount = 0
  let planIdx = 0
  const rejReasons = ['SALARY_MISMATCH', 'UNDERQUALIFIED', 'POSITION_FILLED', 'NOT_A_FIT', 'BETTER_OFFER'] as const

  // Each job gets 2-4 applicants; each seeker applies to a few jobs (respect unique [jobId,seekerId])
  for (let ji = 0; ji < jobs.length; ji++) {
    const job = jobs[ji]!
    const applicantCount = 2 + (ji % 3) // 2..4
    for (let k = 0; k < applicantCount; k++) {
      const seeker = pick(seekers, ji * 3 + k)
      // avoid dup (jobId, seekerId): skip if this seeker already applied to this job in this loop
      const exists = await db.application.findUnique({ where: { jobId_seekerId: { jobId: job.id, seekerId: seeker.id } } })
      if (exists) continue

      const target = STAGE_PLAN[planIdx % STAGE_PLAN.length]!
      planIdx++
      const appliedAt = daysAgo(20 - (ji % 10))
      const sc = score(seeker.skills, job.must, job.good, seeker.exp, job.min, job.max)
      const org = orgs[job.orgIdx]!
      const actor = org.recruiterIds[0] ?? org.ownerId

      const isRejected = target === 'REJECTED'
      const isWithdrawn = target === 'WITHDRAWN'
      const rejReason = isRejected ? pick([...rejReasons], planIdx) : null

      const app = await db.application.create({
        data: {
          jobId: job.id, seekerId: seeker.id, status: target,
          appliedAt, lastStatusChangeAt: daysAgo(Math.max(0, 18 - ji - k)),
          matchScore: sc,
          seekerNote: k === 0 ? 'I’m very interested in this role and believe my experience is a strong fit.' : null,
          expectedCtc: lpa(seeker.exp * 3 + 4),
          tags: k === 0 && (target === 'SHORTLISTED' || target === 'INTERVIEW_SCHEDULED') ? ['Strong fit', 'Fast mover'] : [],
          rejectionReason: rejReason,
          rejectionNote: isRejected ? 'Not moving forward at this stage.' : null,
          withdrawnReason: isWithdrawn ? 'Accepted another offer.' : null,
          version: 1,
        },
      })

      // Build event history: NEW → … → target (or terminal off-ramp)
      const events: { from: ApplicationStatus | null; to: ApplicationStatus; at: Date; actor: string | null; note?: string }[] = []
      events.push({ from: null, to: 'NEW', at: appliedAt, actor: null })
      if (isWithdrawn) {
        events.push({ from: 'NEW', to: 'WITHDRAWN', at: daysAgo(5), actor: null, note: 'Candidate withdrew' })
      } else if (isRejected) {
        // rejected somewhere along the way
        const upto = 1 + (planIdx % 3) // reject after screening/shortlist
        for (let s = 1; s <= upto; s++) {
          events.push({ from: STAGE_ORDER[s - 1]!, to: STAGE_ORDER[s]!, at: daysAgo(16 - s * 2), actor })
        }
        events.push({ from: STAGE_ORDER[upto]!, to: 'REJECTED', at: daysAgo(4), actor, note: rejReason ?? undefined })
      } else {
        const targetIdx = STAGE_ORDER.indexOf(target)
        for (let s = 1; s <= targetIdx; s++) {
          events.push({ from: STAGE_ORDER[s - 1]!, to: STAGE_ORDER[s]!, at: daysAgo(16 - s * 2), actor })
        }
      }
      for (const ev of events) {
        await db.applicationEvent.create({
          data: { applicationId: app.id, fromStatus: ev.from, toStatus: ev.to, note: ev.note, actorUserId: ev.actor, createdAt: ev.at },
        })
      }

      // A couple of notes on advanced candidates
      if (['SHORTLISTED', 'INTERVIEW_SCHEDULED', 'INTERVIEWED', 'OFFER_EXTENDED', 'OFFER_ACCEPTED', 'JOINED'].includes(target)) {
        await db.applicationNote.create({
          data: { applicationId: app.id, authorUserId: actor, body: 'Screened — strong communication and relevant experience. Moving forward.', createdAt: daysAgo(10) },
        })
        if (['INTERVIEWED', 'OFFER_EXTENDED', 'OFFER_ACCEPTED', 'JOINED'].includes(target)) {
          await db.applicationNote.create({
            data: { applicationId: app.id, authorUserId: org.ownerId, body: 'Interview went well. Technical round cleared comfortably.', createdAt: daysAgo(6) },
          })
        }
      }

      // Notifications: seeker gets application-confirmed + latest status
      await db.notification.create({
        data: {
          userId: seeker.userId, type: 'APPLICATION_CONFIRMED', title: 'Application submitted',
          body: `Your application was received.`, linkUrl: `/seeker/applications/${app.id}`,
          isRead: true, createdAt: appliedAt,
        },
      })
      if (target !== 'NEW' && !isWithdrawn) {
        await db.notification.create({
          data: {
            userId: seeker.userId, type: 'STATUS_CHANGED', title: 'Application update',
            body: `Your application moved to ${target.replace(/_/g, ' ').toLowerCase()}.`,
            linkUrl: `/seeker/applications/${app.id}`, isRead: target === 'JOINED' ? false : Math.random() > 0.5,
            createdAt: daysAgo(4),
          },
        })
      }
      appCount++
    }
  }
  console.log(`  · ${appCount} applications created (with events, notes, notifications)`)

  // Unread "new application" notifications for recruiters on a couple jobs
  for (const org of orgs.filter((o) => o.verified)) {
    const target = org.recruiterIds[0] ?? org.ownerId
    await db.notification.create({
      data: { userId: target, type: 'NEW_APPLICATION', title: 'New application', body: 'A new candidate applied to one of your roles.', linkUrl: '/consultancy/inbox', isRead: false, createdAt: daysAgo(1) },
    })
  }

  // ── A job flag for the admin moderation demo ─────────────────────────────
  if (jobs.length > 0) {
    await db.jobFlag.create({
      data: {
        jobId: jobs[jobs.length - 1]!.id, reporterUserId: seekers[0]!.userId,
        reason: 'MISLEADING', note: 'The salary range seems different from what was discussed.', status: 'OPEN',
      },
    })
  }

  // ── Audit logs ───────────────────────────────────────────────────────────
  for (const org of orgs.filter((o) => o.verified)) {
    await db.auditLog.create({
      data: { actor: { connect: { id: admin.id } }, action: 'ORG_VERIFIED', entityType: 'ConsultancyOrg', entityId: org.id, newValue: { name: org.name }, ip: '127.0.0.1', createdAt: daysAgo(40) },
    })
  }
  await db.auditLog.create({
    data: { actor: { connect: { id: admin.id } }, action: 'ADMIN_LOGIN', entityType: 'User', entityId: admin.id, ip: '127.0.0.1', createdAt: daysAgo(1) },
  })
  console.log('  · audit logs + flag created')

  // ── A pending team invite for the invite-flow demo ───────────────────────
  const inviteOrg = orgs[0]!
  await db.orgInvite.create({
    data: {
      orgId: inviteOrg.id, email: 'newrecruiter@apextalent.in', orgRole: 'RECRUITER',
      tokenHash: createHash('sha256').update('demo-invite-token').digest('hex'),
      invitedById: inviteOrg.ownerId, expiresAt: daysAgo(-7),
    },
  })

  console.log('\n✅ Seed complete!\n')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('  Sign-in credentials (dev OTP: 000000)')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log(`  Password for all accounts: ${SEED_PASSWORD}\n`)
  console.log('  ADMIN')
  console.log('    admin@bridgehire.in  /  +919000000001')
  console.log('\n  CONSULTANCY OWNERS (verified)')
  console.log('    rahul@apextalent.in  /  +919000000010   (Apex Talent)')
  console.log('    priya@bluebridge.in  /  +919000000020   (BlueBridge)')
  console.log('  CONSULTANCY (pending verification)')
  console.log('    vikram@northstar.in  /  +919000000030   (NorthStar)')
  console.log('\n  SEEKERS')
  console.log('    arjun.k@example.com  /  +919100000001')
  console.log('    divya.s@example.com  /  +919100000002')
  console.log('    …and 6 more (see prisma/seed.ts)')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
