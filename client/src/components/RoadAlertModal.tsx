import React, { useState } from 'react';
import {
  X,
  AlertTriangle,
  ThumbsUp,
  PlusCircle,
  MapPin,
  Clock,
  CheckCircle,
  Navigation,
  Siren,
} from 'lucide-react';
import { RoadAlert, RoadAlertType, UserAccount } from '../types';
import { SilaYoluApiService } from '../services/api';
import { formatCountry } from '../utils/labels';

interface RoadAlertModalProps {
  isOpen: boolean;
  alerts: RoadAlert[];
  currentUser: UserAccount | null;
  onClose: () => void;
  onAlertsUpdated: () => Promise<void>;
  onFocusAlertOnMap: (alert: RoadAlert) => void;
}

const ALERT_META: Record<
  RoadAlertType,
  { label: string; emoji: string; badgeClass: string; borderClass: string }
> = {
  POLICE: {
    label: 'Polis / Radar',
    emoji: '🚓',
    badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    borderClass: 'border-blue-500/40',
  },
  ROADWORK: {
    label: 'Yol Çalışması',
    emoji: '🚧',
    badgeClass: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    borderClass: 'border-amber-500/40',
  },
  ROAD_CLOSURE: {
    label: 'Kapalı Yol / Sapma',
    emoji: '⛔',
    badgeClass: 'bg-red-500/20 text-red-300 border-red-500/40',
    borderClass: 'border-red-500/40',
  },
  ACCIDENT: {
    label: 'Kaza / Yoğunluk',
    emoji: '⚠️',
    badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    borderClass: 'border-rose-500/40',
  },
};

const QUICK_LOCATIONS = [
  { label: 'Sırbistan E75 (Niš)', country: 'RS', highway: 'E75 / A1', lat: 43.38, lon: 21.85 },
  { label: 'Macaristan M5 (Szeged)', country: 'HU', highway: 'M5', lat: 46.28, lon: 20.08 },
  { label: 'Bulgaristan A1 (Sofya)', country: 'BG', highway: 'A1 Trakia', lat: 42.63, lon: 23.58 },
  { label: 'Hırvatistan A3 (Zagreb)', country: 'HR', highway: 'A3', lat: 45.77, lon: 16.12 },
  { label: 'Avusturya A4 (Viyana)', country: 'AT', highway: 'A4', lat: 48.03, lon: 16.82 },
  { label: 'Makedonya A1 (Üsküp)', country: 'MK', highway: 'A1 / E75', lat: 41.91, lon: 21.62 },
  { label: 'Türkiye O-3 (Edirne)', country: 'TR', highway: 'O-3 TEM', lat: 41.68, lon: 26.52 },
];

function formatRelativeTime(iso: string): string {
  const diffMin = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 60) return `${diffMin} dk önce`;
  const h = Math.floor(diffMin / 60);
  return `${h} saat önce`;
}

export const RoadAlertModal: React.FC<RoadAlertModalProps> = ({
  isOpen,
  alerts,
  currentUser,
  onClose,
  onAlertsUpdated,
  onFocusAlertOnMap,
}) => {
  const [tab, setTab] = useState<'LIST' | 'REPORT'>('LIST');
  const [alertType, setAlertType] = useState<RoadAlertType>('POLICE');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [countryCode, setCountryCode] = useState('RS');
  const [highwayName, setHighwayName] = useState('E75 / A1');
  const [lat, setLat] = useState('43.3800');
  const [lon, setLon] = useState('21.8500');
  const [submitting, setSubmitting] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [confirmedIds, setConfirmedIds] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!isOpen) return null;

  const applyPreset = (p: (typeof QUICK_LOCATIONS)[number]) => {
    setCountryCode(p.country);
    setHighwayName(p.highway);
    setLat(p.lat.toFixed(4));
    setLon(p.lon.toFixed(4));
  };

  const useGpsLocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(5));
        setLon(pos.coords.longitude.toFixed(5));
      },
      () => {
        // fallback stays as current selection
      },
      { timeout: 4000 }
    );
  };

  const handleConfirm = async (id: string) => {
    if (confirmedIds[id]) return;
    setConfirmingId(id);
    setFeedback(null);
    try {
      await SilaYoluApiService.confirmRoadAlert(id);
      setConfirmedIds((prev) => ({ ...prev, [id]: true }));
      await onAlertsUpdated();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setConfirmingId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await SilaYoluApiService.createRoadAlert({
        alertType,
        title: title.trim(),
        description: description.trim() || undefined,
        countryCode,
        highwayName: highwayName.trim() || undefined,
        latitude: parseFloat(lat),
        longitude: parseFloat(lon),
        reporterName: currentUser?.fullName || undefined,
      });
      setFeedback({ type: 'ok', text: res.message });
      setTitle('');
      setDescription('');
      await onAlertsUpdated();
      setTab('LIST');
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85">
      <div className="relative w-full max-w-2xl bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-950/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-orange-500/20 border border-orange-500/40 text-orange-400 flex items-center justify-center shrink-0">
              <Siren className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                Canlı Yol, Polis & Çalışma Bildirimleri
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Sürücülerin anlık paylaştığı radar, yol çalışması ve kapalı yol uyarıları
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] min-w-[44px] rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center border border-slate-700 shrink-0 transition"
            aria-label="Kapat"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-800/80 grid grid-cols-2 gap-2 shrink-0 bg-slate-900">
          <button
            type="button"
            onClick={() => setTab('LIST')}
            className={`min-h-[44px] rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
              tab === 'LIST'
                ? 'bg-blue-600 text-white shadow-md'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
            <span>Aktif Bildirimler ({alerts.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setFeedback(null);
              setTab('REPORT');
            }}
            className={`min-h-[44px] rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1.5 ${
              tab === 'REPORT'
                ? 'bg-orange-600 text-white shadow-md'
                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <PlusCircle className="w-4 h-4" />
            <span>Yeni Yol Durumu Bildir</span>
          </button>
        </div>

        {/* Content */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-3.5">
          {feedback && (
            <div
              className={`p-3.5 rounded-2xl text-xs font-semibold flex items-start gap-2 border ${
                feedback.type === 'ok'
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40'
                  : 'bg-red-500/20 text-red-200 border-red-500/40'
              }`}
            >
              {feedback.type === 'ok' ? (
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {tab === 'LIST' ? (
            alerts.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-950/60 border border-slate-800 space-y-2">
                <p className="text-sm font-bold text-slate-200">
                  Şu an koridorda aktif bildirim bulunmuyor.
                </p>
                <p className="text-xs text-slate-400">
                  Polis çevirmesi, radar, yol çalışması veya kapalı yol görürseniz hemen bildirin.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {alerts.map((alert) => {
                  const meta = ALERT_META[alert.alertType] || ALERT_META.POLICE;
                  const alreadyConfirmed = !!confirmedIds[alert.id];

                  return (
                    <div
                      key={alert.id}
                      className={`p-3.5 rounded-2xl bg-slate-800/60 border ${meta.borderClass} space-y-2`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-[11px] font-extrabold border ${meta.badgeClass}`}
                          >
                            {meta.emoji} {meta.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-lg text-[11px] font-bold bg-slate-900 text-slate-200 border border-slate-700">
                            {formatCountry(alert.countryCode)}
                            {alert.highwayName ? ` • ${alert.highwayName}` : ''}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatRelativeTime(alert.createdAt)}
                        </span>
                      </div>

                      <div>
                        <h4 className="text-sm font-extrabold text-white">{alert.title}</h4>
                        {alert.description && (
                          <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                            {alert.description}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-700/60">
                        <span className="text-[11px] text-slate-400">
                          Bildiren: <strong className="text-slate-200">{alert.reporterName}</strong>
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onFocusAlertOnMap(alert);
                              onClose();
                            }}
                            className="min-h-[38px] px-3 rounded-xl bg-slate-900 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-sky-300 flex items-center gap-1 transition"
                          >
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Haritada Gör</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleConfirm(alert.id)}
                            disabled={confirmingId === alert.id || alreadyConfirmed}
                            className={`min-h-[38px] px-3 rounded-xl text-xs font-extrabold border flex items-center gap-1.5 transition ${
                              alreadyConfirmed
                                ? 'bg-emerald-600/30 text-emerald-200 border-emerald-500/50'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                            }`}
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            <span>
                              {alreadyConfirmed ? 'Doğrulandı' : 'Hâlâ Orada'} ({alert.confirmations})
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          ) : (
            <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
              <div>
                <label className="font-bold text-slate-300 block mb-1.5">
                  Bildirim Türü Seçin
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(ALERT_META) as RoadAlertType[]).map((type) => {
                    const m = ALERT_META[type];
                    const active = alertType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setAlertType(type)}
                        className={`min-h-[48px] px-3 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 transition ${
                          active
                            ? 'bg-orange-600 text-white border-orange-400 shadow-md'
                            : 'bg-slate-800/80 text-slate-200 border-slate-700 hover:bg-slate-800'
                        }`}
                      >
                        <span className="text-base">{m.emoji}</span>
                        <span>{m.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="font-bold text-slate-300">Hızlı Otoyol Konumu</label>
                  <button
                    type="button"
                    onClick={useGpsLocation}
                    className="text-sky-400 hover:text-sky-300 font-bold flex items-center gap-1"
                  >
                    <Navigation className="w-3.5 h-3.5" />
                    <span>GPS Konumumu Al</span>
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_LOCATIONS.map((p) => (
                    <button
                      key={p.label}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition ${
                        countryCode === p.country && highwayName === p.highway
                          ? 'bg-blue-600 text-white border-blue-400'
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">Kısa Uyarı Başlığı</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={160}
                  placeholder="Örn: E75 Niš çıkışında gezici polis radarı var"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white placeholder-slate-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Ülke</label>
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3 text-white"
                  >
                    <option value="DE">Almanya (DE)</option>
                    <option value="AT">Avusturya (AT)</option>
                    <option value="SI">Slovenya (SI)</option>
                    <option value="HR">Hırvatistan (HR)</option>
                    <option value="HU">Macaristan (HU)</option>
                    <option value="RS">Sırbistan (RS)</option>
                    <option value="MK">K. Makedonya (MK)</option>
                    <option value="GR">Yunanistan (GR)</option>
                    <option value="BG">Bulgaristan (BG)</option>
                    <option value="TR">Türkiye (TR)</option>
                  </select>
                </div>
                <div>
                  <label className="font-bold text-slate-300 block mb-1">Otoyol / Kavşak</label>
                  <input
                    type="text"
                    placeholder="Örn: E75, M5, A1"
                    value={highwayName}
                    onChange={(e) => setHighwayName(e.target.value)}
                    className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white"
                  />
                </div>
              </div>

              <div>
                <label className="font-bold text-slate-300 block mb-1">
                  Detay Notu (İsteğe Bağlı)
                </label>
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Örn: Sağ şerit asfalt çalışması nedeniyle kapalı, 15 dk yavaşlama var."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-xl p-3 text-white placeholder-slate-400"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="min-h-[48px] w-full rounded-2xl bg-orange-600 hover:bg-orange-500 text-white text-sm font-extrabold shadow-lg shadow-orange-600/30 transition"
              >
                {submitting ? 'Haritaya İşleniyor...' : 'Canlı Bildirimi Haritada Yayınla'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
