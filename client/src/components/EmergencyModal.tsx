import React, { useState, useEffect } from 'react';
import { X, PhoneCall, Shield, Wrench, Copy, Check, MapPin } from 'lucide-react';
import { SilaYoluApiService } from '../services/api';
import { ConsularContact, PlaceFeature } from '../types';
import { formatCountry } from '../utils/labels';

interface EmergencyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const CORRIDOR_CHECKPOINTS = [
  { label: 'Sırbistan E75 (Belgrad / Niš)', lat: 44.7866, lon: 20.4489 },
  { label: 'Bulgaristan A1 (Sofya / Filibe)', lat: 42.6977, lon: 23.3219 },
  { label: 'Macaristan M5 (Budapeşte / Szeged)', lat: 46.9075, lon: 19.6913 },
];

export const EmergencyModal: React.FC<EmergencyModalProps> = ({ isOpen, onClose }) => {
  const [selectedLoc, setSelectedLoc] = useState(CORRIDOR_CHECKPOINTS[0]);
  const [roadside, setRoadside] = useState<PlaceFeature[]>([]);
  const [consulates, setConsulates] = useState<ConsularContact[]>([]);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    SilaYoluApiService.getEmergencyNearest(selectedLoc.lat, selectedLoc.lon)
      .then((res) => {
        setRoadside(res.roadside_assistance?.features || []);
        setConsulates(res.consulates || []);
      })
      .catch(console.error);
  }, [isOpen, selectedLoc]);

  if (!isOpen) return null;

  const copyCoordinates = () => {
    const text = `${selectedLoc.lat}, ${selectedLoc.lon} (${selectedLoc.label})`;
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85">
      <div className="relative w-full max-w-2xl bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-6 max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center transition"
          aria-label="Kapat"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4 pr-10">
          <div className="w-11 h-11 rounded-2xl bg-red-600 flex items-center justify-center text-white shadow-lg shadow-red-600/30 shrink-0">
            <PhoneCall className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-black text-white">
              Acil Yol Yardımı ve T.C. Konsolosluklar
            </h3>
            <span className="text-xs text-slate-400">
              Bulunduğunuz bölgeye en yakın 7/24 oto çekiciler ve resmi nöbetçi konsolosluk hatları
            </span>
          </div>
        </div>

        {/* Location Selector + Copy */}
        <div className="p-3.5 rounded-2xl bg-slate-800/80 border border-slate-700/80 mb-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs">
              <MapPin className="w-4 h-4 text-emerald-400 shrink-0" />
              <span className="font-bold text-slate-200">Bulunduğunuz Güzergâh Bölgesi:</span>
            </div>
            <button
              onClick={copyCoordinates}
              className="min-h-[44px] flex items-center gap-1.5 px-3.5 rounded-xl text-xs font-bold bg-slate-700 hover:bg-slate-600 text-slate-100 transition"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-400" />
                  <span>Konum Kopyalandı</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-blue-400" />
                  <span>Konumu Kopyala ({selectedLoc.lat}, {selectedLoc.lon})</span>
                </>
              )}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {CORRIDOR_CHECKPOINTS.map((loc) => (
              <button
                key={loc.label}
                onClick={() => setSelectedLoc(loc)}
                className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-bold border text-left transition ${
                  selectedLoc.label === loc.label
                    ? 'bg-blue-600/30 text-blue-100 border-blue-500'
                    : 'bg-slate-900/60 text-slate-300 border-slate-700 hover:text-white'
                }`}
              >
                {loc.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-5">
          {/* Nearest Roadside Assistance */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-amber-400 mb-2.5 flex items-center gap-1.5">
              <Wrench className="w-4 h-4" />
              En Yakın 7/24 Oto Çekici ve Yol Yardımı ({roadside.length})
            </h4>
            <div className="space-y-2.5">
              {roadside.map((item) => (
                <div
                  key={item.properties.id}
                  className="p-3.5 rounded-2xl bg-slate-800/60 border border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-amber-300 bg-amber-950 px-2.5 py-0.5 rounded-lg border border-amber-800">
                        {item.properties.distance_meters !== undefined
                          ? `${(item.properties.distance_meters / 1000).toFixed(1).replace('.', ',')} km uzaklıkta`
                          : formatCountry(item.properties.country_code)}
                      </span>
                      <span className="text-xs text-slate-400">
                        {item.properties.city}, {formatCountry(item.properties.country_code)}
                      </span>
                    </div>
                    <h5 className="text-sm font-bold text-white mt-1">{item.properties.name}</h5>
                    <p className="text-xs text-slate-400">{item.properties.address}</p>
                  </div>

                  {item.properties.phone && (
                    <a
                      href={`tel:${item.properties.phone}`}
                      className="min-h-[44px] px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <PhoneCall className="w-4 h-4" />
                      <span>Hemen Ara</span>
                    </a>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Nearest Official Consulates from PostGIS */}
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-red-400 mb-2.5 flex items-center gap-1.5">
              <Shield className="w-4 h-4" />
              En Yakın T.C. Büyükelçilik ve Başkonsolosluk Nöbetçi Hatları ({consulates.length})
            </h4>
            <div className="space-y-2.5">
              {consulates.map((c) => (
                <div
                  key={c.country_code}
                  className="p-3.5 rounded-2xl bg-slate-800/50 border border-slate-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-red-200 bg-red-950 px-2.5 py-0.5 rounded-lg border border-red-800">
                        {c.country_name} • {c.city}
                      </span>
                      {c.distance_meters !== undefined && (
                        <span className="text-xs text-emerald-400 font-semibold">
                          {(c.distance_meters / 1000).toFixed(0)} km mesafede
                        </span>
                      )}
                    </div>
                    <h5 className="text-sm font-bold text-white mt-1">{c.mission_name}</h5>
                    <p className="text-xs text-slate-400">{c.address}</p>
                  </div>
                  <a
                    href={c.phone_tel_url}
                    className="min-h-[44px] px-4 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>{c.phone_emergency}</span>
                  </a>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
