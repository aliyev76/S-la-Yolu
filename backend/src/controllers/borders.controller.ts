import { Request, Response } from 'express';
import { BordersService, GeofenceViolationError } from '../services/borders.service';
import { BorderDirection } from '../types/models';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { z } from 'zod';

const bordersService = new BordersService();

const borderStatusQuerySchema = z.object({
  direction: z.enum(['OUTBOUND_TURKEY', 'INBOUND_EUROPE']).optional(),
});

export async function getBorderStatuses(req: Request, res: Response): Promise<void> {
  try {
    const parsed = borderStatusQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    const gates = await bordersService.getBorderStatuses(parsed.data.direction as BorderDirection);
    res.json({
      timestamp: new Date().toISOString(),
      total_gates: gates.length,
      gates,
    });
  } catch (err: any) {
    console.error('Error in getBorderStatuses:', err);
    res.status(500).json({ error: 'Failed to query border gates', message: err.message });
  }
}

const telemetryBodySchema = z.object({
  gateId: z.string().uuid(),
  direction: z.enum(['OUTBOUND_TURKEY', 'INBOUND_EUROPE']).default('OUTBOUND_TURKEY'),
  userLat: z.number().min(-90).max(90),
  userLon: z.number().min(-180).max(180),
  reportedWaitMinutes: z.number().int(),
});

export async function postBorderTelemetry(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = telemetryBodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    const { gateId, direction, userLat, userLon, reportedWaitMinutes } = parsed.data;
    const result = await bordersService.submitTelemetry({
      gateId,
      userId: req.user?.userId,
      direction,
      userLat,
      userLon,
      reportedWaitMinutes,
    });

    res.status(201).json(result);
  } catch (err: any) {
    if (err instanceof GeofenceViolationError) {
      res.status(400).json({
        error: 'GEOFENCE_VIOLATION',
        message: err.message,
        distanceMeters: err.distanceMeters,
      });
      return;
    }
    console.error('Error in postBorderTelemetry:', err);
    res.status(500).json({ error: 'Failed to record telemetry', message: err.message });
  }
}
