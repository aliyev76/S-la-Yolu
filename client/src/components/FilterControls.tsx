import React from 'react';
import {
  SlidersHorizontal,
  UtensilsCrossed,
  Building2,
  Fuel,
  Wrench,
  Check,
  Layers,
  Search,
  LocateFixed,
  Landmark,
  X,
} from 'lucide-react';
import { LangCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';

interface FilterControlsProps {
  lang: LangCode;
  juryMode: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCountry: string;
  onCountryChange: (code: string) => void;
  selectedBuffer: number;
  onBufferChange: (bufferMeters: number) => void;
  selectedCategory: string;
  onCategoryChange: (category: string) => void;
  culturalFilters: Record<string, boolean>;
  onToggleCulturalFilter: (key: string) => void;
  nearbyActive: boolean;
  onToggleNearby: () => void;
  totalResults: number;
}

const BUFFER_OPTIONS = [
  { label: '2 km', value: 2000 },
  { label: '5 km', value: 5000 },
  { label: '10 km', value: 10000 },
  { label: '20 km', value: 20000 },
];

const CORRIDOR_COUNTRIES = [
  { code: '', label: 'Tümü', flag: '🌍' },
  { code: 'DE', label: 'DE', flag: '🇩🇪' },
  { code: 'AT', label: 'AT', flag: '🇦🇹' },
  { code: 'HU', label: 'HU', flag: '🇭🇺' },
  { code: 'RS', label: 'RS', flag: '🇷🇸' },
  { code: 'BG', label: 'BG', flag: '🇧🇬' },
  { code: 'TR', label: 'TR', flag: '🇹🇷' },
];

export const FilterControls: React.FC<FilterControlsProps> = ({
  lang,
  juryMode,
  searchQuery,
  onSearchChange,
  selectedCountry,
  onCountryChange,
  selectedBuffer,
  onBufferChange,
  selectedCategory,
  onCategoryChange,
  culturalFilters,
  onToggleCulturalFilter,
  nearbyActive,
  onToggleNearby,
  totalResults,
}) => {
  const t = TRANSLATIONS[lang];

  const categories = [
    { label: t.catAll, value: '', icon: Layers },
    { label: t.catHalal, value: 'HALAL_RESTAURANT', icon: UtensilsCrossed },
    { label: t.catRest, value: 'REST_AREA', icon: Building2 },
    { label: t.catMosque, value: 'MOSQUE', icon: Landmark },
    { label: t.catFuel, value: 'FUEL_STATION', icon: Fuel },
    { label: t.catAssist, value: 'ROADSIDE_ASSISTANCE', icon: Wrench },
  ];

  const culturalCriteria = [
    { key: 'is_halal_certified', label: t.facHalal },
    { key: 'has_prayer_room', label: t.facPrayer },
    { key: 'speaks_turkish', label: t.facTurkish },
    { key: 'has_family_hall', label: t.facFamily },
    { key: 'has_secure_parking', label: t.facParking },
  ];

  return (
    <div className="space-y-2.5">
      {/* Search + Near Me GPS Row (FR-02c) */}
      <div className="flex items-center gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full min-h-[44px] bg-slate-950 border border-slate-700/80 focus:border-blue-500 rounded-xl pl-9 pr-8 py-2 text-xs text-white placeholder-slate-400 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="absolute right-1.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-slate-400 hover:text-white"
              aria-label="Aramayı temizle"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleNearby}
          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold border flex items-center gap-1.5 shrink-0 transition ${
            nearbyActive
              ? 'bg-emerald-600 text-white border-emerald-500 shadow-md'
              : 'bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700'
          }`}
        >
          <LocateFixed className="w-4 h-4 shrink-0" />
          <span>{nearbyActive ? t.nearbyActive : t.nearbyMe}</span>
        </button>
      </div>

      {/* Country Corridor Flags (DE -> AT -> HU -> RS -> BG -> TR) — All visible without horizontal clipping */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CORRIDOR_COUNTRIES.map((c) => {
          const active = selectedCountry === c.code;
          return (
            <button
              key={c.code || 'ALL'}
              type="button"
              onClick={() => onCountryChange(c.code)}
              className={`min-h-[40px] px-2.5 py-1 rounded-xl text-xs font-bold whitespace-nowrap border transition flex items-center gap-1 ${
                active
                  ? 'bg-blue-600 text-white border-blue-500 shadow-sm'
                  : 'bg-slate-800/80 text-slate-300 border-slate-700/70 hover:bg-slate-800'
              }`}
            >
              <span>{c.flag}</span>
              <span>{c.code === '' ? t.allCountries : c.label}</span>
            </button>
          );
        })}
      </div>

      {/* Buffer Distance Selector */}
      <div>
        <div className="flex items-center justify-between mb-1">
          <label className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-blue-400" />
            <span>
              {t.corridorDistance} {juryMode && '(FR-02b)'}
            </span>
          </label>
          <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
            {totalResults} {t.stopsCount}
          </span>
        </div>

        <div className="grid grid-cols-4 gap-1.5">
          {BUFFER_OPTIONS.map((opt) => {
            const isActive = !nearbyActive && selectedBuffer === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onBufferChange(opt.value)}
                className={`min-h-[44px] flex items-center justify-center rounded-xl text-xs font-extrabold transition ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-600/25 ring-1 ring-blue-400'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800 border border-slate-700/60'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Category Chips — 2-col readable grid so zero category labels truncate with ellipsis */}
      <div className="grid grid-cols-2 gap-1.5">
        {categories.map((cat) => {
          const Icon = cat.icon;
          const isActive = selectedCategory === cat.value;
          return (
            <button
              key={cat.value || 'ALL'}
              type="button"
              onClick={() => onCategoryChange(cat.value)}
              className={`min-h-[44px] flex items-center justify-start gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
                  : 'bg-slate-800/80 text-slate-200 hover:bg-slate-800 border border-slate-700/60'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="whitespace-nowrap">{cat.label}</span>
            </button>
          );
        })}
      </div>

      {/* Cultural Amenities — Wrapped cleanly so no item gets clipped off right edge */}
      <div className="flex flex-wrap items-center gap-1.5">
        {culturalCriteria.map((crit) => {
          const isChecked = !!culturalFilters[crit.key];
          return (
            <button
              key={crit.key}
              type="button"
              onClick={() => onToggleCulturalFilter(crit.key)}
              className={`min-h-[44px] flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                isChecked
                  ? 'bg-blue-500/25 text-blue-200 border border-blue-500/70'
                  : 'bg-slate-800/70 text-slate-300 border border-slate-700 hover:border-slate-600'
              }`}
            >
              <span
                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 ${
                  isChecked ? 'bg-blue-500 text-white' : 'border border-slate-500'
                }`}
              >
                {isChecked && <Check className="w-2.5 h-2.5 stroke-[3]" />}
              </span>
              <span>{crit.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
