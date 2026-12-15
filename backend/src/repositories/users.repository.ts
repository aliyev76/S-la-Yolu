import crypto from 'crypto';
import { query, pool } from '../config/db';
import { UserRole } from '../types/models';

export interface UserRecord {
  id: string;
  email: string;
  password_hash: string;
  full_name: string;
  role: UserRole;
  mfa_enabled: boolean;
  created_at: string;
}

export class UsersRepository {
  async create(user: {
    email: string;
    passwordHash: string;
    fullName?: string;
    role?: UserRole;
  }): Promise<UserRecord> {
    const fullName = user.fullName || user.email.split('@')[0];
    const role = user.role || 'TRAVELER';

    const queryText = `
      INSERT INTO users (email, password_hash, full_name, role)
      VALUES ($1, $2, $3, $4)
      RETURNING id, email, password_hash, full_name, role, mfa_enabled, created_at;
    `;

    const result = await query<any>(queryText, [
      user.email.toLowerCase(),
      user.passwordHash,
      fullName,
      role,
    ]);

    const row = result.rows[0];
    return {
      id: row.id,
      email: row.email,
      password_hash: row.password_hash,
      full_name: row.full_name,
      role: row.role,
      mfa_enabled: row.mfa_enabled,
      created_at: row.created_at.toISOString(),
    };
  }

  async findByEmail(email: string): Promise<UserRecord | null> {
    const queryText = `
      SELECT id, email, password_hash, full_name, role, mfa_enabled, created_at
      FROM users
      WHERE email = $1
      LIMIT 1;
    `;

    const result = await query<any>(queryText, [email.toLowerCase()]);
    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      email: row.email,
      password_hash: row.password_hash,
      full_name: row.full_name,
      role: row.role,
      mfa_enabled: row.mfa_enabled,
      created_at: row.created_at.toISOString(),
    };
  }

  async findById(id: string): Promise<UserRecord | null> {
    const queryText = `
      SELECT id, email, password_hash, full_name, role, mfa_enabled, created_at
      FROM users
      WHERE id = $1
      LIMIT 1;
    `;

    const result = await query<any>(queryText, [id]);
    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      email: row.email,
      password_hash: row.password_hash,
      full_name: row.full_name,
      role: row.role,
      mfa_enabled: row.mfa_enabled,
      created_at: row.created_at.toISOString(),
    };
  }

  /**
   * GDPR Article 17 Right to Erasure (NFR-11).
   * Atomically deletes the user account, scrubs PII from reviews,
   * and anonymizes all audit_logs entries with `deleted_user_<sha256>`.
   */
  async deleteUserGdpr(userId: string): Promise<{ deleted: boolean; pseudonym: string }> {
    const client = await pool.connect();
    const pseudonym = `deleted_user_${crypto
      .createHash('sha256')
      .update(userId + 'GDPR_SALT_2026')
      .digest('hex')
      .substring(0, 16)}`;

    try {
      await client.query('BEGIN');

      // 1. Scrub PII author_name and author_id from public/pending reviews
      await client.query(
        `UPDATE reviews
         SET author_id = NULL,
             author_name = 'Anonim Yolcu (GDPR)'
         WHERE author_id = $1`,
        [userId]
      );

      // 2. Anonymize existing audit logs referencing this user
      await client.query(
        `UPDATE audit_logs
         SET user_id = NULL,
             user_identifier_hash = $1,
             details = jsonb_set(COALESCE(details, '{}'::jsonb), '{anonymized_actor}', $2::jsonb)
         WHERE user_id = $3::uuid`,
        [pseudonym, JSON.stringify(pseudonym), userId]
      );

      // 3. Delete user record (cascades vouchers, nullifies FKs)
      const res = await client.query(`DELETE FROM users WHERE id = $1`, [userId]);
      const wasDeleted = (res.rowCount ?? 0) > 0;

      // 4. Record immutable GDPR erasure proof entry in audit_logs
      if (wasDeleted) {
        await client.query(
          `INSERT INTO audit_logs (user_id, user_identifier_hash, event_type, details)
           VALUES (NULL, $1, 'GDPR_ACCOUNT_ERASED', $2::jsonb)`,
          [
            pseudonym,
            JSON.stringify({
              anonymized_actor: pseudonym,
              compliance: 'GDPR_ARTICLE_17',
              pii_scrubbed: ['users', 'reviews.author_name', 'discount_vouchers'],
            }),
          ]
        );
      }

      await client.query('COMMIT');
      return { deleted: wasDeleted, pseudonym };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
