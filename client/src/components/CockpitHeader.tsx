import React from 'react';
import {
  Navigation,
  Wifi,
  WifiOff,
  PhoneCall,
  PlusCircle,
  Compass,
  ShieldCheck,
  User,
  GraduationCap,
  Fuel,
  Siren,
} from 'lucide-react';
import { ActiveRoute, LangCode, UserAccount } from '../types';
import { TRANSLATIONS } from '../i18n/translations';

interface CockpitHeaderProps {
  route: ActiveRoute | null;
  currentUser: UserAccount | null;
  lang: LangCode;
  juryMode: boolean;
  isOffline: boolean;
  roadAlertCount: number;
  onChangeLang: (lang: LangCode) => void;
  onToggleJuryMode: () => void;
  onToggleOffline: () => void;
  onOpenFuel: () => void;
  onOpenAlerts: () => void;
  onOpenEmergency: () => void;
  onOpenOnboard: () => void;
  onOpenAuth: () => void;
  onOpenAdmin: () => void;
}

export const CockpitHeader: React.FC<CockpitHeaderProps> = ({
  route,
  currentUser,
  lang,
  juryMode,
  isOffline,
  roadAlertCount,
  onChangeLang,
  onToggleJuryMode,
  onToggleOffline,
  onOpenFuel,
  onOpenAlerts,
  onOpenEmergency,
  onOpenOnboard,
  onOpenAuth,
  onOpenAdmin,
}) => {
  const t = TRANSLATIONS[lang];
  const showAdminButton = currentUser?.role === 'ADMIN' || juryMode;
  const showAgentButton =
    currentUser?.role === 'FIELD_AGENT' || currentUser?.role === 'ADMIN' || juryMode;

  return (
    <header className="bg-slate-950/95 border-b border-slate-800/90 backdrop-blur-md px-2.5 sm:px-4 py-2 sticky top-0 z-30 shadow-lg shrink-0">
      <div className="max-w-[1600px] mx-auto flex items-center justify-between gap-1.5 sm:gap-2">
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-emerald-500 flex items-center justify-center shadow-md shadow-blue-500/20 ring-1 ring-white/20 shrink-0">
            <Compass className="w-4 h-4 sm:w-5 sm:h-5 text-white" />
          </div>
          <div className="shrink-0">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm sm:text-base lg:text-lg tracking-tight text-white whitespace-nowrap">
                SILA YOLU
              </span>
              {route && (
                <span className="hidden 2xl:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-slate-900 text-slate-300 border border-slate-700/80 text-xs font-medium whitespace-nowrap">
                  <Navigation className="w-3 h-3 text-emerald-400" />
                  <span>
                    {route.origin} ➔ {route.destination}
                  </span>
                  <span className="text-emerald-400 font-mono font-bold">{route.distanceKm} km</span>
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-400 hidden xl:block whitespace-nowrap">{t.subtitle}</p>
          </div>
        </div>

        {/* Responsive Controls — Zero horizontal overflow on 390px mobile AND 1440px Jury Mode */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <div
            className="hidden sm:flex items-center bg-slate-900 border border-slate-800 rounded-xl p-0.5 min-h-[40px]"
            role="group"
            aria-label="Dil Seçimi"
          >
            {(['TR', 'DE', 'EN'] as LangCode[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onChangeLang(code)}
                className={`min-w-[34px] min-h-[34px] px-1.5 rounded-lg text-xs font-bold transition ${
                  lang === code
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {code}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              onChangeLang(lang === 'TR' ? 'DE' : lang === 'DE' ? 'EN' : 'TR')
            }
            className="sm:hidden min-w-[34px] min-h-[38px] px-1.5 rounded-xl bg-slate-900 border border-slate-700 text-[11px] font-extrabold text-slate-200 flex items-center justify-center"
            title="Dil Değiştir (TR / DE / EN)"
          >
            {lang}
          </button>

          <button
            type="button"
            onClick={onOpenFuel}
            className="min-w-[36px] min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1 px-2 sm:px-2.5 rounded-xl text-xs font-bold bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 transition whitespace-nowrap"
            title={t.fuelPrices}
          >
            <Fuel className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="hidden lg:inline">Yakıt</span>
          </button>

          <button
            type="button"
            onClick={onOpenAlerts}
            className="relative min-w-[36px] min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1 px-2 sm:px-2.5 rounded-xl text-xs font-bold bg-orange-500/15 hover:bg-orange-500/25 text-orange-200 border border-orange-500/40 transition whitespace-nowrap"
            title={t.roadAlerts}
          >
            <Siren className="w-4 h-4 text-orange-400 shrink-0" />
            <span className="hidden lg:inline">{t.roadAlerts}</span>
            {roadAlertCount > 0 && (
              <span className="px-1.5 rounded-full bg-orange-600 text-white text-[10px] font-extrabold leading-4">
                {roadAlertCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleOffline}
            className={`min-w-[38px] min-h-[40px] hidden sm:flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              isOffline
                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/50'
                : 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 hover:bg-emerald-500/25'
            }`}
            title={isOffline ? t.offline : t.online}
          >
            {isOffline ? (
              <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
            ) : (
              <Wifi className="w-4 h-4 text-emerald-400 shrink-0" />
            )}
            <span className="hidden 2xl:inline">{isOffline ? t.offline : t.online}</span>
          </button>

          <button
            type="button"
            onClick={onToggleJuryMode}
            className={`min-w-[38px] min-h-[40px] hidden md:flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-bold border transition whitespace-nowrap ${
              juryMode
                ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/50'
                : 'bg-slate-900 text-slate-300 border-slate-800 hover:text-white'
            }`}
            title="Jüri / Teknik Telemetri Modu"
          >
            <GraduationCap className="w-4 h-4 shrink-0" />
            <span className="hidden xl:inline">{t.juryMode}</span>
          </button>

          {showAgentButton && (
            <button
              type="button"
              onClick={onOpenOnboard}
              className="min-w-[38px] min-h-[40px] hidden sm:flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 transition whitespace-nowrap"
              title={t.addPlace}
            >
              <PlusCircle className="w-4 h-4 text-blue-400 shrink-0" />
              <span className="hidden 2xl:inline">{t.addPlace}</span>
            </button>
          )}

          {showAdminButton && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="min-w-[38px] min-h-[40px] hidden sm:flex items-center justify-center gap-1.5 px-2.5 rounded-xl text-xs font-semibold bg-purple-950/70 hover:bg-purple-900/70 text-purple-200 border border-purple-700/60 transition whitespace-nowrap"
              title={t.moderation}
            >
              <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
              <span className="hidden 2xl:inline">{t.moderation}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenAuth}
            className="min-w-[36px] min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1.5 px-2 sm:px-2.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-slate-100 border border-slate-700 transition whitespace-nowrap"
            title={t.loginRole}
          >
            <User className="w-4 h-4 text-blue-400 shrink-0" />
            <span className="hidden lg:inline max-w-[95px] truncate">
              {currentUser ? currentUser.fullName?.split('(')[0].trim() || currentUser.role : t.loginRole}
            </span>
          </button>

          <button
            type="button"
            onClick={onOpenEmergency}
            className="min-h-[38px] sm:min-h-[40px] flex items-center justify-center gap-1 px-2.5 sm:px-3 rounded-xl text-xs font-extrabold bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-600/30 transition active:scale-95 whitespace-nowrap"
          >
            <PhoneCall className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            <span className="hidden xl:inline">{t.emergency}</span>
            <span className="xl:hidden">SOS</span>
          </button>
        </div>
      </div>
    </header>
  );
};
