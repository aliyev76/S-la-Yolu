import { Response } from 'express';
import { OnboardingService } from '../services/onboarding.service';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { auditRepo } from '../repositories/audit.repository';
import { PlaceCategory } from '../types/models';
import { z } from 'zod';

const onboardingService = new OnboardingService();

const safeText = (maxLen: number) =>
  z
    .string()
    .max(maxLen)
    .regex(/^[^<>]*$/, 'HTML tags (< or >) are strictly prohibited.');

const onboardPlaceSchema = z.object({
  name: z
    .string()
    .min(2)
    .max(255)
    .regex(/^[^<>]*$/, 'HTML tags (< or >) are strictly prohibited in place name.'),
  category: z.enum([
    'REST_AREA',
    'FUEL_STATION',
    'HALAL_RESTAURANT',
    'MOSQUE',
    'HOTEL_MOTEL',
    'TIRE_REPAIR',
    'VEHICLE_MECHANIC',
    'ROADSIDE_ASSISTANCE',
    'BORDER_GATE',
    'EV_CHARGING',
  ]) as z.ZodType<PlaceCategory>,
  countryCode: z.string().length(2),
  city: safeText(100).optional(),
  address: safeText(500).optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  phone: safeText(50).optional(),
  whatsapp: safeText(50).optional(),
  website: z.string().url().optional(),
  isPartner: z.boolean().optional(),
  partnerDiscountRate: z.number().int().min(0).max(100).optional(),
  partnerDiscountTerms: safeText(500).optional(),
  facilities: z.record(z.string(), z.boolean()).optional(),
  photos: z.array(z.string().url()).optional(),
});

export async function onboardPlace(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = onboardPlaceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized: Authentication required.' });
      return;
    }

    const result = await onboardingService.onboardPlace({
      ...parsed.data,
      agentRole: req.user.role,
      partnerUserId: req.user.role === 'PARTNER' ? req.user.userId : undefined,
    });

    await auditRepo.log({
      userId: req.user.userId,
      eventType: 'PLACE_ONBOARDED',
      ipAddress: req.ip,
      details: { placeId: result.place?.id, name: parsed.data.name, status: result.status },
    });

    res.status(201).json(result);
  } catch (err: any) {
    res.status(500).json({ error: 'Failed to onboard place', message: 'Could not register place.' });
  }
}

export async function getPendingPlaces(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const pending = await onboardingService.getPendingPlaces();
    res.json({ total: pending.length, places: pending });
  } catch {
    res.status(500).json({ error: 'Failed to fetch pending places' });
  }
}

const verifyPlaceSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
});

export async function verifyPlace(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = verifyPlaceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    const { id } = req.params;
    const result = await onboardingService.verifyPlace(id, parsed.data.action);

    await auditRepo.log({
      userId: req.user?.userId || null,
      eventType: 'PLACE_MODERATED',
      ipAddress: req.ip,
      details: { placeId: id, action: parsed.data.action, newStatus: result.status },
    });

    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: 'Failed to verify place', message: err.message });
  }
}
