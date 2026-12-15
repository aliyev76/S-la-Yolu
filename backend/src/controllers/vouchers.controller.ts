import { Response } from 'express';
import { VouchersService } from '../services/vouchers.service';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { z } from 'zod';

const vouchersService = new VouchersService();

const generateVoucherSchema = z.object({
  placeId: z.string().uuid(),
});

export async function generateVoucher(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = generateVoucherSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized: You must be logged in to generate vouchers.' });
      return;
    }

    const voucher = await vouchersService.generateVoucher(
      parsed.data.placeId,
      req.user.userId,
      req.ip
    );
    res.status(201).json(voucher);
  } catch (err: any) {
    // Sanitize internal DB errors (SEC-03)
    const msg =
      typeof err.message === 'string' && !err.message.includes('constraint')
        ? err.message
        : 'Could not generate voucher for the requested place.';
    res.status(400).json({ error: 'Failed to generate voucher', message: msg });
  }
}

const redeemVoucherSchema = z.object({
  hmacSignature: z.string().min(10).max(256),
});

export async function redeemVoucher(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = redeemVoucherSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    if (!req.user) {
      res.status(401).json({
        error: 'Unauthorized: Merchant (PARTNER), Field Agent, or Admin authentication is required to redeem vouchers.',
      });
      return;
    }

    const result = await vouchersService.redeemVoucher(
      parsed.data.hmacSignature,
      { userId: req.user.userId, role: req.user.role },
      req.ip
    );
    res.json(result);
  } catch (err: any) {
    const status = err.message?.startsWith('Forbidden:') ? 403 : 400;
    res.status(status).json({ error: 'Failed to redeem voucher', message: err.message });
  }
}
