import React, { useState } from 'react';
import {
  X,
  Building,
  Plus,
  CheckCircle,
  Navigation,
  AlertTriangle,
} from 'lucide-react';
import { SilaYoluApiService } from '../services/api';
import { UserAccount } from '../types';

interface FieldAgentModalProps {
  isOpen: boolean;
  currentUser: UserAccount | null;
  onClose: () => void;
  onSuccess: () => void;
  onSwitchToFieldAgent: () => Promise<void>;
}

export const FieldAgentModal: React.FC<FieldAgentModalProps> = ({
  isOpen,
  currentUser,
  onClose,
  onSuccess,
  onSwitchToFieldAgent,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('HALAL_RESTAURANT');
  const [countryCode, setCountryCode] = useState('RS');
  const [city, setCity] = useState('Niš');
  const [address, setAddress] = useState('E75 Otoyolu Kuzey Çıkışı');
  const [phone, setPhone] = useState('+381640001122');
  const [discountRate, setDiscountRate] = useState(15);
  const [lat, setLat] = useState('43.3209');
  const [lon, setLon] = useState('21.8958');

  const [isHalal, setIsHalal] = useState(true);
  const [hasPrayer, setHasPrayer] = useState(true);
  const [speaksTurkish, setSpeaksTurkish] = useState(true);

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!isOpen) return null;

  const canOnboard =
    currentUser && (currentUser.role === 'FIELD_AGENT' || currentUser.role === 'ADMIN');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);

    try {
      const res = await SilaYoluApiService.onboardPlace({
        name,
        category,
        countryCode,
        city,
        address,
        latitude: parseFloat(lat),
        longitude: parseFloat(lon),
        phone,
        isPartner: Number(discountRate) > 0,
        partnerDiscountRate: Number(discountRate),
        partnerDiscountTerms: `Sıla Yolu yolcularına %${discountRate} anlaşmalı indirim`,
        facilities: {
          is_halal_certified: isHalal,
          has_prayer_room: hasPrayer,
          speaks_turkish: speaksTurkish,
          has_ablution_male: true,
          has_ablution_female: true,
          has_secure_parking: true,
        },
      });

      setFeedback({
        type: 'ok',
        text:
          res.status === 'ACTIVE'
            ? 'Tesis yönetici yetkisiyle doğrudan güzergâh haritasında yayına alındı!'
            : 'Tesis kaydı oluşturuldu ve yönetici onay listesine iletildi.',
      });
      setName('');
      onSuccess();
    } catch (err: any) {
      setFeedback({ type: 'err', text: err.message });
    } finally {
      setIsSubmitting(false);
    }
  };

  const useCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setLat(pos.coords.latitude.toFixed(6));
          setLon(pos.coords.longitude.toFixed(6));
        },
        () => {
          setLat('43.3209');
          setLon('21.8958');
        }
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85">
      <div className="relative w-full max-w-lg bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition"
          aria-label="Kapat"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2.5 mb-4 pr-10">
          <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center border border-blue-500/30">
            <Building className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-white">Saha Temsilcisi Tesis Kaydı</h3>
            <span className="text-xs text-slate-400">
              Güzergâh üzerindeki doğrulanmış mola noktalarını sisteme ekleyin
            </span>
          </div>
        </div>

        {feedback && (
          <div
            className={`p-3.5 rounded-2xl mb-4 text-xs font-semibold flex items-start gap-2 leading-relaxed ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/40'
                : 'bg-red-500/20 text-red-200 border border-red-500/40'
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

        {!canOnboard ? (
          <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700 text-center space-y-3">
            <p className="text-xs text-slate-200 leading-relaxed">
              Yeni anlaşmalı tesis kaydı yalnızca yetkili <strong>Saha Temsilcisi</strong> veya{' '}
              <strong>Sistem Yöneticisi</strong> hesabı ile yapılabilir.
            </p>
            <button
              onClick={onSwitchToFieldAgent}
              className="min-h-[46px] px-5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-extrabold transition"
            >
              Saha Temsilcisi Oturumuna Geç
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
            <div>
              <label className="font-bold text-slate-300 block mb-1">Tesis / İşletme Adı</label>
              <input
                type="text"
                required
                placeholder="Örn: Rumeli Mola Tesisleri & Mescit"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white placeholder-slate-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="font-bold text-slate-300 block mb-1">Hizmet Türü</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3 text-white"
                >
                  <option value="HALAL_RESTAURANT">Helal Restoran</option>
                  <option value="EV_CHARGING">⚡ Elektrikli Araç Şarj (EV)</option>
                  <option value="REST_AREA">Dinlenme Tesisi &amp; Mescit</option>
                  <option value="FUEL_STATION">Akaryakıt İstasyonu</option>
                  <option value="ROADSIDE_ASSISTANCE">7/24 Yol Yardımı &amp; Çekici</option>
                </select>
              </div>
              <div>
                <label className="font-bold text-slate-300 block mb-1">Ülke</label>
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3 text-white"
                >
                  <option value="DE">Almanya</option>
                  <option value="AT">Avusturya</option>
                  <option value="SI">Slovenya</option>
                  <option value="HR">Hırvatistan</option>
                  <option value="HU">Macaristan</option>
                  <option value="RS">Sırbistan</option>
                  <option value="MK">K. Makedonya</option>
                  <option value="GR">Yunanistan</option>
                  <option value="BG">Bulgaristan</option>
                  <option value="TR">Türkiye</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="font-bold text-slate-300 block mb-1">Şehir</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white"
                />
              </div>
              <div>
                <label className="font-bold text-slate-300 block mb-1">Anlaşmalı İndirim (%)</label>
                <input
                  type="number"
                  min="0"
                  max="50"
                  value={discountRate}
                  onChange={(e) => setDiscountRate(Number(e.target.value))}
                  className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="font-bold text-slate-300">Konum Koordinatları (Enlem / Boylam)</label>
                <button
                  type="button"
                  onClick={useCurrentLocation}
                  className="min-h-[44px] px-3 rounded-xl bg-slate-800 border border-slate-700 text-xs text-blue-300 hover:text-white flex items-center gap-1.5 font-semibold"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  Mevcut Konumu Al
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={lat}
                  onChange={(e) => setLat(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white font-mono"
                />
                <input
                  type="text"
                  value={lon}
                  onChange={(e) => setLon(e.target.value)}
                  className="w-full min-h-[44px] bg-slate-800 border border-slate-700 rounded-xl px-3.5 text-white font-mono"
                />
              </div>
            </div>

            <div>
              <label className="font-bold text-slate-300 block mb-1.5">Tesis İmkânları</label>
              <div className="grid grid-cols-3 gap-2">
                <label className="min-h-[44px] flex items-center gap-2 cursor-pointer bg-slate-800/70 px-3 rounded-xl border border-slate-700">
                  <input
                    type="checkbox"
                    checked={isHalal}
                    onChange={(e) => setIsHalal(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span className="text-slate-200">Helal Mutfak</span>
                </label>
                <label className="min-h-[44px] flex items-center gap-2 cursor-pointer bg-slate-800/70 px-3 rounded-xl border border-slate-700">
                  <input
                    type="checkbox"
                    checked={hasPrayer}
                    onChange={(e) => setHasPrayer(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span className="text-slate-200">Mescit</span>
                </label>
                <label className="min-h-[44px] flex items-center gap-2 cursor-pointer bg-slate-800/70 px-3 rounded-xl border border-slate-700">
                  <input
                    type="checkbox"
                    checked={speaksTurkish}
                    onChange={(e) => setSpeaksTurkish(e.target.checked)}
                    className="rounded accent-blue-600"
                  />
                  <span className="text-slate-200">Türkçe</span>
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="min-h-[48px] w-full px-4 rounded-2xl text-sm font-extrabold bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-600/30 transition flex items-center justify-center gap-2 mt-4"
            >
              <Plus className="w-4 h-4" />
              <span>{isSubmitting ? 'Kaydediliyor...' : 'Tesisi Sisteme Kaydet'}</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
