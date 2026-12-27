import React, { useEffect, useState } from 'react';
import {
  X,
  Fuel,
  RefreshCw,
  ExternalLink,
  TrendingDown,
  AlertTriangle,
  Sparkles,
} from 'lucide-react';
import { FuelPricesPayload } from '../types';
import { SilaYoluApiService } from '../services/api';

interface FuelPricesModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FuelPricesModal: React.FC<FuelPricesModalProps> = ({ isOpen, onClose }) => {
  const [data, setData] = useState<FuelPricesPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadPrices = async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      const res = await SilaYoluApiService.getFuelPrices(forceRefresh);
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Yakıt fiyatları alınamadı.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen && !data) {
      loadPrices(false);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const minDiesel = data
    ? Math.min(
        ...data.countries
          .map((c) => c.dieselEur)
          .filter((v): v is number => v !== null)
      )
    : null;

  const maxDiesel = data
    ? Math.max(
        ...data.countries
          .map((c) => c.dieselEur)
          .filter((v): v is number => v !== null)
      )
    : null;

  const minGas = data
    ? Math.min(
        ...data.countries
          .map((c) => c.gasolineEur)
          .filter((v): v is number => v !== null)
      )
    : null;

  const tankSavingsEur =
    minDiesel !== null && maxDiesel !== null && maxDiesel > minDiesel
      ? ((maxDiesel - minDiesel) * 60).toFixed(1)
      : null;

  const fmtEur = (val: number | null) =>
    val !== null ? `€${val.toFixed(2)}` : '—';

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-950/85">
      <div className="relative w-full max-w-3xl bg-slate-900 border-t sm:border border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 shrink-0 bg-slate-950/60">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-amber-500/20 border border-amber-500/40 text-amber-400 flex items-center justify-center shrink-0">
              <Fuel className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                  Canlı Avrupa Koridoru Yakıt Fiyatları
                </h2>
                {data && (
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                      data.isLive
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                        : 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    }`}
                  >
                    {data.isLive ? '● CANLI (Tolls.eu)' : 'Önbellek Ortalaması'}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {data
                  ? `Güncelleme: ${data.asOfDate} • 10 Sıla Yolu Ülkesi (€ / Litre + Yerel Kur)`
                  : 'Avrupa otoyol koridoru akaryakıt fiyatları yükleniyor...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => loadPrices(true)}
              disabled={loading}
              className="min-h-[42px] px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold text-slate-200 flex items-center gap-1.5 transition"
              title="Canlı veriyi yenile"
            >
              <RefreshCw className={`w-4 h-4 text-sky-400 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Yenile</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] min-w-[44px] rounded-full bg-slate-800 text-slate-300 hover:text-white flex items-center justify-center border border-slate-700 transition"
              aria-label="Kapat"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-3.5 rounded-2xl bg-red-500/20 border border-red-500/40 text-red-200 text-xs font-semibold flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading && !data && (
            <div className="py-12 text-center text-sm text-slate-400">
              Tolls.eu üzerinden güncel Avrupa yakıt fiyatları çekiliyor...
            </div>
          )}

          {data && (
            <>
              {/* Cheapest Country Savings Tip */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="p-3.5 rounded-2xl bg-emerald-950/50 border border-emerald-700/50">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 uppercase">
                    <TrendingDown className="w-3.5 h-3.5" />
                    En Ucuz Motorin (Dizel)
                  </div>
                  <div className="mt-1 text-base font-extrabold text-white">
                    {data.cheapestDieselCountry || '—'}{' '}
                    {minDiesel !== null && (
                      <span className="text-emerald-400 font-mono">{fmtEur(minDiesel)}/L</span>
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-sky-950/50 border border-sky-700/50">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-sky-300 uppercase">
                    <TrendingDown className="w-3.5 h-3.5" />
                    En Ucuz Benzin (95)
                  </div>
                  <div className="mt-1 text-base font-extrabold text-white">
                    {data.cheapestGasolineCountry || '—'}{' '}
                    {minGas !== null && (
                      <span className="text-sky-400 font-mono">{fmtEur(minGas)}/L</span>
                    )}
                  </div>
                </div>

                <div className="p-3.5 rounded-2xl bg-amber-950/40 border border-amber-700/40">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 uppercase">
                    <Sparkles className="w-3.5 h-3.5" />
                    60L Depo Tasarrufu
                  </div>
                  <div className="mt-1 text-base font-extrabold text-white">
                    {tankSavingsEur ? `~€${tankSavingsEur} Kazanç` : 'Akıllı İkmal'}
                  </div>
                  <div className="text-[11px] text-amber-200/80">
                    En pahalı ülkeye kıyasla depo başı
                  </div>
                </div>
              </div>

              {/* Country Table */}
              <div className="rounded-2xl border border-slate-800 overflow-hidden bg-slate-950/50">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-900/90 border-b border-slate-800 text-[11px] font-extrabold uppercase text-slate-400">
                        <th className="py-3 px-3.5">Ülke (Koridor Sırası)</th>
                        <th className="py-3 px-3 text-right">Benzin 95</th>
                        <th className="py-3 px-3 text-right">Motorin (Dizel)</th>
                        <th className="py-3 px-3 text-right">LPG</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80 text-xs">
                      {data.countries.map((c) => {
                        const isCheapestDiesel =
                          minDiesel !== null && c.dieselEur === minDiesel;
                        const isCheapestGas =
                          minGas !== null && c.gasolineEur === minGas;

                        return (
                          <tr
                            key={c.countryCode}
                            className="hover:bg-slate-800/40 transition"
                          >
                            <td className="py-2.5 px-3.5 font-bold text-white whitespace-nowrap">
                              <span className="mr-2 text-base">{c.flag}</span>
                              <span>{c.countryNameTr}</span>
                              <span className="ml-1.5 text-[10px] font-mono text-slate-500">
                                {c.countryCode}
                              </span>
                            </td>

                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                              <span
                                className={`font-extrabold ${
                                  isCheapestGas
                                    ? 'text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-lg border border-emerald-500/30'
                                    : 'text-slate-100'
                                }`}
                              >
                                {fmtEur(c.gasolineEur)}
                              </span>
                              {c.gasolineLocal && (
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  {c.gasolineLocal}
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap">
                              <span
                                className={`font-extrabold ${
                                  isCheapestDiesel
                                    ? 'text-emerald-400 bg-emerald-500/15 px-2 py-0.5 rounded-lg border border-emerald-500/30'
                                    : 'text-slate-100'
                                }`}
                              >
                                {fmtEur(c.dieselEur)}
                              </span>
                              {c.dieselLocal && (
                                <div className="text-[10px] text-slate-400 mt-0.5">
                                  {c.dieselLocal}
                                </div>
                              )}
                            </td>

                            <td className="py-2.5 px-3 text-right font-mono whitespace-nowrap text-slate-300">
                              <span className="font-bold">{fmtEur(c.lpgEur)}</span>
                              {c.lpgLocal && (
                                <div className="text-[10px] text-slate-500 mt-0.5">
                                  {c.lpgLocal}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Footer note */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400 pt-1">
                <span>
                  Veriler Redis önbellekli canlı servis üzerinden çekilir; istasyonlar arası ufak farklar olabilir.
                </span>
                <a
                  href={data.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sky-400 hover:text-sky-300 font-semibold inline-flex items-center gap-1"
                >
                  <span>Kaynak: tolls.eu/fuel-prices</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
