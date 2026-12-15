import { PlacesRepository } from '../repositories/places.repository';
import { PlaceCategory, CulturalFacilities } from '../types/models';
import { redis } from '../config/redis';
import crypto from 'crypto';

export class OnboardingService {
  private placesRepo: PlacesRepository;

  constructor() {
    this.placesRepo = new PlacesRepository();
  }

  /**
   * Field Agent on-site registration (FR-27, FR-28).
   */
  async onboardPlace(params: {
    name: string;
    category: PlaceCategory;
    countryCode: string;
    city?: string;
    address?: string;
    latitude: number;
    longitude: number;
    phone?: string;
    whatsapp?: string;
    website?: string;
    isPartner?: boolean;
    partnerDiscountRate?: number;
    partnerDiscountTerms?: string;
    facilities?: Partial<CulturalFacilities>;
    photos?: string[];
    partnerUserId?: string;
    agentRole: string;
  }) {
    // Generate clean unique slug
    const baseSlug = params.name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
    const randomSuffix = crypto.randomBytes(3).toString('hex');
    const slug = `${baseSlug}-${params.countryCode.toLowerCase()}-${randomSuffix}`;

    // Admin submissions can go directly to ACTIVE, field agents go to PENDING_VERIFICATION
    const status = params.agentRole === 'ADMIN' ? 'ACTIVE' : 'PENDING_VERIFICATION';

    const place = await this.placesRepo.createOnboardedPlace({
      name: params.name,
      slug,
      category: params.category,
      countryCode: params.countryCode,
      city: params.city,
      address: params.address,
      latitude: params.latitude,
      longitude: params.longitude,
      phone: params.phone,
      whatsapp: params.whatsapp,
      website: params.website,
      isPartner: params.isPartner,
      partnerDiscountRate: params.partnerDiscountRate,
      partnerDiscountTerms: params.partnerDiscountTerms,
      facilities: params.facilities,
      photos: params.photos,
      partnerUserId: params.partnerUserId,
      status,
    });

    if (status === 'ACTIVE') {
      await this.invalidateCorridorCache();
    }

    return {
      success: true,
      status,
      place,
      message:
        status === 'ACTIVE'
          ? 'Place registered and immediately activated by Admin.'
          : 'Place onboarded by Field Agent and queued for Admin verification.',
    };
  }

  /**
   * Admin approves or rejects a pending place (FR-28).
   */
  async verifyPlace(placeId: string, action: 'APPROVE' | 'REJECT') {
    const status = action === 'APPROVE' ? 'ACTIVE' : 'REJECTED';
    const updated = await this.placesRepo.updatePlaceStatus(placeId, status);
    if (!updated) {
      throw new Error(`Place not found or already in target status: ${placeId}`);
    }

    if (status === 'ACTIVE') {
      await this.invalidateCorridorCache();
    }

    return {
      success: true,
      placeId,
      status,
      message: `Place status successfully updated to ${status}.`,
    };
  }

  /**
   * List places awaiting verification
   */
  async getPendingPlaces() {
    return this.placesRepo.getPendingPlaces();
  }

  private async invalidateCorridorCache() {
    try {
      const keys = await redis.keys('places:corridor:*');
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch (err) {
      // ignore redis error
    }
  }
}
