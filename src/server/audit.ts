import { db } from './db'
import { logger } from './logger'

/**
 * Audit trail for sensitive actions (PRD FR-23, §21).
 * Fire-and-forget by default so audit writes never block or fail user actions;
 * pass a transaction client to make the write atomic with the action.
 */
export interface AuditInput {
  actorUserId?: string | null
  action: string
  entityType: string
  entityId?: string | null
  oldValue?: unknown
  newValue?: unknown
  ip?: string | null
}

type DbLike = Pick<typeof db, 'auditLog'>

export async function audit(input: AuditInput, client: DbLike = db): Promise<void> {
  try {
    await client.auditLog.create({
      data: {
        actorUserId: input.actorUserId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        oldValue: input.oldValue === undefined ? undefined : (input.oldValue as object),
        newValue: input.newValue === undefined ? undefined : (input.newValue as object),
        ip: input.ip ?? null,
      },
    })
  } catch (e) {
    logger.error('audit write failed', { action: input.action, error: e instanceof Error ? e.message : String(e) })
  }
}
