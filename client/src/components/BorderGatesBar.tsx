import React, { useState } from 'react';
import {
  Clock,
  ArrowRightLeft,
  ShieldAlert,
  Car,
  Send,
  AlertTriangle,
  CheckCircle2,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import { BorderDirection, BorderGate, LangCode } from '../types';
import { TRANSLATIONS } from '../i18n/translations';

interface BorderGatesBarProps {
  gates: BorderGate[];
  direction: BorderDirection;
  lang: LangCode;
  juryMode: boolean;
  isOffline: boolean;
  forceExpanded?: boolean;
  onChangeDirection: (dir: BorderDirection) => void;
  onOpenReportModal: (gate: BorderGate) => void;
  onSelectGateOnMap?: (gate: BorderGate) => void;
}

export const BorderGatesBar: React.FC<BorderGatesBarProps> = ({
  gates,
  direction,
  lang,
  juryMode,
  isOffline,
  forceExpanded = false,
  onChangeDirection,
  onOpenReportModal,
  onSelectGateOnMap,
}) => {
  // Defaults to compact collapsed ticker on Desktop/Car so Map + Stop List get ~80% height!
  const [expanded, setExpanded] = useState<boolean>(false);
  const isExpanded = forceExpanded || expanded;
  const t = TRANSLATIONS[lang];

  const toggleDirection = () => {
    onChangeDirection(
      direction === 'OUTBOUND_TURKEY' ? 'INBOUND_EUROPE' : 'OUTBOUND_TURKEY'
    );
  };

  const getWaitTime = (gate: BorderGate) => {
    return direction === 'OUTBOUND_TURKEY'
      ? gate.wait_time_minutes_outbound
      : gate.wait_time_minutes_inbound;
  };

  const getStatusColor = (waitMinutes: number, alert: string) => {
    if (alert === 'CLOSED' || waitMinutes >= 90) {
      return {
        badge: 'bg-red-500/20 text-red-300 border-red-500/40',
        dot: 'bg-red-500',
        card: 'border-red-900/50 bg-red-950/20',
        text: 'YOĞUN KUYRUK',
        icon: AlertTriangle,
      };
    }
    if (waitMinutes >= 45) {
      return {
        badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
        dot: 'bg-amber-400',
        card: 'border-amber-900/50 bg-amber-950/20',
        text: 'ORTA YOĞUN',
        icon: Clock,
      };
    }
    return {
      badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
      dot: 'bg-emerald-400',
      card: 'border-slate-800 bg-slate-900/90',
      text: 'AKIŞ AÇIK',
      icon: CheckCircle2,
    };
  };

  return (
    <section
      className={`bg-slate-950/95 border-t border-slate-800/90 backdrop-blur-md z-20 ${
        forceExpanded
          ? 'p-3.5 flex-1 overflow-y-auto min-h-0'
          : 'px-3 sm:px-4 py-2 shrink-0'
      }`}
    >
      <div className="max-w-[1600px] mx-auto">
        <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 shrink-0">
            <ShieldAlert className="w-4 h-4 text-red-400 shrink-0" />
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-slate-100 whitespace-nowrap">
              {t.borderLiveTitle} ({gates.length})
            </h3>
            {isOffline ? (
              <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/40 font-semibold whitespace-nowrap">
                Son Önbellek
              </span>
            ) : (
              juryMode && (
                <span className="text-xs text-slate-400 font-mono hidden 2xl:inline whitespace-nowrap">
                  FR-21..23 • 5km PostGIS Geofence
                </span>
              )
            )}
          </div>

          {!isExpanded && (
            <div className="hidden lg:flex items-center gap-2 overflow-x-auto min-w-0">
              {gates.slice(0, 4).map((g) => {
                const w = getWaitTime(g);
                const st = getStatusColor(w, g.status_alert);
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => onOpenReportModal(g)}
                    className="min-h-[44px] px-3 py-1 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs flex items-center gap-1.5 whitespace-nowrap transition"
                  >
                    <span className={`w-2 h-2 rounded-full ${st.dot}`} />
                    <span className="text-slate-300 font-semibold">
                      {g.name.split('/')[0].trim()}
                    </span>
                    <span className="font-mono font-extrabold text-white">{w} dk</span>
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2 lg:pr-36 shrink-0">
            <button
              type="button"
              onClick={toggleDirection}
              className="min-h-[44px] flex items-center gap-1.5 px-3 rounded-xl text-xs font-bold bg-blue-600/20 text-blue-200 border border-blue-500/40 hover:bg-blue-600/30 transition"
            >
              <ArrowRightLeft className="w-3.5 h-3.5 text-blue-400 shrink-0" />
              <span>
                {direction === 'OUTBOUND_TURKEY' ? t.dirToTurkey : t.dirToEurope}
              </span>
            </button>

            {!forceExpanded && (
              <button
                type="button"
                onClick={() => setExpanded((prev) => !prev)}
                className="min-h-[44px] flex items-center gap-1.5 px-3 rounded-xl text-xs font-bold bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 transition"
              >
                <span>{isExpanded ? t.collapseGates : t.expandGates}</span>
                {isExpanded ? (
                  <ChevronDown className="w-4 h-4 text-slate-400" />
                ) : (
                  <ChevronUp className="w-4 h-4 text-slate-400" />
                )}
              </button>
            )}
          </div>
        </div>

        {isExpanded && (
          <div
            className={`mt-3 ${
              forceExpanded
                ? 'grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4'
                : 'flex items-center gap-3 overflow-x-auto pb-2 scrollbar-thin'
            }`}
          >
            {gates.map((gate) => {
              const waitTime = getWaitTime(gate);
              const status = getStatusColor(waitTime, gate.status_alert);
              const StatusIcon = status.icon;

              return (
                <div
                  key={gate.id}
                  onClick={() => onSelectGateOnMap && onSelectGateOnMap(gate)}
                  className={`${
                    forceExpanded ? 'w-full' : 'min-w-[250px] max-w-[270px]'
                  } p-3.5 rounded-2xl border transition cursor-pointer shadow-lg ${status.card}`}
                >
                  <div className="flex items-start justify-between gap-2 mb-2">
                    <div className="min-w-0">
                      <h4 className="text-xs font-bold text-white truncate" title={gate.name}>
                        {gate.name}
                      </h4>
                      <span className="text-xs text-slate-400 font-mono">
                        {direction === 'OUTBOUND_TURKEY'
                          ? `${gate.from_country} ➔ ${gate.to_country}`
                          : `${gate.to_country} ➔ ${gate.from_country}`}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border uppercase flex items-center gap-1 shrink-0 ${status.badge}`}
                    >
                      <StatusIcon className="w-3 h-3" />
                      {status.text}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs my-2.5 bg-slate-950/60 px-3 py-2 rounded-xl border border-white/5">
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-slate-400" />
                      <span className="font-mono text-lg font-black text-white">{waitTime}</span>
                      <span className="text-xs text-slate-400">dk</span>
                    </div>
                    <div className="flex items-center gap-1 text-xs text-slate-300 font-mono">
                      <Car className="w-3.5 h-3.5 text-slate-400" />
                      <span>{gate.open_lanes} Peron</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isOffline}
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenReportModal(gate);
                    }}
                    className="w-full min-h-[44px] flex items-center justify-center gap-1.5 py-2 text-xs font-bold text-white bg-slate-800 hover:bg-blue-600 disabled:opacity-40 rounded-xl border border-slate-700 transition"
                  >
                    <Send className="w-3.5 h-3.5 text-blue-300" />
                    <span>{isOffline ? 'Çevrimdışı (Salt Okunur)' : t.reportQueue}</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
