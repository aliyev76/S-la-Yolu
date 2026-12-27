import { Router } from 'express';
import { getActiveRoute, getAllRoutes } from '../controllers/routes.controller';
import { getFuelPrices } from '../controllers/fuel.controller';
import {
  getActiveRoadAlerts,
  createRoadAlert,
  confirmRoadAlert,
} from '../controllers/alerts.controller';
import {
  getPlacesAlongRoute,
  getNearbyPlaces,
  getPlaceById,
} from '../controllers/places.controller';
import {
  onboardPlace,
  getPendingPlaces,
  verifyPlace,
} from '../controllers/onboarding.controller';
import {
  submitReview,
  getPlaceReviews,
  getPendingReviews,
  moderateReview,
} from '../controllers/reviews.controller';
import { getEmergencyAssistance } from '../controllers/emergency.controller';
import {
  getBorderStatuses,
  postBorderTelemetry,
} from '../controllers/borders.controller';
import {
  generateVoucher,
  redeemVoucher,
} from '../controllers/vouchers.controller';
import {
  register,
  login,
  devQuickLogin,
  logout,
  getCurrentUser,
  deleteAccount,
} from '../controllers/auth.controller';
import {
  authenticate,
  optionalAuthenticate,
  requireRole,
} from '../middlewares/auth.middleware';
import { createRateLimiter } from '../middlewares/rateLimit.middleware';

export const apiRouter = Router();

// Redis-backed Rate Limiters (SEC-04)
const authLimiter = createRateLimiter({
  prefix: 'auth',
  maxRequests: 12,
  windowSeconds: 60,
  message: 'Too many authentication attempts. Please wait 60 seconds.',
});

const telemetryLimiter = createRateLimiter({
  prefix: 'telemetry',
  maxRequests: 15,
  windowSeconds: 60,
  message: 'Too many border telemetry submissions from this IP.',
});

const writeMutationLimiter = createRateLimiter({
  prefix: 'mutation',
  maxRequests: 20,
  windowSeconds: 60,
  message: 'Too many write requests. Please slow down.',
});

// --- Places & Spatial Corridor Engine (FR-02b, FR-02c, FR-06, FR-08) ---
apiRouter.get('/routes', getAllRoutes);
apiRouter.get('/routes/active', getActiveRoute);
apiRouter.post('/places/along-route', getPlacesAlongRoute);
apiRouter.get('/places/nearby', getNearbyPlaces);
apiRouter.get('/places/:id', getPlaceById);

// --- Live Road Alerts (Police/Radar, Roadwork, Road Closure, Accident) ---
apiRouter.get('/alerts', getActiveRoadAlerts);
apiRouter.post('/alerts', telemetryLimiter, optionalAuthenticate, createRoadAlert);
apiRouter.post('/alerts/:id/confirm', writeMutationLimiter, confirmRoadAlert);

// --- Live European Corridor Fuel Prices (Tolls.eu + Redis 6h Cache) ---
apiRouter.get('/fuel/prices', getFuelPrices);

// --- Field Agent Onboarding & Place Moderation (FR-27, FR-28) ---
apiRouter.post(
  '/places/onboard',
  writeMutationLimiter,
  authenticate,
  requireRole('FIELD_AGENT', 'ADMIN'),
  onboardPlace
);
apiRouter.get(
  '/admin/places/pending',
  authenticate,
  requireRole('ADMIN'),
  getPendingPlaces
);
apiRouter.patch(
  '/admin/places/:id/status',
  authenticate,
  requireRole('ADMIN'),
  verifyPlace
);

// --- Video Reviews & Moderation (FR-13, FR-14, FR-15, FR-16) ---
apiRouter.post(
  '/places/:id/reviews',
  writeMutationLimiter,
  optionalAuthenticate,
  submitReview
);
apiRouter.get('/places/:id/reviews', getPlaceReviews);
apiRouter.get(
  '/admin/reviews/pending',
  authenticate,
  requireRole('ADMIN'),
  getPendingReviews
);
apiRouter.patch(
  '/admin/reviews/:id/moderate',
  authenticate,
  requireRole('ADMIN'),
  moderateReview
);

// --- Emergency & Roadside Assistance (FR-09 .. FR-12) ---
apiRouter.get('/emergency/nearest', getEmergencyAssistance);

// --- Border Telemetry (FR-21 .. FR-23) ---
apiRouter.get('/borders/status', getBorderStatuses);
apiRouter.post(
  '/borders/telemetry',
  telemetryLimiter,
  optionalAuthenticate,
  postBorderTelemetry
);

// --- Discount Vouchers (FR-25, FR-26, SEC-06) ---
apiRouter.post('/vouchers/generate', writeMutationLimiter, authenticate, generateVoucher);
apiRouter.post(
  '/vouchers/redeem',
  writeMutationLimiter,
  authenticate,
  requireRole('PARTNER', 'FIELD_AGENT', 'ADMIN'),
  redeemVoucher
);

// --- Auth & GDPR (NFR-07, NFR-11, SEC-01, SEC-03, SEC-04) ---
apiRouter.post('/auth/register', authLimiter, register);
apiRouter.post('/auth/login', authLimiter, login);
apiRouter.post('/auth/dev-quick-login', authLimiter, devQuickLogin);
apiRouter.post('/auth/logout', authenticate, logout);
apiRouter.get('/auth/me', authenticate, getCurrentUser);
apiRouter.delete('/auth/me', authenticate, deleteAccount);
