import { Request, Response } from 'express';
import { EmergencyService } from '../services/emergency.service';
import { z } from 'zod';

const emergencyService = new EmergencyService();

const emergencyQuerySchema = z.object({
  lat: z.coerce.number().min(-90).max(90),
  lon: z.coerce.number().min(-180).max(180),
  radiusMeters: z.coerce.number().int().min(1000).max(500000).optional(),
});

export async function getEmergencyAssistance(req: Request, res: Response): Promise<void> {
  try {
    const parsed = emergencyQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    const { lat, lon, radiusMeters } = parsed.data;
    const result = await emergencyService.getEmergencyAssistance({
      latitude: lat,
      longitude: lon,
      radiusMeters,
    });

    res.json(result);
  } catch (err: any) {
    console.error('Error in getEmergencyAssistance:', err);
    res.status(500).json({ error: 'Failed to fetch emergency contacts', message: err.message });
  }
}
