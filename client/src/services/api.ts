import {
  ActiveRoute,
  FeatureCollection,
  BorderGate,
  BorderDirection,
  VoucherResponse,
  VoucherRedeemResponse,
  PlaceFeature,
  UserAccount,
  UserRole,
  ReviewItem,
  EmergencyResponse,
  RoadAlert,
  RoadAlertType,
  FuelPricesPayload,
} from '../types';
import { calculateMinDistanceToRoute } from '../utils/haversine';

const BASE_URL = '/api/v1';

const CACHE_KEY_ROUTE = 'silayolu_cache_route';
const CACHE_KEY_ALL_ROUTES = 'silayolu_cache_all_routes';
const CACHE_KEY_PLACES = 'silayolu_cache_places_50km';
const CACHE_KEY_BORDERS = 'silayolu_cache_borders';
const CACHE_KEY_EMERGENCY = 'silayolu_cache_emergency';
const CACHE_KEY_ALERTS = 'silayolu_cache_road_alerts';
const CACHE_KEY_FUEL = 'silayolu_cache_fuel_prices';
const CACHE_KEY_UPDATED_AT = 'silayolu_cache_updated_at';
const STORAGE_KEY_TOKEN = 'silayolu_jwt_token';
const STORAGE_KEY_USER = 'silayolu_auth_user';

export class SilaYoluApiService {
  private static isOfflineMode: boolean = false;

  public static setOfflineMode(enabled: boolean): void {
    this.isOfflineMode = enabled;
  }

  public static getOfflineMode(): boolean {
    return this.isOfflineMode;
  }

  public static getOfflineCacheSizeLabel(): string {
    let bytes = 0;
    for (const key of [
      CACHE_KEY_ROUTE,
      CACHE_KEY_ALL_ROUTES,
      CACHE_KEY_PLACES,
      CACHE_KEY_BORDERS,
      CACHE_KEY_EMERGENCY,
      CACHE_KEY_ALERTS,
      CACHE_KEY_FUEL,
    ]) {
      const val = localStorage.getItem(key);
      if (val) bytes += val.length * 2;
    }
    return bytes >= 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${bytes} B`;
  }

  public static getOfflineCacheUpdatedLabel(): string {
    const raw = localStorage.getItem(CACHE_KEY_UPDATED_AT);
    if (!raw) return 'Henüz senkronize edilmedi';
    try {
      return new Date(raw).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return 'Güncel';
    }
  }

  public static getToken(): string | null {
    return localStorage.getItem(STORAGE_KEY_TOKEN);
  }

  public static getStoredUser(): UserAccount | null {
    const raw = localStorage.getItem(STORAGE_KEY_USER);
    if (!raw) return null;
    try {
      return JSON.parse(raw);
    } catch {
      return null;
    }
  }

  public static saveSession(token: string, user: UserAccount): void {
    localStorage.setItem(STORAGE_KEY_TOKEN, token);
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
  }

  public static clearSession(): void {
    localStorage.removeItem(STORAGE_KEY_TOKEN);
    localStorage.removeItem(STORAGE_KEY_USER);
  }

  private static handleUnauthorized(): void {
    this.clearSession();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('silayolu:session-expired'));
    }
  }

  /**
   * Validates stored JWT against live /auth/me on app boot; silently clears expired/stale sessions.
   */
  public static async verifyStoredSession(): Promise<UserAccount | null> {
    if (!this.getToken()) return null;
    try {
      const res = await fetch(`${BASE_URL}/auth/me`, {
        headers: this.authHeaders(),
      });
      if (res.status === 401) {
        this.clearSession();
        return null;
      }
      if (!res.ok) return this.getStoredUser();
      const body = await res.json();
      if (body?.user) {
        localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(body.user));
        return body.user;
      }
      return this.getStoredUser();
    } catch {
      return this.getStoredUser();
    }
  }

  private static authHeaders(): Record<string, string> {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = this.getToken();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  }

  public static async login(email: string, password: string): Promise<{ user: UserAccount; token: string }> {
    const res = await fetch(`${BASE_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.message || body.error || 'Giriş başarısız oldu.');
    }
    this.saveSession(body.token, body.user);
    return body;
  }

  public static async devQuickLogin(role: UserRole): Promise<{ user: UserAccount; token: string }> {
    const res = await fetch(`${BASE_URL}/auth/dev-quick-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.message || body.error || 'Hızlı rol geçişi başarısız oldu.');
    }
    this.saveSession(body.token, body.user);
    return body;
  }

  /**
   * Fetches a short-lived PARTNER terminal token in memory WITHOUT modifying the active user session.
   */
  public static async fetchEphemeralPartnerToken(): Promise<string> {
    const res = await fetch(`${BASE_URL}/auth/dev-quick-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'PARTNER' }),
    });
    const body = await res.json();
    if (!res.ok || !body.token) {
      throw new Error(body.message || 'İşletme kasa terminali doğrulaması başlatılamadı.');
    }
    return body.token;
  }

  public static async logout(): Promise<void> {
    try {
      if (this.getToken()) {
        await fetch(`${BASE_URL}/auth/logout`, {
          method: 'POST',
          headers: this.authHeaders(),
        });
      }
    } catch {
      // ignore network error
    } finally {
      this.clearSession();
    }
  }

  public static async register(params: {
    email: string;
    password: string;
    fullName?: string;
  }): Promise<{ user: UserAccount; token: string }> {
    const res = await fetch(`${BASE_URL}/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.message || body.error || 'Kayıt başarısız oldu.');
    }
    this.saveSession(body.token, body.user);
    return body;
  }

  public static async deleteAccountGdpr(): Promise<{ success: boolean; pseudonym?: string; message: string }> {
    const res = await fetch(`${BASE_URL}/auth/me`, {
      method: 'DELETE',
      headers: this.authHeaders(),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.message || body.error || 'GDPR silme işlemi başarısız oldu.');
    }
    this.clearSession();
    return body;
  }

  public static async warmOfflinePack(): Promise<void> {
    try {
      const [places50k, emergencyDefault] = await Promise.all([
        fetch(`${BASE_URL}/places/along-route`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ bufferMeters: 50000 }),
        }).then((r) => (r.ok ? r.json() : null)),
        fetch(`${BASE_URL}/emergency/nearest?lat=44.7866&lon=20.4489&radiusMeters=300000`).then((r) =>
          r.ok ? r.json() : null
        ),
      ]);
      if (places50k) localStorage.setItem(CACHE_KEY_PLACES, JSON.stringify(places50k));
      if (emergencyDefault) localStorage.setItem(CACHE_KEY_EMERGENCY, JSON.stringify(emergencyDefault));
      localStorage.setItem(CACHE_KEY_UPDATED_AT, new Date().toISOString());
    } catch {
      // ignore
    }
  }

  public static async getActiveRoute(): Promise<ActiveRoute> {
    if (this.isOfflineMode) {
      const cached = localStorage.getItem(CACHE_KEY_ROUTE);
      if (cached) return JSON.parse(cached);
    }

    const res = await fetch(`${BASE_URL}/routes/active`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: ActiveRoute = await res.json();
    localStorage.setItem(CACHE_KEY_ROUTE, JSON.stringify(data));
    return data;
  }

  public static async getAllRoutes(): Promise<ActiveRoute[]> {
    if (this.isOfflineMode) {
      const cached = localStorage.getItem(CACHE_KEY_ALL_ROUTES);
      if (cached) return JSON.parse(cached);
      const single = localStorage.getItem(CACHE_KEY_ROUTE);
      return single ? [JSON.parse(single)] : [];
    }

    const res = await fetch(`${BASE_URL}/routes`);
    if (!res.ok) {
      const single = await this.getActiveRoute();
      return [single];
    }
    const body = await res.json();
    const routes: ActiveRoute[] = body.routes || [];
    if (routes.length > 0) {
      localStorage.setItem(CACHE_KEY_ALL_ROUTES, JSON.stringify(routes));
      localStorage.setItem(CACHE_KEY_ROUTE, JSON.stringify(routes[0]));
    }
    return routes;
  }

  public static async getFuelPrices(refresh = false): Promise<FuelPricesPayload> {
    if (this.isOfflineMode) {
      const cached = localStorage.getItem(CACHE_KEY_FUEL);
      if (cached) return JSON.parse(cached);
      throw new Error('Çevrimdışı modda kayıtlı yakıt verisi bulunamadı.');
    }

    const qs = refresh ? '?refresh=true' : '';
    const res = await fetch(`${BASE_URL}/fuel/prices${qs}`);
    if (!res.ok) throw new Error(`Yakıt fiyatları alınamadı (HTTP ${res.status}).`);
    const data: FuelPricesPayload = await res.json();
    localStorage.setItem(CACHE_KEY_FUEL, JSON.stringify(data));
    return data;
  }

  public static async getRoadAlerts(): Promise<RoadAlert[]> {
    if (this.isOfflineMode) {
      const cached = localStorage.getItem(CACHE_KEY_ALERTS);
      if (cached) return JSON.parse(cached);
      return [];
    }

    const res = await fetch(`${BASE_URL}/alerts`);
    if (!res.ok) return [];
    const body = await res.json();
    const alerts: RoadAlert[] = body.alerts || [];
    localStorage.setItem(CACHE_KEY_ALERTS, JSON.stringify(alerts));
    return alerts;
  }

  public static async createRoadAlert(payload: {
    alertType: RoadAlertType;
    title: string;
    description?: string;
    countryCode: string;
    highwayName?: string;
    latitude: number;
    longitude: number;
    reporterName?: string;
  }): Promise<{ success: boolean; message: string; alert: RoadAlert }> {
    if (this.isOfflineMode) {
      throw new Error('Çevrimdışı modda canlı yol bildirimi gönderilemez.');
    }
    const res = await fetch(`${BASE_URL}/alerts`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    if (!res.ok) {
      const detail =
        Array.isArray(body.details) && body.details[0]?.message
          ? body.details[0].message
          : null;
      throw new Error(detail || body.message || body.error || 'Yol bildirimi kaydedilemedi.');
    }
    return body;
  }

  public static async confirmRoadAlert(
    id: string
  ): Promise<{ success: boolean; id: string; confirmations: number }> {
    if (this.isOfflineMode) {
      throw new Error('Çevrimdışı modda bildirim onaylanamaz.');
    }
    const res = await fetch(`${BASE_URL}/alerts/${id}/confirm`, {
      method: 'POST',
      headers: this.authHeaders(),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.message || body.error || 'Bildirim onaylanamadı.');
    }
    return body;
  }

  public static async getPlacesAlongRoute(params: {
    routeId?: string;
    bufferMeters?: number;
    category?: string;
    countryCode?: string;
    search?: string;
    facilitiesFilter?: Record<string, boolean>;
    routeCoords?: [number, number][];
  }): Promise<FeatureCollection> {
    const buffer = params.bufferMeters || 10000;
    const searchNorm = params.search?.trim().toLowerCase() || '';
    const countryNorm = params.countryCode?.trim().toUpperCase() || '';

    const activeFacilities: Record<string, boolean> = {};
    if (params.facilitiesFilter) {
      for (const [k, v] of Object.entries(params.facilitiesFilter)) {
        if (v === true) activeFacilities[k] = true;
      }
    }

    if (this.isOfflineMode) {
      const cached = localStorage.getItem(CACHE_KEY_PLACES);
      if (cached) {
        const fullCollection: FeatureCollection = JSON.parse(cached);
        const filteredFeatures = fullCollection.features.filter((f) => {
          if (params.category && f.properties.category !== params.category) return false;
          if (countryNorm && f.properties.country_code !== countryNorm) return false;
          if (
            searchNorm &&
            !f.properties.name.toLowerCase().includes(searchNorm) &&
            !(f.properties.city || '').toLowerCase().includes(searchNorm)
          ) {
            return false;
          }
          for (const [key, val] of Object.entries(activeFacilities)) {
            if (val && !f.properties.facilities[key]) return false;
          }
          if (params.routeCoords) {
            const dist = calculateMinDistanceToRoute(f.geometry.coordinates, params.routeCoords);
            f.properties.distance_meters = dist;
            return dist <= buffer;
          }
          return true;
        });

        return {
          type: 'FeatureCollection',
          total: filteredFeatures.length,
          features: filteredFeatures,
        };
      }
      return { type: 'FeatureCollection', total: 0, features: [] };
    }

    const res = await fetch(`${BASE_URL}/places/along-route`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        routeId: params.routeId,
        bufferMeters: buffer,
        category: params.category || undefined,
        countryCode: countryNorm || undefined,
        search: params.search?.trim() || undefined,
        facilitiesFilter: Object.keys(activeFacilities).length > 0 ? activeFacilities : undefined,
      }),
    });

    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: FeatureCollection = await res.json();

    if (buffer >= 20000 && !params.category && !countryNorm && !searchNorm && Object.keys(activeFacilities).length === 0) {
      localStorage.setItem(CACHE_KEY_PLACES, JSON.stringify(data));
    }
    return data;
  }

  public static async getNearbyPlaces(params: {
    lat: number;
    lon: number;
    radiusMeters?: number;
    category?: string;
  }): Promise<FeatureCollection> {
    if (this.isOfflineMode) {
      const cached = localStorage.getItem(CACHE_KEY_PLACES);
      if (cached) return JSON.parse(cached);
      return { type: 'FeatureCollection', total: 0, features: [] };
    }

    const qs = new URLSearchParams({
      lat: String(params.lat),
      lon: String(params.lon),
      radiusMeters: String(params.radiusMeters || 50000),
    });
    if (params.category) qs.set('category', params.category);

    const res = await fetch(`${BASE_URL}/places/nearby?${qs.toString()}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  }

  public static async getPlaceReviews(placeId: string): Promise<ReviewItem[]> {
    if (this.isOfflineMode) return [];
    const res = await fetch(`${BASE_URL}/places/${placeId}/reviews`);
    if (!res.ok) return [];
    const data = await res.json();
    return data.reviews || [];
  }

  public static async submitPlaceReview(
    placeId: string,
    payload: {
      authorName?: string;
      rating: number;
      comment: string;
      videoUrl?: string;
    }
  ): Promise<{ message: string; review: ReviewItem }> {
    if (this.isOfflineMode) {
      throw new Error('Çevrimdışı modda yeni inceleme gönderilemez.');
    }
    const res = await fetch(`${BASE_URL}/places/${placeId}/reviews`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.message || body.error || 'Yorum gönderilemedi.');
    }
    return body;
  }

  public static async getBorderStatuses(direction?: BorderDirection): Promise<BorderGate[]> {
    if (this.isOfflineMode) {
      const cached = localStorage.getItem(CACHE_KEY_BORDERS);
      if (cached) return JSON.parse(cached);
      return [];
    }

    const qs = direction ? `?direction=${direction}` : '';
    const res = await fetch(`${BASE_URL}/borders/status${qs}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const gates: BorderGate[] = data.gates || [];
    localStorage.setItem(CACHE_KEY_BORDERS, JSON.stringify(gates));
    return gates;
  }

  public static async submitBorderTelemetry(data: {
    gateId: string;
    userLat: number;
    userLon: number;
    direction: BorderDirection;
    reportedWaitMinutes: number;
  }): Promise<{
    success: boolean;
    reportId: string;
    gateName: string;
    distanceMeters: number;
    isQuarantined: boolean;
  }> {
    if (this.isOfflineMode) {
      throw new Error('Çevrimdışı modda canlı sınır bildirimi gönderilemez.');
    }
    const res = await fetch(`${BASE_URL}/borders/telemetry`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify(data),
    });
    const body = await res.json();
    if (!res.ok) {
      const err: any = new Error(body.message || body.error || 'Telemetri gönderilemedi.');
      err.code = body.error;
      err.distanceMeters = body.distanceMeters;
      throw err;
    }
    return body;
  }

  public static async generateVoucher(placeId: string): Promise<VoucherResponse> {
    if (this.isOfflineMode) {
      throw new Error('Dinamik imzalı kupon üretimi için çevrimiçi bağlantı gerekir.');
    }
    const res = await fetch(`${BASE_URL}/vouchers/generate`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify({ placeId }),
    });
    const body = await res.json();
    if (res.status === 401) {
      this.handleUnauthorized();
      throw new Error('Oturum süreniz doldu. Lütfen tekrar giriş yapın.');
    }
    if (!res.ok) {
      throw new Error(body.message || body.error || 'Kupon üretilemedi.');
    }
    return body;
  }

  public static async redeemVoucher(
    hmacSignature: string,
    overrideBearerToken?: string
  ): Promise<VoucherRedeemResponse> {
    const headers = this.authHeaders();
    if (overrideBearerToken) {
      headers['Authorization'] = `Bearer ${overrideBearerToken}`;
    }
    const res = await fetch(`${BASE_URL}/vouchers/redeem`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ hmacSignature }),
    });
    const body = await res.json();
    if (!res.ok) {
      throw new Error(body.message || body.error || 'Kupon doğrulanamadı.');
    }
    return body;
  }

  public static async getEmergencyNearest(lat: number, lon: number): Promise<EmergencyResponse> {
    if (this.isOfflineMode) {
      const cached = localStorage.getItem(CACHE_KEY_EMERGENCY);
      if (cached) return JSON.parse(cached);
      return { roadside_assistance: { type: 'FeatureCollection', total: 0, features: [] }, consulates: [] };
    }

    const res = await fetch(`${BASE_URL}/emergency/nearest?lat=${lat}&lon=${lon}&radiusMeters=300000`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data: EmergencyResponse = await res.json();
    localStorage.setItem(CACHE_KEY_EMERGENCY, JSON.stringify(data));
    return data;
  }

  public static async onboardPlace(payload: {
    name: string;
    category: string;
    countryCode: string;
    city: string;
    address: string;
    latitude: number;
    longitude: number;
    phone?: string;
    whatsapp?: string;
    isPartner: boolean;
    partnerDiscountRate: number;
    partnerDiscountTerms?: string;
    facilities: Record<string, boolean>;
    photos?: string[];
  }): Promise<any> {
    const res = await fetch(`${BASE_URL}/places/onboard`, {
      method: 'POST',
      headers: this.authHeaders(),
      body: JSON.stringify(payload),
    });
    const body = await res.json();
    if (!res.ok) {
      const detailMsg =
        Array.isArray(body.details) && body.details[0]?.message
          ? `${body.details[0].path?.join('.') || 'Alan'}: ${body.details[0].message}`
          : null;
      throw new Error(detailMsg || body.message || body.error || 'Tesis kaydı başarısız oldu.');
    }
    return body;
  }

  public static async getPendingPlaces(): Promise<PlaceFeature[]> {
    const res = await fetch(`${BASE_URL}/admin/places/pending`, {
      headers: this.authHeaders(),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || body.error || 'Yetkisiz erişim');
    return body.places || [];
  }

  public static async verifyPlace(placeId: string, action: 'APPROVE' | 'REJECT'): Promise<any> {
    const res = await fetch(`${BASE_URL}/admin/places/${placeId}/status`, {
      method: 'PATCH',
      headers: this.authHeaders(),
      body: JSON.stringify({ action }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || body.error || 'Onay işlemi başarısız');
    return body;
  }

  public static async getPendingReviews(): Promise<ReviewItem[]> {
    const res = await fetch(`${BASE_URL}/admin/reviews/pending`, {
      headers: this.authHeaders(),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || body.error || 'Yetkisiz erişim');
    return body.reviews || [];
  }

  public static async moderateReview(
    reviewId: string,
    action: 'APPROVE' | 'REJECT',
    rejectionReason?: string
  ): Promise<any> {
    const res = await fetch(`${BASE_URL}/admin/reviews/${reviewId}/moderate`, {
      method: 'PATCH',
      headers: this.authHeaders(),
      body: JSON.stringify({ action, rejectionReason }),
    });
    const body = await res.json();
    if (!res.ok) throw new Error(body.message || body.error || 'Moderasyon başarısız');
    return body;
  }
}
