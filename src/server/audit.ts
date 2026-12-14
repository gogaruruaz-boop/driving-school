import 'server-only';
import { sql, type Queryable } from './db';
import { requestMeta, type CurrentUser } from './auth/session';

export async function audit(
  actor: Pick<CurrentUser, 'id' | 'role'> | null,
  action: string,
  entityType: string,
  entityId: string | null,
  change: { before?: unknown; after?: unknown } = {},
  db: Queryable = sql,
) {
  let meta: { ip?: string; userAgent?: string } = {};
  try {
    meta = await requestMeta();
  } catch {
    // outside a request (scripts, cron)
  }
  await db`
    insert into audit_logs (actor_id, actor_role, action, entity_type, entity_id, before, after, ip, user_agent)
    values (${actor?.id ?? null}, ${actor?.role ?? 'system'}, ${action}, ${entityType}, ${entityId},
      ${change.before === undefined ? null : db.json(change.before as never)},
      ${change.after === undefined ? null : db.json(change.after as never)},
      ${meta.ip ?? null}, ${meta.userAgent?.slice(0, 300) ?? null})
  `;
}
