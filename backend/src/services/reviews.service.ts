import { ReviewsRepository, ReviewRecord } from '../repositories/reviews.repository';
import { PlacesRepository } from '../repositories/places.repository';
import { parseAndValidateVideoUrl } from '../utils/youtube';

export class ReviewsService {
  private reviewsRepo: ReviewsRepository;
  private placesRepo: PlacesRepository;

  constructor() {
    this.reviewsRepo = new ReviewsRepository();
    this.placesRepo = new PlacesRepository();
  }

  /**
   * Submit review with optional YouTube link (FR-13, FR-14).
   * New submissions with videos are held in PENDING_REVIEW (FR-15).
   */
  async submitReview(params: {
    placeId: string;
    authorId?: string;
    authorName?: string;
    rating?: number;
    comment?: string;
    videoUrl?: string;
  }): Promise<ReviewRecord> {
    // 1. Verify place exists
    const place = await this.placesRepo.findById(params.placeId);
    if (!place) {
      throw new Error(`Target place not found: ${params.placeId}`);
    }

    let parsedVideoId: string | undefined;
    let normalizedVideoUrl: string | undefined;
    let videoPlatform = 'YOUTUBE';

    // 2. If video URL provided, validate format (FR-14)
    if (params.videoUrl && params.videoUrl.trim().length > 0) {
      const parsed = parseAndValidateVideoUrl(params.videoUrl);
      if (!parsed.isValid || !parsed.videoId) {
        throw new Error(
          'Invalid video URL. Only valid YouTube links (watch, Shorts, youtu.be) are permitted.'
        );
      }
      parsedVideoId = parsed.videoId;
      normalizedVideoUrl = parsed.normalizedUrl || undefined;
      videoPlatform = parsed.platform;
    }

    // 3. Save review
    return this.reviewsRepo.createReview({
      placeId: params.placeId,
      authorId: params.authorId,
      authorName: params.authorName,
      rating: params.rating,
      comment: params.comment,
      videoUrl: normalizedVideoUrl,
      videoId: parsedVideoId,
      videoPlatform,
    });
  }

  /**
   * Get public active reviews for a place (FR-16).
   */
  async getPlaceReviews(placeId: string): Promise<ReviewRecord[]> {
    return this.reviewsRepo.getActiveReviewsByPlaceId(placeId);
  }

  /**
   * Get all reviews pending admin moderation (FR-15).
   */
  async getPendingReviews(): Promise<ReviewRecord[]> {
    return this.reviewsRepo.getPendingReviews();
  }

  /**
   * Admin approves or rejects video review (FR-15).
   */
  async moderateReview(params: {
    reviewId: string;
    action: 'APPROVE' | 'REJECT';
    moderatorId: string;
    rejectionReason?: string;
  }): Promise<ReviewRecord> {
    const status = params.action === 'APPROVE' ? 'ACTIVE' : 'REJECTED';

    if (status === 'REJECTED' && !params.rejectionReason) {
      throw new Error('A rejection reason must be provided when rejecting a review.');
    }

    const review = await this.reviewsRepo.moderateReview({
      reviewId: params.reviewId,
      status,
      moderatorId: params.moderatorId,
      rejectionReason: params.rejectionReason,
    });

    if (!review) {
      throw new Error(`Review not found with id: ${params.reviewId}`);
    }

    return review;
  }
}
