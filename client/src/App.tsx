import React, { useState, useEffect, useCallback } from 'react';
import { CockpitHeader } from './components/CockpitHeader';
import { FilterControls } from './components/FilterControls';
import { BorderGatesBar } from './components/BorderGatesBar';
import { MapCockpit } from './components/MapCockpit';
import { PlaceDetailModal } from './components/PlaceDetailModal';
import { BorderReportModal } from './components/BorderReportModal';
import { FieldAgentModal } from './components/FieldAgentModal';
import { EmergencyModal } from './components/EmergencyModal';
import { AuthModal } from './components/AuthModal';
import { AdminModerationModal } from './components/AdminModerationModal';
import { FuelPricesModal } from './components/FuelPricesModal';
import { RoadAlertModal } from './components/RoadAlertModal';
import { SilaYoluApiService } from './services/api';
import {
  ActiveRoute,
  PlaceFeature,
  BorderGate,
  BorderDirection,
  UserAccount,
  UserRole,
  LangCode,
  RoadAlert,
} from './types';
import { TRANSLATIONS, CATEGORY_LABELS } from './i18n/translations';
import {
  Map as MapIcon,
  ListFilter,
  ShieldAlert,
  MapPin,
  ChevronRight,
  LocateFixed,
  Check,
  Zap,
  GitFork,
} from 'lucide-react';

export const App: React.FC = () => {
  const [routes, setRoutes] = useState<ActiveRoute[]>([]);
  const [route, setRoute] = useState<ActiveRoute | null>(null);
  const [places, setPlaces] = useState<PlaceFeature[]>([]);
  const [borderGates, setBorderGates] = useState<BorderGate[]>([]);
  const [roadAlerts, setRoadAlerts] = useState<RoadAlert[]>([]);
  const [borderDirection, setBorderDirection] = useState<BorderDirection>('OUTBOUND_TURKEY');

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCountry, setSelectedCountry] = useState<string>('');
  const [selectedBuffer, setSelectedBuffer] = useState<number>(10000);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  const [culturalFilters, setCulturalFilters] = useState<Record<string, boolean>>({});
  const [nearbyCoords, setNearbyCoords] = useState<{ lat: number; lon: number } | null>(null);

  const [lang, setLang] = useState<LangCode>('TR');
  const [juryMode, setJuryMode] = useState<boolean>(false);
  const [isOffline, setIsOffline] = useState<boolean>(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );
  const [reconnectedBanner, setReconnectedBanner] = useState<boolean>(false);
  const [mobileTab, setMobileTab] = useState<'MAP' | 'STOPS' | 'BORDERS'>('MAP');
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(() =>
    SilaYoluApiService.getStoredUser()
  );

  const [selectedPlace, setSelectedPlace] = useState<PlaceFeature | null>(null);
  const [reportingGate, setReportingGate] = useState<BorderGate | null>(null);
  const [isFuelOpen, setIsFuelOpen] = useState<boolean>(false);
  const [isAlertsOpen, setIsAlertsOpen] = useState<boolean>(false);
  const [focusAlert, setFocusAlert] = useState<RoadAlert | null>(null);
  const [isEmergencyOpen, setIsEmergencyOpen] = useState<boolean>(false);
  const [isOnboardOpen, setIsOnboardOpen] = useState<boolean>(false);
  const [isAuthOpen, setIsAuthOpen] = useState<boolean>(false);
  const [isAdminOpen, setIsAdminOpen] = useState<boolean>(false);
  const [selectedGateId, setSelectedGateId] = useState<string | undefined>(undefined);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    async function initData() {
      try {
        const [allRoutes, gates, alerts, verifiedUser] = await Promise.all([
          SilaYoluApiService.getAllRoutes(),
          SilaYoluApiService.getBorderStatuses('OUTBOUND_TURKEY'),
          SilaYoluApiService.getRoadAlerts(),
          SilaYoluApiService.verifyStoredSession(),
        ]);
        if (allRoutes.length > 0) {
          setRoutes(allRoutes);
          setRoute(allRoutes[0]);
        } else {
          const fallbackRoute = await SilaYoluApiService.getActiveRoute();
          setRoutes([fallbackRoute]);
          setRoute(fallbackRoute);
        }
        setBorderGates(gates);
        setRoadAlerts(alerts);
        setCurrentUser(verifiedUser);
        SilaYoluApiService.warmOfflinePack();
      } catch (err) {
        console.error('Initialization error:', err);
      }
    }
    initData();

    const onSessionExpired = () => {
      setCurrentUser(null);
      setIsAuthOpen(true);
    };
    const onBrowserOffline = () => {
      SilaYoluApiService.setOfflineMode(true);
      setIsOffline(true);
      setReconnectedBanner(false);
    };
    const onBrowserOnline = async () => {
      SilaYoluApiService.setOfflineMode(false);
      setIsOffline(false);
      setReconnectedBanner(true);
      try {
        const [gates, alerts] = await Promise.all([
          SilaYoluApiService.getBorderStatuses('OUTBOUND_TURKEY'),
          SilaYoluApiService.getRoadAlerts(),
        ]);
        setBorderGates(gates);
        setRoadAlerts(alerts);
        SilaYoluApiService.warmOfflinePack();
      } catch {
        // ignore transient reconnect hiccup
      }
      setTimeout(() => setReconnectedBanner(false), 5000);
    };

    window.addEventListener('silayolu:session-expired', onSessionExpired);
    window.addEventListener('offline', onBrowserOffline);
    window.addEventListener('online', onBrowserOnline);
    return () => {
      window.removeEventListener('silayolu:session-expired', onSessionExpired);
      window.removeEventListener('offline', onBrowserOffline);
      window.removeEventListener('online', onBrowserOnline);
    };
  }, []);

  const refreshRoadAlerts = useCallback(async () => {
    try {
      const alerts = await SilaYoluApiService.getRoadAlerts();
      setRoadAlerts(alerts);
    } catch (err) {
      console.error('Error refreshing alerts:', err);
    }
  }, []);

  const handleSelectRoute = (nextRoute: ActiveRoute) => {
    setNearbyCoords(null);
    setSelectedCountry('');
    setRoute(nextRoute);
  };

  const handleCycleRoute = () => {
    if (routes.length <= 1 || !route) return;
    const idx = routes.findIndex((r) => r.id === route.id);
    const next = routes[(idx + 1) % routes.length];
    handleSelectRoute(next);
  };

  const refreshBorderGates = useCallback(
    async (dir: BorderDirection = borderDirection) => {
      try {
        const gates = await SilaYoluApiService.getBorderStatuses(dir);
        setBorderGates(gates);
      } catch (err) {
        console.error('Error refreshing gates:', err);
      }
    },
    [borderDirection]
  );

  const handleChangeBorderDirection = (dir: BorderDirection) => {
    setBorderDirection(dir);
    refreshBorderGates(dir);
  };

  const loadPlaces = useCallback(async () => {
    if (!route && !nearbyCoords) return;
    try {
      if (nearbyCoords) {
        const res = await SilaYoluApiService.getNearbyPlaces({
          lat: nearbyCoords.lat,
          lon: nearbyCoords.lon,
          radiusMeters: 75000,
          category: selectedCategory || undefined,
        });
        setPlaces(res.features);
        return;
      }

      const res = await SilaYoluApiService.getPlacesAlongRoute({
        routeId: route?.id,
        bufferMeters: selectedBuffer,
        category: selectedCategory || undefined,
        countryCode: selectedCountry || undefined,
        search: searchQuery || undefined,
        facilitiesFilter: culturalFilters,
        routeCoords: route?.geometry.coordinates,
      });
      setPlaces(res.features);
    } catch (err) {
      console.error('Error fetching corridor places:', err);
    }
  }, [
    route,
    nearbyCoords,
    selectedBuffer,
    selectedCategory,
    selectedCountry,
    searchQuery,
    culturalFilters,
    isOffline,
  ]);

  useEffect(() => {
    loadPlaces();
  }, [loadPlaces]);

  const handleToggleOffline = () => {
    const nextState = !isOffline;
    setIsOffline(nextState);
    SilaYoluApiService.setOfflineMode(nextState);
  };

  const handleToggleCulturalFilter = (key: string) => {
    setCulturalFilters((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const handleToggleNearby = () => {
    if (nearbyCoords) {
      setNearbyCoords(null);
      return;
    }
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lon = pos.coords.longitude;
          const inCorridor = lat >= 36 && lat <= 54 && lon >= 8 && lon <= 36;
          setNearbyCoords(inCorridor ? { lat, lon } : { lat: 43.3209, lon: 21.8958 });
        },
        () => {
          setNearbyCoords({ lat: 43.3209, lon: 21.8958 });
        },
        { timeout: 3500 }
      );
    } else {
      setNearbyCoords({ lat: 43.3209, lon: 21.8958 });
    }
  };

  const handleQuickRoleSwitch = async (role: UserRole) => {
    const res = await SilaYoluApiService.devQuickLogin(role);
    setCurrentUser(res.user);
  };

  const orderedPlaces = [...places].sort(
    (a, b) => b.geometry.coordinates[1] - a.geometry.coordinates[1]
  );

  const renderPlaceCard = (place: PlaceFeature, index: number) => {
    const { properties } = place;
    const catLabel = CATEGORY_LABELS[lang]?.[properties.category] || properties.category;
    const coverImg =
      properties.photos && properties.photos.length > 0 ? properties.photos[0] : null;

    return (
      <button
        key={properties.id}
        type="button"
        onClick={() => setSelectedPlace(place)}
        className="w-full text-left p-2.5 rounded-2xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 hover:border-blue-500/50 transition-all group shadow-md flex items-center gap-3"
      >
        <div className="relative w-14 h-14 rounded-xl overflow-hidden bg-slate-800 shrink-0 border border-slate-700/70">
          {coverImg ? (
            <img
              src={coverImg}
              alt={properties.name}
              loading="lazy"
              onError={(e) => {
                e.currentTarget.style.display = 'none';
              }}
              className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-lg">
              {properties.category === 'EV_CHARGING' ? '⚡' : '🕌'}
            </div>
          )}
          <span className="absolute top-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/85 text-[10px] font-mono font-extrabold text-sky-300">
            #{index + 1}
          </span>
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-0.5">
            <span className="text-[11px] font-bold text-sky-400 truncate">{catLabel}</span>
            {properties.category === 'EV_CHARGING' && properties.facilities?.ev_max_kw ? (
              <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-lime-500/20 text-lime-300 border border-lime-500/40 shrink-0">
                ⚡ {String(properties.facilities.ev_max_kw)} kW DC
              </span>
            ) : (
              properties.partner_discount_rate > 0 && (
                <span className="text-[11px] font-extrabold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
                  %{properties.partner_discount_rate} {t.discountSuffix}
                </span>
              )
            )}
          </div>

          <h4 className="text-xs sm:text-sm font-bold text-white group-hover:text-sky-200 transition truncate">
            {properties.name}
          </h4>

          <div className="flex items-center justify-between mt-0.5 text-xs text-slate-400">
            <span className="flex items-center gap-1 truncate">
              <MapPin className="w-3 h-3 text-slate-500 shrink-0" />
              {properties.city}, {properties.country_code}
            </span>
            <span className="text-emerald-400 font-mono font-semibold shrink-0 ml-2">
              {properties.distance_meters !== undefined
                ? properties.distance_meters < 1000
                  ? `${properties.distance_meters} m`
                  : `${(properties.distance_meters / 1000).toFixed(1)} km`
                : t.onHighway}
            </span>
          </div>
        </div>

        <ChevronRight className="w-4 h-4 text-slate-500 group-hover:text-sky-400 shrink-0" />
      </button>
    );
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-950 text-slate-100 font-sans">
      <CockpitHeader
        route={route}
        currentUser={currentUser}
        lang={lang}
        juryMode={juryMode}
        isOffline={isOffline}
        roadAlertCount={roadAlerts.length}
        onChangeLang={setLang}
        onToggleJuryMode={() => setJuryMode((v) => !v)}
        onToggleOffline={handleToggleOffline}
        onOpenFuel={() => setIsFuelOpen(true)}
        onOpenAlerts={() => setIsAlertsOpen(true)}
        onOpenEmergency={() => setIsEmergencyOpen(true)}
        onOpenOnboard={() => setIsOnboardOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
        onOpenAdmin={() => setIsAdminOpen(true)}
      />

      {(juryMode || isOffline || reconnectedBanner) && (
        <div
          className={`px-4 py-1.5 border-b text-xs flex items-center justify-between shrink-0 ${
            isOffline
              ? 'bg-amber-950/40 border-amber-800/50 text-amber-200'
              : reconnectedBanner
              ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-200'
              : 'bg-slate-900/90 border-slate-800 text-cyan-300'
          }`}
        >
          <div className="flex items-center gap-2 truncate font-mono">
            <span
              className={`w-2 h-2 rounded-full shrink-0 ${
                isOffline
                  ? 'bg-amber-400'
                  : reconnectedBanner
                  ? 'bg-emerald-400'
                  : 'bg-cyan-400 animate-pulse'
              }`}
            />
            {isOffline ? (
              <span>
                Çevrimdışı Koridor Önbelleği Aktif ({SilaYoluApiService.getOfflineCacheSizeLabel()} • Son Senkron: {SilaYoluApiService.getOfflineCacheUpdatedLabel()} • Nokta-Segment Haversine Motoru)
              </span>
            ) : reconnectedBanner ? (
              <span>
                Bağlantı yeniden sağlandı — canlı sınır kapıları, yol bildirimleri ve koridor durakları senkronize edildi.
              </span>
            ) : (
              <span>
                JÜRİ TELEMETRİ MODU: PostGIS 16-3.4 route_segments GIST + Redis 7 Cache + Argon2id/JWT
              </span>
            )}
          </div>
        </div>
      )}

      {/* ==================== DESKTOP & CAR COCKPIT (>= 1024px) ==================== */}
      <div className="hidden lg:flex flex-1 overflow-hidden relative min-h-0">
        <aside className="w-[410px] bg-slate-900/95 border-r border-slate-800/90 flex flex-col z-20 shadow-2xl overflow-hidden shrink-0">
          <div className="p-3.5 overflow-y-auto flex-1 space-y-3.5 scrollbar-thin">
            <FilterControls
              lang={lang}
              juryMode={juryMode}
              routes={routes}
              activeRoute={route}
              onSelectRoute={handleSelectRoute}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCountry={selectedCountry}
              onCountryChange={setSelectedCountry}
              selectedBuffer={selectedBuffer}
              onBufferChange={(buf) => {
                setNearbyCoords(null);
                setSelectedBuffer(buf);
              }}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              culturalFilters={culturalFilters}
              onToggleCulturalFilter={handleToggleCulturalFilter}
              nearbyActive={!!nearbyCoords}
              onToggleNearby={handleToggleNearby}
              totalResults={orderedPlaces.length}
            />

            <div className="pt-2.5 border-t border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                <span>{t.corridorStops}</span>
                <span className="font-mono text-emerald-400">
                  {orderedPlaces.length} {t.stopsCount}
                </span>
              </div>

              {orderedPlaces.length === 0 ? (
                <div className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 text-xs text-slate-400 text-center">
                  Seçili kriterlere uygun durak bulunamadı.
                </div>
              ) : (
                <div className="space-y-2">
                  {orderedPlaces.map((p, idx) => renderPlaceCard(p, idx))}
                </div>
              )}
            </div>
          </div>
        </aside>

        <main className="flex-1 relative overflow-hidden">
          <MapCockpit
            route={route}
            places={orderedPlaces}
            borderGates={borderGates}
            roadAlerts={roadAlerts}
            borderDirection={borderDirection}
            bufferMeters={selectedBuffer}
            lang={lang}
            userCoords={nearbyCoords}
            focusAlert={focusAlert}
            onSelectPlace={(p) => setSelectedPlace(p)}
            onSelectBorderGate={(g) => setSelectedGateId(g.id)}
            onSelectRoadAlert={() => setIsAlertsOpen(true)}
            selectedGateId={selectedGateId}
          />
        </main>
      </div>

      <div className="hidden lg:block shrink-0">
        <BorderGatesBar
          gates={borderGates}
          direction={borderDirection}
          lang={lang}
          juryMode={juryMode}
          isOffline={isOffline}
          onChangeDirection={handleChangeBorderDirection}
          onOpenReportModal={(gate) => setReportingGate(gate)}
          onSelectGateOnMap={(gate) => setSelectedGateId(gate.id)}
        />
      </div>

      {/* ==================== NATIVE-FEEL MOBILE UI (< 1024px) ==================== */}
      <div className="flex lg:hidden flex-1 flex-col overflow-hidden relative min-h-0">
        {mobileTab === 'MAP' && (
          <div className="flex-1 relative overflow-hidden flex flex-col min-h-0">
            <div className="absolute top-2.5 left-2 right-2 z-20 flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
              {routes.length > 1 && (
                <button
                  type="button"
                  onClick={handleCycleRoute}
                  className="min-h-[42px] px-2.5 rounded-xl text-[11px] font-bold shadow-lg backdrop-blur-md border bg-sky-600/95 text-white border-sky-400 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <GitFork className="w-3.5 h-3.5" />
                  <span>{route?.distanceKm ? `${route.distanceKm} km` : 'Rota'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() =>
                  setSelectedCategory((c) => (c === 'EV_CHARGING' ? '' : 'EV_CHARGING'))
                }
                className={`min-h-[42px] px-2.5 rounded-xl text-[11px] font-bold shadow-lg backdrop-blur-md border flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  selectedCategory === 'EV_CHARGING'
                    ? 'bg-lime-500 text-slate-950 border-lime-300'
                    : 'bg-slate-900/90 text-lime-300 border-lime-500/40'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>EV Şarj</span>
              </button>

              <button
                type="button"
                onClick={handleToggleNearby}
                className={`min-h-[42px] px-2.5 rounded-xl text-[11px] font-bold shadow-lg backdrop-blur-md border flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  nearbyCoords
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-slate-900/90 text-slate-100 border-slate-700'
                }`}
              >
                <LocateFixed className="w-3.5 h-3.5 text-emerald-400" />
                <span>{t.nearbyMe}</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleCulturalFilter('is_halal_certified')}
                className={`min-h-[42px] px-2.5 rounded-xl text-[11px] font-bold shadow-lg backdrop-blur-md border flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  culturalFilters.is_halal_certified
                    ? 'bg-emerald-600 text-white border-emerald-400'
                    : 'bg-slate-900/90 text-slate-200 border-slate-700'
                }`}
              >
                {culturalFilters.is_halal_certified && <Check className="w-3.5 h-3.5" />}
                <span>🥩 Helal</span>
              </button>

              <button
                type="button"
                onClick={() => handleToggleCulturalFilter('has_prayer_room')}
                className={`min-h-[42px] px-2.5 rounded-xl text-[11px] font-bold shadow-lg backdrop-blur-md border flex items-center gap-1 whitespace-nowrap shrink-0 ${
                  culturalFilters.has_prayer_room
                    ? 'bg-cyan-600 text-white border-cyan-400'
                    : 'bg-slate-900/90 text-slate-200 border-slate-700'
                }`}
              >
                {culturalFilters.has_prayer_room && <Check className="w-3.5 h-3.5" />}
                <span>🕌 Mescit</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setSelectedBuffer((b) => (b === 10000 ? 20000 : b === 20000 ? 5000 : 10000))
                }
                className="min-h-[42px] px-2.5 rounded-xl text-[11px] font-mono font-extrabold bg-blue-600/95 text-white border border-blue-400 shadow-lg whitespace-nowrap shrink-0"
              >
                {selectedBuffer / 1000} km
              </button>
            </div>

            <div className="flex-1 relative min-h-0">
              <MapCockpit
                route={route}
                places={orderedPlaces}
                borderGates={borderGates}
                roadAlerts={roadAlerts}
                borderDirection={borderDirection}
                bufferMeters={selectedBuffer}
                lang={lang}
                userCoords={nearbyCoords}
                focusAlert={focusAlert}
                onSelectPlace={(p) => setSelectedPlace(p)}
                onSelectBorderGate={(g) => setReportingGate(g)}
                onSelectRoadAlert={() => setIsAlertsOpen(true)}
                selectedGateId={selectedGateId}
              />
            </div>

            <div className="bg-slate-900/95 border-t border-slate-800 px-3.5 py-2 z-20 shrink-0">
              <button
                type="button"
                onClick={() => setMobileTab('STOPS')}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 flex items-center justify-between text-xs font-bold text-white"
              >
                <span>{orderedPlaces.length} Anlaşmalı Durak & Filtreler</span>
                <span className="text-sky-400 flex items-center gap-1">
                  Listeyi Aç <ChevronRight className="w-4 h-4" />
                </span>
              </button>
            </div>
          </div>
        )}

        {mobileTab === 'STOPS' && (
          <div className="flex-1 overflow-y-auto p-3.5 space-y-4 bg-slate-900 min-h-0">
            <FilterControls
              lang={lang}
              juryMode={juryMode}
              routes={routes}
              activeRoute={route}
              onSelectRoute={handleSelectRoute}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCountry={selectedCountry}
              onCountryChange={setSelectedCountry}
              selectedBuffer={selectedBuffer}
              onBufferChange={(buf) => {
                setNearbyCoords(null);
                setSelectedBuffer(buf);
              }}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              culturalFilters={culturalFilters}
              onToggleCulturalFilter={handleToggleCulturalFilter}
              nearbyActive={!!nearbyCoords}
              onToggleNearby={handleToggleNearby}
              totalResults={orderedPlaces.length}
            />

            <div className="pt-3 border-t border-slate-800 space-y-2.5 pb-4">
              <h3 className="text-xs font-extrabold uppercase text-slate-300">
                {t.corridorStops} ({orderedPlaces.length})
              </h3>
              {orderedPlaces.map((p, idx) => renderPlaceCard(p, idx))}
            </div>
          </div>
        )}

        {mobileTab === 'BORDERS' && (
          <BorderGatesBar
            gates={borderGates}
            direction={borderDirection}
            lang={lang}
            juryMode={juryMode}
            isOffline={isOffline}
            forceExpanded={true}
            onChangeDirection={handleChangeBorderDirection}
            onOpenReportModal={(gate) => setReportingGate(gate)}
            onSelectGateOnMap={(gate) => {
              setSelectedGateId(gate.id);
              setMobileTab('MAP');
            }}
          />
        )}

        <nav className="bg-slate-950 border-t border-slate-800 grid grid-cols-3 px-2 py-1.5 gap-1.5 shrink-0 z-30">
          <button
            type="button"
            onClick={() => setMobileTab('MAP')}
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-bold transition ${
              mobileTab === 'MAP'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <MapIcon className="w-4 h-4" />
            <span>{t.tabMap}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('STOPS')}
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-bold transition ${
              mobileTab === 'STOPS'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ListFilter className="w-4 h-4" />
            <span>
              {t.tabStops} ({orderedPlaces.length})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileTab('BORDERS')}
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 text-xs font-bold transition ${
              mobileTab === 'BORDERS'
                ? 'bg-blue-600 text-white shadow-md'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <ShieldAlert className="w-4 h-4" />
            <span>
              {t.tabBorders} ({borderGates.length})
            </span>
          </button>
        </nav>
      </div>

      {/* ==================== MODALS ==================== */}
      <PlaceDetailModal
        place={selectedPlace}
        currentUser={currentUser}
        onClose={() => setSelectedPlace(null)}
        onRequireAuth={() => {
          setSelectedPlace(null);
          setIsAuthOpen(true);
        }}
        onAuthChange={setCurrentUser}
      />

      <BorderReportModal
        gate={reportingGate}
        defaultDirection={borderDirection}
        onClose={() => setReportingGate(null)}
        onReportSuccess={() => refreshBorderGates(borderDirection)}
      />

      <FieldAgentModal
        isOpen={isOnboardOpen}
        currentUser={currentUser}
        onClose={() => setIsOnboardOpen(false)}
        onSuccess={loadPlaces}
        onSwitchToFieldAgent={() => handleQuickRoleSwitch('FIELD_AGENT')}
      />

      <EmergencyModal
        isOpen={isEmergencyOpen}
        onClose={() => setIsEmergencyOpen(false)}
      />

      <AuthModal
        isOpen={isAuthOpen}
        currentUser={currentUser}
        onClose={() => setIsAuthOpen(false)}
        onAuthChange={setCurrentUser}
      />

      <AdminModerationModal
        isOpen={isAdminOpen}
        currentUser={currentUser}
        onClose={() => setIsAdminOpen(false)}
        onModerationComplete={loadPlaces}
        onSwitchToAdmin={() => handleQuickRoleSwitch('ADMIN')}
      />

      <FuelPricesModal
        isOpen={isFuelOpen}
        onClose={() => setIsFuelOpen(false)}
      />

      <RoadAlertModal
        isOpen={isAlertsOpen}
        alerts={roadAlerts}
        currentUser={currentUser}
        onClose={() => setIsAlertsOpen(false)}
        onAlertsUpdated={refreshRoadAlerts}
        onFocusAlertOnMap={(alert) => {
          setFocusAlert(alert);
          setMobileTab('MAP');
        }}
      />
    </div>
  );
};
