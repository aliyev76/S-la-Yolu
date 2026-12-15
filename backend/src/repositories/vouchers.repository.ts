import { query } from '../config/db';

export interface VoucherRecord {
  id: string;
  place_id: string;
  user_id: string;
  voucher_code: string;
  hmac_signature: string;
  discount_percentage: number;
  is_redeemed: boolean;
  expires_at: string;
  created_at: string;
  redeemed_at: string | null;
  place_name?: string;
  place_slug?: string;
}

export class VouchersRepository {
  /**
   * Save a newly generated dynamic HMAC QR voucher (30-minute validity).
   */
  async createVoucher(data: {
    placeId: string;
    userId: string;
    voucherCode: string;
    hmacSignature: string;
    discountPercentage: number;
    expiresAt: Date;
  }): Promise<VoucherRecord> {
    const queryText = `
      INSERT INTO discount_vouchers (
        place_id, user_id, voucher_code, hmac_signature, discount_percentage, expires_at
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING 
        id, place_id, user_id, voucher_code, hmac_signature, discount_percentage,
        is_redeemed, expires_at, created_at, redeemed_at;
    `;

    const result = await query<any>(queryText, [
      data.placeId,
      data.userId,
      data.voucherCode,
      data.hmacSignature,
      data.discountPercentage,
      data.expiresAt,
    ]);

    const row = result.rows[0];
    return {
      id: row.id,
      place_id: row.place_id,
      user_id: row.user_id,
      voucher_code: row.voucher_code,
      hmac_signature: row.hmac_signature,
      discount_percentage: row.discount_percentage,
      is_redeemed: row.is_redeemed,
      expires_at: row.expires_at.toISOString(),
      created_at: row.created_at.toISOString(),
      redeemed_at: row.redeemed_at ? row.redeemed_at.toISOString() : null,
    };
  }

  /**
   * Look up voucher by HMAC signature, joining place details.
   */
  async findByHmac(hmacSignature: string): Promise<VoucherRecord | null> {
    const queryText = `
      SELECT 
        v.id, v.place_id, v.user_id, v.voucher_code, v.hmac_signature, v.discount_percentage,
        v.is_redeemed, v.expires_at, v.created_at, v.redeemed_at,
        p.name AS place_name, p.slug AS place_slug
      FROM discount_vouchers v
      INNER JOIN places p ON p.id = v.place_id
      WHERE v.hmac_signature = $1
      LIMIT 1;
    `;

    const result = await query<any>(queryText, [hmacSignature]);
    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      place_id: row.place_id,
      user_id: row.user_id,
      voucher_code: row.voucher_code,
      hmac_signature: row.hmac_signature,
      discount_percentage: row.discount_percentage,
      is_redeemed: row.is_redeemed,
      expires_at: row.expires_at.toISOString(),
      created_at: row.created_at.toISOString(),
      redeemed_at: row.redeemed_at ? row.redeemed_at.toISOString() : null,
      place_name: row.place_name,
      place_slug: row.place_slug,
    };
  }

  /**
   * Atomically redeem a voucher: only succeeds if NOT redeemed and NOT expired.
   */
  async redeem(voucherId: string): Promise<boolean> {
    const queryText = `
      UPDATE discount_vouchers
      SET is_redeemed = TRUE,
          redeemed_at = NOW()
      WHERE id = $1
        AND is_redeemed = FALSE
        AND expires_at > NOW()
      RETURNING id;
    `;

    const result = await query(queryText, [voucherId]);
    return (result.rowCount ?? 0) > 0;
  }
}
