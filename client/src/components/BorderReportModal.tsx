import React, { useState } from 'react';
import { X, Send, MapPin, CheckCircle, AlertTriangle, Navigation } from 'lucide-react';
import { BorderGate } from '../types';
import { SilaYoluApiService } from '../services/api';
import { formatCountry } from '../utils/labels';

interface BorderReportModalProps {
  gate: BorderGate | null;
  defaultDirection: 'OUTBOUND_TURKEY' | 'INBOUND_EUROPE';
  onClose: () => void;
  onReportSuccess: () => void;
}

export const BorderReportModal: React.FC<BorderReportModalProps> = ({
  gate,
  defaultDirection,
  onClose,
  onReportSuccess,
}) => {
  const [waitMinutes, setWaitMinutes] = useState<number>(45);
  const [direction, setDirection] = useState<'OUTBOUND_TURKEY' | 'INBOUND_EUROPE'>(defaultDirection);
  const [locationMode, setLocationMode] = useState<'NEAR_GATE' | 'DEVICE_GPS' | 'FAR_AWAY'>('NEAR_GATE');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(
    null
  );

  if (!gate) return null;

  const resolveCoords = (): Promise<{ lat: number; lon: number }> => {
    if (locationMode === 'DEVICE_GPS' && navigator.geolocation) {
      return new Promise((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
          () => reject(new Error('Cihaz konum izni alınamadı. Lütfen konum iznini kontrol edin.')),
          { timeout: 5000 }
        );
      });
    }
    if (locationMode === 'FAR_AWAY') {
      return Promise.resolve({
        lat: gate.coordinates.lat + 0.112,
        lon: gate.coordinates.lon + 0.015,
      });
    }
    return Promise.resolve({
      lat: gate.coordinates.lat + 0.004,
      lon: gate.coordinates.lon + 0.003,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const coords = await resolveCoords();
      const res = await SilaYoluApiService.submitBorderTelemetry({
        gateId: gate.id,
        userLat: coords.lat,
        userLon: coords.lon,
        direction,
        reportedWaitMinutes: Number(waitMinutes),
      });

      setFeedback({
        type: 'success',
        message: res.isQuarantined
          ? 'Bildiriminiz alındı; mevcut ortalamadan çok yüksek sapma gösterdiği için doğrulama havuzuna aktarıldı.'
          : `Teşekkürler! Kuyruk bildiriminiz doğrulandı (Kapıya mesafeniz: ${res.distanceMeters} m) ve canlı süre güncellendi.`,
      });

      onReportSuccess();
    } catch (err: any) {
      setFeedback({
        type: 'error',
        message: err.message || 'Bildirim gönderilemedi.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85">
      <div className="relative w-full max-w-md bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition"
          aria-label="Kapat"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-4 pr-10">
          <h3 className="text-lg font-extrabold text-white">Sınır Bekleme Süresi Bildir</h3>
          <span className="text-xs text-slate-400">
            {gate.name} ({formatCountry(gate.from_country)} – {formatCountry(gate.to_country)})
          </span>
        </div>

        <p className="text-xs text-slate-300 mb-4 bg-slate-800/70 p-3.5 rounded-2xl border border-slate-700/70 flex items-start gap-2.5 leading-relaxed">
          <MapPin className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <span>
            Yanıltıcı bildirimleri önlemek amacıyla yalnızca sınır kapısına{' '}
            <strong>en fazla 5 km mesafede</strong> bulunan yolcuların süre bildirimleri kabul edilmektedir.
          </span>
        </p>

        {feedback && (
          <div
            className={`p-3.5 rounded-2xl mb-4 text-xs font-semibold flex items-start gap-2.5 leading-relaxed ${
              feedback.type === 'success'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                : 'bg-red-500/20 text-red-200 border border-red-500/40'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            )}
            <span>{feedback.message}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1.5">
              Seyahat Yönünüz
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDirection('OUTBOUND_TURKEY')}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border transition ${
                  direction === 'OUTBOUND_TURKEY'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                Avrupa ➔ Türkiye
              </button>
              <button
                type="button"
                onClick={() => setDirection('INBOUND_EUROPE')}
                className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border transition ${
                  direction === 'INBOUND_EUROPE'
                    ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                Türkiye ➔ Avrupa
              </button>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-300 block mb-1.5">
              Konum Doğrulama Seçeneği
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setLocationMode('DEVICE_GPS')}
                className={`min-h-[44px] px-2 rounded-xl text-[11px] font-bold border flex items-center justify-center gap-1 transition ${
                  locationMode === 'DEVICE_GPS'
                    ? 'bg-blue-600/30 text-blue-200 border-blue-500'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                <Navigation className="w-3.5 h-3.5" />
                GPS Konumum
              </button>
              <button
                type="button"
                onClick={() => setLocationMode('NEAR_GATE')}
                className={`min-h-[44px] px-2 rounded-xl text-[11px] font-bold border transition ${
                  locationMode === 'NEAR_GATE'
                    ? 'bg-emerald-600/30 text-emerald-200 border-emerald-500'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                Kapı Önü (550 m)
              </button>
              <button
                type="button"
                onClick={() => setLocationMode('FAR_AWAY')}
                className={`min-h-[44px] px-2 rounded-xl text-[11px] font-bold border transition ${
                  locationMode === 'FAR_AWAY'
                    ? 'bg-red-600/30 text-red-200 border-red-500'
                    : 'bg-slate-800 text-slate-300 border-slate-700'
                }`}
              >
                Uzaktan (12,5 km)
              </button>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-300">Gözlemlediğiniz Bekleme Süresi</label>
              <span className="text-base font-mono font-extrabold text-emerald-400">
                {waitMinutes} dakika
              </span>
            </div>
            <input
              type="range"
              min="5"
              max="360"
              step="5"
              value={waitMinutes}
              onChange={(e) => setWaitMinutes(Number(e.target.value))}
              className="w-full accent-blue-500 bg-slate-800 rounded-lg h-3 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] text-slate-400 mt-1">
              <span>5 dk (Akıcı)</span>
              <span>90 dk (Yoğun)</span>
              <span>360 dk (Çok Yoğun)</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="min-h-[48px] w-full px-4 rounded-2xl text-sm font-extrabold bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            <span>{isSubmitting ? 'Konum Doğrulanıyor...' : 'Bekleme Süresini Gönder'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
