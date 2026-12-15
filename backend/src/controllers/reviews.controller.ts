import { Request, Response } from 'express';
import { ReviewsService } from '../services/reviews.service';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { auditRepo } from '../repositories/audit.repository';
import { z } from 'zod';

const reviewsService = new ReviewsService();

const submitReviewSchema = z.object({
  authorName: z
    .string()
    .min(2)
    .max(100)
    .regex(/^[^<>]*$/, 'HTML tags are not permitted in authorName.')
    .optional(),
  rating: z.number().int().min(1).max(5).optional(),
  comment: z
    .string()
    .min(5)
    .max(2000)
    .regex(/^[^<>]*$/, 'HTML tags are not permitted in comment.')
    .optional(),
  videoUrl: z.string().url().optional(),
});

export async function submitReview(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = submitReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    const { id: placeId } = req.params;
    const review = await reviewsService.submitReview({
      placeId,
      authorId: req.user?.userId,
      authorName: parsed.data.authorName || req.user?.email.split('@')[0],
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      videoUrl: parsed.data.videoUrl,
    });

    await auditRepo.log({
      userId: req.user?.userId || null,
      eventType: 'REVIEW_SUBMITTED',
      ipAddress: req.ip,
      details: { reviewId: review.id, placeId, hasVideo: !!review.video_id },
    });

    res.status(201).json({
      message: 'Değerlendirmeniz başarıyla alındı. Yönetici onayının ardından tesis sayfasında yayınlanacaktır.',
      review,
    });
  } catch (err: any) {
    res.status(400).json({ error: 'Failed to submit review', message: err.message });
  }
}

export async function getPlaceReviews(req: Request, res: Response): Promise<void> {
  try {
    const { id: placeId } = req.params;
    const reviews = await reviewsService.getPlaceReviews(placeId);
    res.json({ placeId, total: reviews.length, reviews });
  } catch {
    res.status(500).json({ error: 'Failed to fetch reviews' });
  }
}

export async function getPendingReviews(_req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const pending = await reviewsService.getPendingReviews();
    res.json({ total: pending.length, reviews: pending });
  } catch {
    res.status(500).json({ error: 'Failed to fetch pending reviews' });
  }
}

const moderateReviewSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  rejectionReason: z
    .string()
    .max(500)
    .regex(/^[^<>]*$/, 'HTML tags are not permitted.')
    .optional(),
});

export async function moderateReview(req: AuthenticatedRequest, res: Response): Promise<void> {
  try {
    const parsed = moderateReviewSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Validation error', details: parsed.error.issues });
      return;
    }

    if (!req.user) {
      res.status(401).json({ error: 'Unauthorized: Authentication required.' });
      return;
    }

    const { id: reviewId } = req.params;
    const review = await reviewsService.moderateReview({
      reviewId,
      action: parsed.data.action,
      moderatorId: req.user.userId,
      rejectionReason: parsed.data.rejectionReason,
    });

    await auditRepo.log({
      userId: req.user.userId,
      eventType: 'REVIEW_MODERATED',
      ipAddress: req.ip,
      details: { reviewId, action: parsed.data.action },
    });

    res.json({
      message: `Review successfully ${parsed.data.action === 'APPROVE' ? 'approved' : 'rejected'}.`,
      review,
    });
  } catch (err: any) {
    res.status(400).json({ error: 'Failed to moderate review', message: err.message });
  }
}
