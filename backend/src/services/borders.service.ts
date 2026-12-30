import { BordersRepository } from '../repositories/borders.repository';
import { auditRepo } from '../repositories/audit.repository';
import { redis } from '../config/redis';
import { BorderDirection, BorderGate } from '../types/models';

export class GeofenceViolationError extends Error {
  public distanceMeters: number;
  constructor(message: string, distanceMeters: number) {
    super(message);
    this.name = 'GeofenceViolationError';
    this.distanceMeters = distanceMeters;
  }
}

export class BordersService {
  private bordersRepo: BordersRepository;

  constructor() {
    this.bordersRepo = new BordersRepository();
  }

  /**
   * Get live border statuses with Redis 60s cache, passing direction to SQL projection.
   */
  async getBorderStatuses(direction?: BorderDirection): Promise<BorderGate[]> {
    const cacheKey = `borders:status:${direction || 'all'}`;

    try {
      const cached = await redis.get(cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }
    } catch {
      // cache miss
    }

    const gates = await this.bordersRepo.getGates(direction);

    try {
      await redis.setex(cacheKey, 60, JSON.stringify(gates));
    } catch {
      // ignore redis write error
    }

    return gates;
  }

  /**
   * Submit crowdsourced telemetry report with strict 5km GPS geofence validation & outlier quarantine.
   */
  async submitTelemetry(report: {
    gateId: string;
    userId?: string;
    direction: BorderDirection;
    userLat: number;
    userLon: number;
    reportedWaitMinutes: number;
    ipAddress?: string;
  }) {
    const gateInfo = await this.bordersRepo.getGateWithDistance(
      report.gateId,
      report.userLat,
      report.userLon
    );

    if (!gateInfo) {
      throw new Error('Seçilen sınır kapısı bulunamadı.');
    }

    if (gateInfo.distanceMeters > 5000) {
      const kmDist = (gateInfo.distanceMeters / 1000).toFixed(1).replace('.', ',');
      throw new GeofenceViolationError(
        `${gateInfo.gate.name} sınır kapısına şu an ${kmDist} km uzaklıktasınız. Doğru bekleme süresi için yalnızca kapıya en fazla 5 km mesafedeki yolcular bildirim gönderebilir.`,
        gateInfo.distanceMeters
      );
    }

    // Strict outlier quarantine even when current baseline < 15 minutes (uses floor of 15 min)
    const currentBaseline =
      report.direction === 'OUTBOUND_TURKEY'
        ? gateInfo.gate.wait_time_minutes_outbound
        : gateInfo.gate.wait_time_minutes_inbound;
    const effectiveBaseline = Math.max(currentBaseline, 15);

    let isQuarantined = false;
    if (
      report.reportedWaitMinutes < 0 ||
      report.reportedWaitMinutes > 720 ||
      Math.abs(report.reportedWaitMinutes - effectiveBaseline) > effectiveBaseline * 2
    ) {
      isQuarantined = true;
    }

    const saved = await this.bordersRepo.saveTelemetryReport({
      gateId: report.gateId,
      userId: report.userId,
      direction: report.direction,
      reportedWaitMinutes: report.reportedWaitMinutes,
      userLat: report.userLat,
      userLon: report.userLon,
      distanceMeters: gateInfo.distanceMeters,
      isQuarantined,
    });
    const finalQuarantined = isQuarantined && !saved.consensusPromoted;

    await auditRepo.log({
      userId: report.userId || null,
      eventType: 'BORDER_TELEMETRY_SUBMITTED',
      ipAddress: report.ipAddress,
      details: {
        reportId: saved.reportId,
        gateId: report.gateId,
        direction: report.direction,
        reportedWaitMinutes: report.reportedWaitMinutes,
        distanceMeters: Math.round(gateInfo.distanceMeters),
        isQuarantined: finalQuarantined,
        consensusPromoted: saved.consensusPromoted,
      },
    });

    try {
      await redis.del('borders:status:all');
      await redis.del('borders:status:OUTBOUND_TURKEY');
      await redis.del('borders:status:INBOUND_EUROPE');
    } catch {
      // ignore
    }

    return {
      success: true,
      reportId: saved.reportId,
      gateName: gateInfo.gate.name,
      distanceMeters: Math.round(gateInfo.distanceMeters),
      isQuarantined: finalQuarantined,
      consensusPromoted: saved.consensusPromoted,
      effectiveWaitMinutes: saved.effectiveWaitMinutes,
    };
  }
}
