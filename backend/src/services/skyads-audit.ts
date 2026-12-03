/**
 * Estrutura Digital Ads Audit Service
 * Writes events to both:
 *   - /companies/{companyId}/skyads/data/audit_log/{id}  (tenant-scoped)
 *   - /superadmin/skyads_audit/{id}  (global superadmin view)
 *
 * Event types: oauth_connected | oauth_error | permission_revoked | token_expired |
 *   rate_limited | api_error | external_change_detected | skyads_action_success | skyads_action_fail
 * Severity: info | warning | critical
 */

import { getDb } from '../config/firebase';

export type EstruturaDigitalAdsAuditEventType =
  | 'oauth_connected'
  | 'oauth_disconnected'
  | 'oauth_error'
  | 'permission_revoked'
  | 'token_expired'
  | 'rate_limited'
  | 'api_error'
  | 'external_change_detected'
  | 'skyads_action_success'
  | 'skyads_action_fail'
  | 'sync_complete'
  | 'sync_error'
  | 'entity_duplicated'
  | 'agent_decision_applied';

export type EstruturaDigitalAdsAuditSeverity = 'info' | 'warning' | 'critical';

export interface EstruturaDigitalAdsAuditEvent {
  companyId: string;
  companyName?: string;
  adAccountId?: string;
  platform?: string;
  eventType: EstruturaDigitalAdsAuditEventType;
  severity: EstruturaDigitalAdsAuditSeverity;
  message: string;
  details?: Record<string, unknown>;
  userId?: string;
  createdAt: string;
}

/**
 * Emit an audit event to both tenant-scoped and global superadmin collections.
 */
export async function emitAuditEvent(event: Omit<EstruturaDigitalAdsAuditEvent, 'createdAt'>): Promise<void> {
  const db = getDb();
  const now = new Date().toISOString();
  const record: EstruturaDigitalAdsAuditEvent = { ...event, platform: event.platform || 'meta', createdAt: now };

  // Resolve companyName if not provided
  if (!record.companyName && record.companyId) {
    try {
      const companyDoc = await db.collection('companies').doc(record.companyId).get();
      record.companyName = companyDoc.exists ? companyDoc.data()?.name || 'Unknown' : 'Unknown';
    } catch { /* best-effort */ }
  }

  const batch = db.batch();

  // 1) Tenant-scoped log
  const tenantRef = db.collection('companies').doc(event.companyId)
    .collection('skyads').doc('data').collection('audit_log').doc();
  batch.set(tenantRef, record);

  // 2) Global superadmin log
  const globalRef = db.collection('superadmin_skyads_audit').doc();
  batch.set(globalRef, record);

  await batch.commit();
}

/**
 * Categorize a Meta API error into a structured type + severity.
 */
export function categorizeMetaError(error: any): { eventType: EstruturaDigitalAdsAuditEventType; severity: EstruturaDigitalAdsAuditSeverity; category: string } {
  const msg = error?.message?.toLowerCase() || '';
  const code = error?.code || error?.error?.code;

  if (code === 190 || msg.includes('access token') || msg.includes('session has expired')) {
    return { eventType: 'token_expired', severity: 'critical', category: 'oauth' };
  }
  if (code === 10 || msg.includes('permission') || msg.includes('#10')) {
    return { eventType: 'permission_revoked', severity: 'critical', category: 'permission' };
  }
  if (code === 17 || code === 4 || msg.includes('rate limit') || msg.includes('too many calls')) {
    return { eventType: 'rate_limited', severity: 'warning', category: 'rate_limit' };
  }
  if (code === 100 || msg.includes('invalid parameter')) {
    return { eventType: 'api_error', severity: 'warning', category: 'api_error' };
  }
  return { eventType: 'api_error', severity: 'warning', category: 'unknown' };
}
