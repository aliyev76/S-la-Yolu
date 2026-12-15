import { query } from '../config/db';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ReviewRecord {
  id: string;
  place_id: string;
  author_id: string | null;
  author_name: string;
  rating: number | null;
  comment: string | null;
  video_url: string | null;
  video_id: string | null;
  video_platform: string;
  status: 'PENDING_REVIEW' | 'ACTIVE' | 'REJECTED';
  rejection_reason: string | null;
  moderated_by: string | null;
  moderated_at: string | null;
  created_at: string;
  place_name?: string;
  embed_url?: string | null;
}

export class ReviewsRepository {
  /**
   * Submit new review with optional video (FR-13, FR-14).
   * Review starts in PENDING_REVIEW status (FR-15).
   */
  async createReview(data: {
    placeId: string;
    authorId?: string;
    authorName?: string;
    rating?: number;
    comment?: string;
    videoUrl?: string;
    videoId?: string;
    videoPlatform?: string;
  }): Promise<ReviewRecord> {
    const queryText = `
      INSERT INTO reviews (
        place_id, author_id, author_name, rating, comment,
        video_url, video_id, video_platform, status
      ) VALUES (
        $1::uuid, $2::uuid, $3, $4, $5,
        $6, $7, $8, 'PENDING_REVIEW'
      )
      RETURNING 
        id, place_id, author_id, author_name, rating, comment,
        video_url, video_id, video_platform, status, rejection_reason,
        moderated_by, moderated_at, created_at;
    `;

    const result = await query<any>(queryText, [
      data.placeId,
      data.authorId || null,
      data.authorName || 'Gurbetçi Yolcu',
      data.rating || null,
      data.comment || null,
      data.videoUrl || null,
      data.videoId || null,
      data.videoPlatform || 'YOUTUBE',
    ]);

    const row = result.rows[0];
    return {
      id: row.id,
      place_id: row.place_id,
      author_id: row.author_id,
      author_name: row.author_name,
      rating: row.rating,
      comment: row.comment,
      video_url: row.video_url,
      video_id: row.video_id,
      video_platform: row.video_platform,
      status: row.status,
      rejection_reason: row.rejection_reason,
      moderated_by: row.moderated_by,
      moderated_at: row.moderated_at ? row.moderated_at.toISOString() : null,
      created_at: row.created_at.toISOString(),
      embed_url: row.video_id ? `https://www.youtube-nocookie.com/embed/${row.video_id}` : null,
    };
  }

  /**
   * Get public active reviews for a place using native UUID index (zero ::text cast).
   */
  async getActiveReviewsByPlaceId(placeId: string): Promise<ReviewRecord[]> {
    if (!UUID_REGEX.test(placeId)) return [];

    const queryText = `
      SELECT 
        id, place_id, author_id, author_name, rating, comment,
        video_url, video_id, video_platform, status, rejection_reason,
        moderated_by, moderated_at, created_at
      FROM reviews
      WHERE place_id = $1::uuid
        AND status = 'ACTIVE'
      ORDER BY created_at DESC;
    `;

    const result = await query<any>(queryText, [placeId]);
    return result.rows.map((row) => ({
      id: row.id,
      place_id: row.place_id,
      author_id: row.author_id,
      author_name: row.author_name,
      rating: row.rating,
      comment: row.comment,
      video_url: row.video_url,
      video_id: row.video_id,
      video_platform: row.video_platform,
      status: row.status,
      rejection_reason: row.rejection_reason,
      moderated_by: row.moderated_by,
      moderated_at: row.moderated_at ? row.moderated_at.toISOString() : null,
      created_at: row.created_at.toISOString(),
      embed_url: row.video_id ? `https://www.youtube-nocookie.com/embed/${row.video_id}` : null,
    }));
  }

  /**
   * Admin dashboard: list all pending reviews awaiting moderation.
   */
  async getPendingReviews(): Promise<ReviewRecord[]> {
    const queryText = `
      SELECT 
        r.id, r.place_id, r.author_id, r.author_name, r.rating, r.comment,
        r.video_url, r.video_id, r.video_platform, r.status, r.rejection_reason,
        r.moderated_by, r.moderated_at, r.created_at,
        p.name AS place_name
      FROM reviews r
      JOIN places p ON p.id = r.place_id
      WHERE r.status = 'PENDING_REVIEW'
      ORDER BY r.created_at ASC;
    `;

    const result = await query<any>(queryText);
    return result.rows.map((row) => ({
      id: row.id,
      place_id: row.place_id,
      author_id: row.author_id,
      author_name: row.author_name,
      rating: row.rating,
      comment: row.comment,
      video_url: row.video_url,
      video_id: row.video_id,
      video_platform: row.video_platform,
      status: row.status,
      rejection_reason: row.rejection_reason,
      moderated_by: row.moderated_by,
      moderated_at: row.moderated_at ? row.moderated_at.toISOString() : null,
      created_at: row.created_at.toISOString(),
      place_name: row.place_name,
      embed_url: row.video_id ? `https://www.youtube-nocookie.com/embed/${row.video_id}` : null,
    }));
  }

  /**
   * Admin action: Approve or reject review using native UUID index.
   */
  async moderateReview(params: {
    reviewId: string;
    status: 'ACTIVE' | 'REJECTED';
    moderatorId: string;
    rejectionReason?: string;
  }): Promise<ReviewRecord | null> {
    if (!UUID_REGEX.test(params.reviewId)) return null;

    const queryText = `
      UPDATE reviews
      SET status = $1,
          moderated_by = $2::uuid,
          moderated_at = NOW(),
          rejection_reason = $3
      WHERE id = $4::uuid
      RETURNING 
        id, place_id, author_id, author_name, rating, comment,
        video_url, video_id, video_platform, status, rejection_reason,
        moderated_by, moderated_at, created_at;
    `;

    const result = await query<any>(queryText, [
      params.status,
      params.moderatorId,
      params.rejectionReason || null,
      params.reviewId,
    ]);

    if (result.rows.length === 0) return null;

    const row = result.rows[0];
    return {
      id: row.id,
      place_id: row.place_id,
      author_id: row.author_id,
      author_name: row.author_name,
      rating: row.rating,
      comment: row.comment,
      video_url: row.video_url,
      video_id: row.video_id,
      video_platform: row.video_platform,
      status: row.status,
      rejection_reason: row.rejection_reason,
      moderated_by: row.moderated_by,
      moderated_at: row.moderated_at ? row.moderated_at.toISOString() : null,
      created_at: row.created_at.toISOString(),
      embed_url: row.video_id ? `https://www.youtube-nocookie.com/embed/${row.video_id}` : null,
    };
  }
}
