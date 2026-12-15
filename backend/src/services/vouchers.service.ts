import crypto from 'crypto';
import { VouchersRepository } from '../repositories/vouchers.repository';
import { PlacesRepository } from '../repositories/places.repository';
import { auditRepo } from '../repositories/audit.repository';
import { env } from '../config/env';
import { UserRole } from '../types/models';

export class VouchersService {
  private vouchersRepo: VouchersRepository;
  private placesRepo: PlacesRepository;

  constructor() {
    this.vouchersRepo = new VouchersRepository();
    this.placesRepo = new PlacesRepository();
  }

  /**
   * Generates a 30-minute dynamic HMAC-SHA256 discount QR voucher (FR-25).
   */
  async generateVoucher(placeId: string, userId: string, ipAddress?: string) {
    const place = await this.placesRepo.findById(placeId);
    if (!place) {
      throw new Error('Place not found.');
    }

    if (!place.properties.is_partner || place.properties.partner_discount_rate <= 0) {
      throw new Error(`Place "${place.properties.name}" is not a contracted discount partner.`);
    }

    const discountPercentage = place.properties.partner_discount_rate;
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
    const nonce = crypto.randomBytes(8).toString('hex');
    const voucherCode = `SY-${place.properties.country_code}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const payload = `${userId}:${placeId}:${discountPercentage}:${expiresAt.getTime()}:${nonce}`;
    const hmacSignature = crypto
      .createHmac('sha256', env.VOUCHER_HMAC_SECRET)
      .update(payload)
      .digest('hex');

    const voucher = await this.vouchersRepo.createVoucher({
      placeId,
      userId,
      voucherCode,
      hmacSignature,
      discountPercentage,
      expiresAt,
    });

    await auditRepo.log({
      userId,
      eventType: 'VOUCHER_GENERATED',
      ipAddress,
      details: { voucherId: voucher.id, voucherCode, placeId, discountPercentage },
    });

    return {
      voucherId: voucher.id,
      voucherCode: voucher.voucher_code,
      placeName: place.properties.name,
      placeSlug: place.properties.slug,
      discountPercentage: voucher.discount_percentage,
      expiresAt: voucher.expires_at,
      qrPayload: `silayolu://voucher?sig=${hmacSignature}`,
      hmacSignature,
    };
  }

  /**
   * Merchant redemption portal: validates merchant authorization & burns single-use voucher (FR-26, SEC-06).
   */
  async redeemVoucher(
    hmacSignature: string,
    redeemer: { userId: string; role: UserRole },
    ipAddress?: string
  ) {
    const voucher = await this.vouchersRepo.findByHmac(hmacSignature);
    if (!voucher) {
      throw new Error('Geçersiz indirim kuponu: QR kod doğrulaması başarısız oldu.');
    }

    // SEC-06: If redeemer is a PARTNER, enforce ownership if place is bound to a specific partner account
    const place = await this.placesRepo.findById(voucher.place_id);
    if (
      redeemer.role === 'PARTNER' &&
      place &&
      (place.properties as any).partner_user_id &&
      (place.properties as any).partner_user_id !== redeemer.userId
    ) {
      throw new Error('Forbidden: Yalnızca kendi işletmenize ait indirim kuponlarını doğrulayabilirsiniz.');
    }

    if (voucher.is_redeemed) {
      throw new Error(
        'Bu indirim kuponu daha önce kullanılmış. Her kupon yalnızca tek seferliktir.'
      );
    }

    if (new Date(voucher.expires_at).getTime() < Date.now()) {
      throw new Error(
        'Bu indirim kuponunun 30 dakikalık geçerlilik süresi dolmuş. Lütfen yeni kupon oluşturun.'
      );
    }

    const success = await this.vouchersRepo.redeem(voucher.id);
    if (!success) {
      throw new Error('Bu indirim kuponu daha önce kullanılmış.');
    }

    await auditRepo.log({
      userId: redeemer.userId,
      eventType: 'VOUCHER_REDEEMED',
      ipAddress,
      details: {
        voucherId: voucher.id,
        voucherCode: voucher.voucher_code,
        placeId: voucher.place_id,
        redeemerRole: redeemer.role,
      },
    });

    return {
      success: true,
      voucherId: voucher.id,
      voucherCode: voucher.voucher_code,
      placeName: voucher.place_name,
      discountPercentage: voucher.discount_percentage,
      message: `${voucher.place_name} kasasında %${voucher.discount_percentage} Sıla Yolu indirimi başarıyla uygulandı.`,
    };
  }
}
