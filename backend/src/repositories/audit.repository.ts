import crypto from 'crypto';
import { query } from '../config/db';

export interface AuditLogInput {
  userId?: string | null;
  eventType: string;
  ipAddress?: string | null;
  userAgent?: string | null;
  details?: Record<string, any>;
}

export class AuditRepository {
  static hashIdentifier(identifier: string): string {
    return crypto
      .createHash('sha256')
      .update(identifier + 'GDPR_SALT_2026')
      .digest('hex')
      .substring(0, 32);
  }

  async log(entry: AuditLogInput): Promise<void> {
    try {
      const cleanIp = entry.ipAddress
        ? entry.ipAddress.replace(/^::ffff:/, '').split(',')[0].trim()
        : null;
      const validIp =
        cleanIp && /^[0-9a-fA-F:.]+$/.test(cleanIp) ? cleanIp : null;

      const userHash = entry.userId ? AuditRepository.hashIdentifier(entry.userId) : null;

      await query(
        `INSERT INTO audit_logs (user_id, user_identifier_hash, event_type, ip_address, user_agent, details)
         VALUES ($1, $2, $3, $4::inet, $5, $6::jsonb)`,
        [
          entry.userId || null,
          userHash,
          entry.eventType,
          validIp,
          entry.userAgent || null,
          JSON.stringify(entry.details || {}),
        ]
      );
    } catch (err) {
      console.error('Failed to write audit_log entry:', err);
    }
  }
}

export const auditRepo = new AuditRepository();
