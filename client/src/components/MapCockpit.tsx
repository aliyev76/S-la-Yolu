import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import * as turf from '@turf/turf';
import { ActiveRoute, PlaceFeature, BorderGate, BorderDirection, LangCode, RoadAlert } from '../types';
import { CATEGORY_LABELS } from '../i18n/translations';
import { Info, ChevronDown, ChevronUp } from 'lucide-react';

interface MapCockpitProps {
  route: ActiveRoute | null;
  places: PlaceFeature[];
  borderGates: BorderGate[];
  roadAlerts: RoadAlert[];
  borderDirection: BorderDirection;
  bufferMeters: number;
  lang: LangCode;
  userCoords?: { lat: number; lon: number } | null;
  focusAlert?: RoadAlert | null;
  onSelectPlace: (place: PlaceFeature) => void;
  onSelectBorderGate: (gate: BorderGate) => void;
  onSelectRoadAlert: (alert: RoadAlert) => void;
  selectedGateId?: string;
}

function createSafeTooltipNode(title: string, subtitle: string): HTMLElement {
  const wrap = document.createElement('div');
  const strong = document.createElement('strong');
  strong.textContent = title;
  strong.style.display = 'block';
  strong.style.fontSize = '12px';
  strong.style.color = '#f8fafc';

  const sub = document.createElement('span');
  sub.textContent = subtitle;
  sub.style.fontSize = '11px';
  sub.style.color = '#94a3b8';

  wrap.appendChild(strong);
  wrap.appendChild(sub);
  return wrap;
}

/**
 * Iterative force-directed spatial deconfliction for corridor overview zoom
 * so zero Place or Border Gate pins overlap around Niš/Gradina or Kapıkule/Edirne.
 */
function deconflictCombinedPoints(
  points: { lat: number; lon: number }[],
  minDistDeg: number
): { lat: number; lon: number }[] {
  const pts = points.map((p) => ({ lat: p.lat, lon: p.lon }));

  for (let iter = 0; iter < 14; iter++) {
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const dLat = pts[j].lat - pts[i].lat;
        const dLon = (pts[j].lon - pts[i].lon) * 0.72; // aspect-corrected longitude at ~43°N
        const dist = Math.hypot(dLat, dLon);
        if (dist < minDistDeg) {
          const push = (minDistDeg - dist) / 2 + 0.015;
          const angle =
            dist > 0.0001
              ? Math.atan2(dLat, dLon)
              : ((i * 67 + j * 43) % 360) * (Math.PI / 180);
          const shiftLat = Math.sin(angle) * push;
          const shiftLon = (Math.cos(angle) * push) / 0.72;
          pts[i].lat -= shiftLat;
          pts[i].lon -= shiftLon;
          pts[j].lat += shiftLat;
          pts[j].lon += shiftLon;
        }
      }
    }
  }
  return pts;
}

export const MapCockpit: React.FC<MapCockpitProps> = ({
  route,
  places,
  borderGates,
  roadAlerts,
  borderDirection,
  bufferMeters,
  lang,
  userCoords,
  focusAlert,
  onSelectPlace,
  onSelectBorderGate,
  onSelectRoadAlert,
  selectedGateId,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const routeLayerRef = useRef<L.Polyline | null>(null);
  const bufferLayerRef = useRef<L.GeoJSON | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const borderMarkersLayerRef = useRef<L.LayerGroup | null>(null);
  const alertsLayerRef = useRef<L.LayerGroup | null>(null);
  const userMarkerRef = useRef<L.LayerGroup | null>(null);
  const [legendOpen, setLegendOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [44.6, 20.5],
      zoom: 6,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: false,
    });

    // Watermark-free, zero-API-key Esri World Dark Gray Canvas + crisp city/highway reference labels
    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}',
      {
        attribution: '&copy; Esri, HERE, Garmin, OpenStreetMap',
        maxZoom: 16,
      }
    ).addTo(map);

    L.tileLayer(
      'https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}',
      {
        maxZoom: 16,
        opacity: 0.92,
      }
    ).addTo(map);

    // Bottom-right zoom control so mobile top floating filter pills are NEVER covered
    L.control.zoom({ position: 'bottomright' }).addTo(map);

    mapInstanceRef.current = map;
    markersLayerRef.current = L.layerGroup().addTo(map);
    borderMarkersLayerRef.current = L.layerGroup().addTo(map);
    alertsLayerRef.current = L.layerGroup().addTo(map);
    userMarkerRef.current = L.layerGroup().addTo(map);

    const fitAppropriateView = () => {
      if (!routeLayerRef.current || !mapContainerRef.current) return;
      const w = mapContainerRef.current.clientWidth;
      if (w <= 0) return;
      if (w < 640) {
        // On narrow portrait mobile, focus cleanly on the active HU-RS-BG-TR transit corridor (zoom 6)
        // instead of zooming all the way out to Stockholm & Libya (zoom 4)!
        map.setView([43.95, 22.8], 6, { animate: false });
      } else {
        map.fitBounds(routeLayerRef.current.getBounds(), {
          paddingTopLeft: [48, 56],
          paddingBottomRight: [64, 64],
        });
      }
    };

    const resizeObserver = new ResizeObserver(() => {
      map.invalidateSize();
      fitAppropriateView();
    });
    resizeObserver.observe(mapContainerRef.current);

    return () => {
      resizeObserver.disconnect();
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !route) return;

    if (routeLayerRef.current) map.removeLayer(routeLayerRef.current);
    if (bufferLayerRef.current) map.removeLayer(bufferLayerRef.current);

    const latLngs: [number, number][] = route.geometry.coordinates.map((coord) => [
      coord[1],
      coord[0],
    ]);

    const polyline = L.polyline(latLngs, {
      color: '#38bdf8',
      weight: 4.5,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(map);
    routeLayerRef.current = polyline;

    try {
      const lineString = turf.lineString(route.geometry.coordinates);
      const buffered = turf.buffer(lineString, bufferMeters / 1000, { units: 'kilometers' });
      if (buffered) {
        const bufferGeoJson = L.geoJSON(buffered as any, {
          style: {
            color: '#10b981',
            weight: 1.2,
            opacity: 0.55,
            fillColor: '#10b981',
            fillOpacity: 0.07,
            dashArray: '5, 5',
          },
        }).addTo(map);
        bufferLayerRef.current = bufferGeoJson;
      }
    } catch (err) {
      console.error('Failed to compute Turf buffer hull:', err);
    }

    map.invalidateSize();
    const w = mapContainerRef.current?.clientWidth || 1024;
    if (w < 640) {
      map.setView([43.95, 22.8], 6, { animate: false });
    } else {
      map.fitBounds(polyline.getBounds(), {
        paddingTopLeft: [48, 56],
        paddingBottomRight: [64, 64],
      });
    }
  }, [route, bufferMeters]);

  // Jointly render & deconflict Border Gates + Corridor Places + Road Alerts so zero pins overlap!
  useEffect(() => {
    const markersGroup = markersLayerRef.current;
    const borderGroup = borderMarkersLayerRef.current;
    const alertsGroup = alertsLayerRef.current;
    const map = mapInstanceRef.current;
    if (!markersGroup || !borderGroup || !alertsGroup) return;

    markersGroup.clearLayers();
    borderGroup.clearLayers();
    alertsGroup.clearLayers();

    const isNarrow = (mapContainerRef.current?.clientWidth || 1024) < 640;
    const combinedRaw = [
      ...borderGates.map((g) => ({ lat: g.coordinates.lat, lon: g.coordinates.lon })),
      ...places.map((p) => ({ lat: p.geometry.coordinates[1], lon: p.geometry.coordinates[0] })),
      ...roadAlerts.map((a) => ({ lat: a.coordinates.lat, lon: a.coordinates.lon })),
    ];
    const deconflicted = deconflictCombinedPoints(combinedRaw, isNarrow ? 0.96 : 0.78);

    // 1. Render Border Gate Pins
    borderGates.forEach((gate, idx) => {
      const { lat, lon } = deconflicted[idx];
      const isSelected = selectedGateId === gate.id;
      const waitMin =
        borderDirection === 'OUTBOUND_TURKEY'
          ? gate.wait_time_minutes_outbound
          : gate.wait_time_minutes_inbound;

      let borderColor = '#10b981';
      if (gate.status_alert === 'CLOSED' || waitMin >= 90) {
        borderColor = '#ef4444';
      } else if (waitMin >= 45) {
        borderColor = '#f59e0b';
      }

      const borderIcon = L.divIcon({
        className: 'custom-border-marker',
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:44px;height:44px;background:#0f172a;border:2.5px solid ${borderColor};border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,0.75);cursor:pointer;${
          isSelected ? 'transform:scale(1.2);' : ''
        }">
            <div style="font-size:12px;font-weight:900;color:#fff;font-family:monospace;">${Number(
              waitMin
            )}'</div>
            <div style="position:absolute;bottom:-6px;font-size:9px;font-weight:800;background:${borderColor};color:#fff;padding:0 4px;border-radius:4px;">KAPI</div>
          </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      });

      const marker = L.marker([lat, lon], { icon: borderIcon });
      marker.on('click', () => {
        onSelectBorderGate(gate);
        if (map) {
          map.flyTo([gate.coordinates.lat, gate.coordinates.lon], Math.max(map.getZoom(), 8), {
            duration: 0.6,
          });
        }
      });

      const dirLabel =
        borderDirection === 'OUTBOUND_TURKEY' ? 'TR Giriş' : 'Avrupa Dönüş';
      marker.bindTooltip(
        createSafeTooltipNode(gate.name, `${dirLabel}: ${waitMin} dk • ${gate.open_lanes} Peron`),
        {
          direction: 'top',
          offset: [0, -22],
          className: 'silayolu-safe-tooltip',
        }
      );

      borderGroup.addLayer(marker);
    });

    // 2. Render Place Pins
    places.forEach((place, idx) => {
      const { lat, lon } = deconflicted[borderGates.length + idx];
      const { category, name, city, country_code, partner_discount_rate, facilities } = place.properties;

      let color = '#10b981';
      let iconSymbol = '🍴';

      if (category === 'EV_CHARGING') {
        color = '#65a30d';
        iconSymbol = '⚡';
      } else if (category === 'REST_AREA' || category === 'MOSQUE' || category === 'HOTEL_MOTEL') {
        color = '#06b6d4';
        iconSymbol = category === 'HOTEL_MOTEL' ? '🛏️' : '🕌';
      } else if (category === 'FUEL_STATION') {
        color = '#a855f7';
        iconSymbol = '⛽';
      } else if (
        category === 'ROADSIDE_ASSISTANCE' ||
        category === 'TIRE_REPAIR' ||
        category === 'VEHICLE_MECHANIC'
      ) {
        color = '#f59e0b';
        iconSymbol = '🔧';
      }

      const safeRate = Number(partner_discount_rate) || 0;
      const evKw = Number(facilities?.ev_max_kw) || 0;
      const topBadgeHtml =
        category === 'EV_CHARGING' && evKw > 0
          ? `<div style="position:absolute;top:-6px;right:-10px;background:#bef264;color:#0f172a;font-size:9px;font-weight:900;padding:1px 4px;border-radius:9999px;border:1.5px solid #0f172a;box-shadow:0 2px 6px rgba(0,0,0,0.6);">${evKw}kW</div>`
          : safeRate > 0
          ? `<div style="position:absolute;top:-5px;right:-7px;background:#2563eb;color:#fff;font-size:10px;font-weight:800;padding:1px 5px;border-radius:9999px;border:1.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.6);">%${safeRate}</div>`
          : '';

      const customIcon = L.divIcon({
        className: 'custom-poi-marker',
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:44px;height:44px;background:${color};border:2.5px solid #ffffff;border-radius:50%;box-shadow:0 4px 14px rgba(0,0,0,0.65);cursor:pointer;">
            <span style="font-size:16px;">${iconSymbol}</span>
            ${topBadgeHtml}
          </div>
        `,
        iconSize: [44, 44],
        iconAnchor: [22, 22],
      });

      const marker = L.marker([lat, lon], { icon: customIcon });
      marker.on('click', () => onSelectPlace(place));

      const catLabel = CATEGORY_LABELS[lang]?.[category] || category;
      const kwSuffix = category === 'EV_CHARGING' && evKw > 0 ? ` • ${evKw} kW DC` : '';
      marker.bindTooltip(
        createSafeTooltipNode(name, `${catLabel}${kwSuffix} • ${city || ''}, ${country_code}`),
        {
          direction: 'top',
          offset: [0, -22],
          className: 'silayolu-safe-tooltip',
        }
      );

      markersGroup.addLayer(marker);
    });

    // 3. Render Deconflicted Live Crowdsourced Road Alerts (Police, Roadwork, Closures, Accidents)
    const alertOffset = borderGates.length + places.length;
    roadAlerts.forEach((alert, idx) => {
      const { lat, lon } = deconflicted[alertOffset + idx];
      const styleMap: Record<string, { bg: string; border: string; emoji: string; tag: string }> = {
        POLICE: { bg: '#1d4ed8', border: '#93c5fd', emoji: '🚓', tag: 'POLİS' },
        ROADWORK: { bg: '#d97706', border: '#fde68a', emoji: '🚧', tag: 'ÇALIŞMA' },
        ROAD_CLOSURE: { bg: '#dc2626', border: '#fecaca', emoji: '⛔', tag: 'KAPALI' },
        ACCIDENT: { bg: '#be123c', border: '#fda4af', emoji: '⚠️', tag: 'KAZA' },
      };
      const st = styleMap[alert.alertType] || styleMap.POLICE;

      const alertIcon = L.divIcon({
        className: 'custom-alert-marker',
        html: `
          <div style="position:relative;display:flex;align-items:center;justify-content:center;width:40px;height:40px;background:${st.bg};border:2.5px solid ${st.border};border-radius:12px;box-shadow:0 4px 14px rgba(0,0,0,0.8);cursor:pointer;">
            <span style="font-size:16px;">${st.emoji}</span>
            <div style="position:absolute;bottom:-7px;font-size:8px;font-weight:900;background:#0f172a;color:#fff;padding:0 4px;border-radius:4px;border:1px solid ${st.border};white-space:nowrap;">${st.tag}</div>
          </div>
        `,
        iconSize: [40, 40],
        iconAnchor: [20, 20],
      });

      const marker = L.marker([lat, lon], {
        icon: alertIcon,
        zIndexOffset: 500,
      });
      marker.on('click', () => onSelectRoadAlert(alert));
      marker.bindTooltip(
        createSafeTooltipNode(
          `${st.emoji} ${alert.title}`,
          `${alert.highwayName || alert.countryCode} • ${alert.confirmations} sürücü doğruladı`
        ),
        {
          direction: 'top',
          offset: [0, -20],
          className: 'silayolu-safe-tooltip',
        }
      );
      alertsGroup.addLayer(marker);
    });
  }, [
    places,
    borderGates,
    roadAlerts,
    borderDirection,
    selectedGateId,
    lang,
    onSelectPlace,
    onSelectBorderGate,
    onSelectRoadAlert,
  ]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !focusAlert) return;
    map.flyTo([focusAlert.coordinates.lat, focusAlert.coordinates.lon], 9, { duration: 0.7 });
  }, [focusAlert]);

  useEffect(() => {
    const group = userMarkerRef.current;
    const map = mapInstanceRef.current;
    if (!group) return;
    group.clearLayers();
    if (!userCoords) return;

    const gpsIcon = L.divIcon({
      className: 'user-gps-marker',
      html: `<div style="width:20px;height:20px;border-radius:50%;background:#3b82f6;border:3px solid #fff;box-shadow:0 0 0 8px rgba(59,130,246,0.3);"></div>`,
      iconSize: [20, 20],
      iconAnchor: [10, 10],
    });
    const m = L.marker([userCoords.lat, userCoords.lon], { icon: gpsIcon });
    m.bindTooltip(
      createSafeTooltipNode(
        'Konumunuz (GPS)',
        `${userCoords.lat.toFixed(3)}, ${userCoords.lon.toFixed(3)}`
      ),
      { direction: 'top', className: 'silayolu-safe-tooltip' }
    );
    group.addLayer(m);
    if (map) {
      map.flyTo([userCoords.lat, userCoords.lon], 8, { duration: 0.7 });
    }
  }, [userCoords]);

  return (
    <div className="relative w-full h-full">
      <div ref={mapContainerRef} className="w-full h-full z-10" />

      {/* Bottom-Left Collapsible Legend Pill (Never covers Munich!) */}
      <div className="absolute bottom-3 left-3 z-20">
        {legendOpen ? (
          <div className="bg-slate-900/95 border border-slate-700/80 p-3 rounded-2xl shadow-2xl backdrop-blur-md text-xs space-y-2 min-w-[195px]">
            <button
              type="button"
              onClick={() => setLegendOpen(false)}
              className="w-full min-h-[44px] flex items-center justify-between font-bold text-slate-200"
            >
              <span>Harita Rehberi</span>
              <ChevronDown className="w-4 h-4 text-slate-400" />
            </button>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-emerald-500 shrink-0" />
              <span className="text-slate-300">Helal Restoran</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-cyan-500 shrink-0" />
              <span className="text-slate-300">Mescit, Dinlenme & Otel</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-lime-500 shrink-0" />
              <span className="text-slate-300">⚡ Elektrikli Şarj (EV)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-purple-500 shrink-0" />
              <span className="text-slate-300">Akaryakıt İstasyonu</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-amber-500 shrink-0" />
              <span className="text-slate-300">7/24 Yol Yardımı & Tamir</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded bg-orange-600 border border-orange-300 shrink-0" />
              <span className="text-slate-300">🚓 Polis / Çalışma / Kapalı Yol</span>
            </div>
            <div className="flex items-center gap-2 pt-1.5 border-t border-slate-800">
              <span className="w-4 h-1 bg-emerald-400 rounded" />
              <span className="text-emerald-400 font-mono font-semibold">
                {bufferMeters / 1000} km Otoyol Koridoru
              </span>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setLegendOpen(true)}
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-xs font-semibold text-slate-200 shadow-xl backdrop-blur-md flex items-center gap-2 transition"
          >
            <Info className="w-4 h-4 text-sky-400" />
            <span>Harita Rehberi ({bufferMeters / 1000} km)</span>
            <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
          </button>
        )}
      </div>
    </div>
  );
};
