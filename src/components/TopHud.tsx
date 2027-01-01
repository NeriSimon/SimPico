import React, { useState } from 'react';
import { GameState } from '../types/game';
import { AvatarSvg } from './AvatarSvg';
import { APP_VERSION } from '../version';
import { formatDateShort, formatMoney, formatPct } from '../engine/format';
import { calcCabinetPoliticalWeight } from '../engine/simulation';
import { Volume2, VolumeX, Settings, MapPin, ChevronRight } from 'lucide-react';

interface TopHudProps {
  state: GameState;
  usdRate: number;
  muted: boolean;
  kpiDeltas?: { approval?: string; cash?: string; control?: string; id: number } | null;
  onToggleMute: () => void;
  onOpenMenu: () => void;
  onOpenBarrioTour: () => void;
  onOpenGoals: () => void;
  onOpenBudget: () => void;
  onOpenCabinet: () => void;
  onOpenApprovalHeatmap: () => void;
  onCloseMonthPrompt: () => void;
}

export const TopHud: React.FC<TopHudProps> = ({
  state,
  usdRate,
  muted,
  kpiDeltas,
  onToggleMute,
  onOpenMenu,
  onOpenBarrioTour,
  onOpenGoals,
  onOpenBudget,
  onOpenCabinet,
  onOpenApprovalHeatmap,
  onCloseMonthPrompt,
}) => {
  const [popover, setPopover] = useState<'approval' | 'control' | null>(null);
  const activeBarrio =
    state.barrios.find((b) => b.id === state.activeBarrioFocusId) || state.barrios[0];
  const monthsLeft = Math.max(0, state.maxMonths - state.totalMonthsElapsed);
  const midtermMonth = Math.floor(state.maxMonths / 2);
  const monthsToMidterm = midtermMonth - state.totalMonthsElapsed;
  const electionLabel =
    !state.midtermDone && monthsToMidterm <= 3 && monthsToMidterm >= 0
      ? monthsToMidterm === 0
        ? '🗳️ ¡Este mes hay legislativas!'
        : `🗳️ Legislativas en ${monthsToMidterm} meses`
      : monthsLeft === 0
        ? '🗳️ ¡Este mes se vota!'
        : `🗳️ Elección en ${monthsLeft} meses`;
  const daysLeft = Math.max(1, 30 - state.day + 1);
  const curGoal = state.goals[state.currentGoalIndex];
  const sortedBarrios = [...state.barrios].sort((a, b) => b.approval - a.approval);
  const bestBarrio = sortedBarrios[0];
  const worstBarrio = sortedBarrios[sortedBarrios.length - 1];
  const cabinetWeight = calcCabinetPoliticalWeight(state.cabinet);

  const approvalColor =
    state.approval >= 60 ? 'bg-emerald-400' : state.approval >= 40 ? 'bg-yellow-400' : 'bg-red-500';
  const controlColor =
    state.control >= 55 ? 'bg-[#4fb3ff]' : state.control >= 35 ? 'bg-amber-400' : 'bg-red-500';
  const cashPct = Math.max(0, Math.min(100, (state.cash / Math.max(1, state.initialCash * 1.6)) * 100));

  return (
    <header className="fixed top-0 left-0 right-0 z-30 bg-[#1b2433]/95 backdrop-blur-md border-b border-slate-500/20 shadow-lg">
      {/* Fila 1: Avatar, ubicación, fecha y cerrar mes */}
      <div className="px-2 sm:px-4 pt-1.5 pb-1 flex items-center justify-between gap-1.5">
        <button
          onClick={onOpenBarrioTour}
          className="flex items-center gap-1.5 sm:gap-2 min-w-0 text-left hover:bg-white/5 rounded-xl pr-1.5 py-0.5 transition"
        >
          <AvatarSvg id={state.playerAvatarId} size={30} />
          <div className="min-w-0">
            <div className="text-[11px] sm:text-sm font-bold text-white truncate leading-tight">
              {state.playerName}
            </div>
            <div className="text-[10px] sm:text-[11px] text-[#4fb3ff] flex items-center gap-0.5 truncate">
              <MapPin size={10} /> <span className="hidden sm:inline">General Pico ·</span> {activeBarrio.name} <ChevronRight size={10} />
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <div className="text-right">
            <div className="text-[10px] sm:text-[11px] font-bold text-slate-100 tabular-nums leading-tight">
              {formatDateShort(state.day, state.monthIndex, state.year)}
            </div>
            <div className="text-[9px] sm:text-[10px] text-slate-400 leading-tight">
              Mandato {state.mandateNumber}°
            </div>
          </div>
          <button
            onClick={onCloseMonthPrompt}
            className="px-2 sm:px-3 py-1.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-[10.5px] sm:text-xs shadow transition whitespace-nowrap"
          >
            Cerrar · {daysLeft}d
          </button>
        </div>
      </div>

      {/* Fila 2: Los 3 indicadores principales */}
      <div className="px-2 sm:px-4 pb-1.5 grid grid-cols-3 gap-1.5 sm:gap-2 relative">
        {/* Aprobación */}
        <button
          onClick={() => setPopover((p) => (p === 'approval' ? null : 'approval'))}
          className="relative rounded-xl bg-[#26324a]/80 hover:bg-[#26324a] px-2 sm:px-2.5 py-1 text-left border border-slate-500/15 transition min-w-0"
        >
          {kpiDeltas?.approval && (
            <span
              key={`ap_${kpiDeltas.id}`}
              className={`animate-float-delta pointer-events-none absolute left-1/2 -bottom-2 z-50 px-1.5 py-0.5 rounded-full text-[10px] font-black shadow ${
                kpiDeltas.approval.startsWith('+') ? 'bg-emerald-500 text-slate-950' : 'bg-rose-500 text-white'
              }`}
            >
              {kpiDeltas.approval}
            </span>
          )}
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-[9.5px] sm:text-[10px] text-slate-300 font-semibold whitespace-nowrap">
              <span className="sm:hidden">Aprob.</span>
              <span className="hidden sm:inline">Aprobación</span>
            </span>
            <span className="text-[11px] sm:text-xs font-extrabold text-white tabular-nums whitespace-nowrap">
              {formatPct(state.approval, 1)}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900/70 mt-1 overflow-hidden">
            <div className={`h-full ${approvalColor} transition-all`} style={{ width: `${state.approval}%` }} />
          </div>
        </button>

        {/* Presupuesto */}
        <button
          onClick={onOpenBudget}
          className="relative rounded-xl bg-[#26324a]/80 hover:bg-[#26324a] px-2 sm:px-2.5 py-1 text-left border border-slate-500/15 transition min-w-0"
        >
          {kpiDeltas?.cash && (
            <span
              key={`ca_${kpiDeltas.id}`}
              className={`animate-float-delta pointer-events-none absolute left-1/2 -bottom-2 z-50 px-1.5 py-0.5 rounded-full text-[10px] font-black shadow whitespace-nowrap ${
                kpiDeltas.cash.startsWith('+') ? 'bg-emerald-500 text-slate-950' : 'bg-rose-500 text-white'
              }`}
            >
              {kpiDeltas.cash}
            </span>
          )}
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-[9.5px] sm:text-[10px] text-slate-300 font-semibold whitespace-nowrap">
              <span className="sm:hidden">Caja</span>
              <span className="hidden sm:inline">Presupuesto</span>
            </span>
            <span className={`text-[10.5px] sm:text-xs font-extrabold tabular-nums whitespace-nowrap ${state.cash < 0 ? 'text-red-400' : 'text-emerald-300'}`}>
              {formatMoney(state.cash, state.currency, usdRate)}
            </span>
          </div>
          <div className="relative h-1.5 rounded-full bg-slate-900/70 mt-1 overflow-hidden">
            <div
              className={`h-full transition-all ${state.cash < 0 ? 'bg-red-500' : state.cash >= state.initialCash ? 'bg-emerald-400' : state.cash >= state.initialCash * 0.5 ? 'bg-amber-400' : 'bg-red-500'}`}
              style={{ width: `${cashPct}%` }}
            />
            {/* Raya blanca de referencia de caja inicial */}
            <div
              className="absolute top-0 bottom-0 w-0.5 bg-white/90"
              style={{ left: `${(1 / 1.6) * 100}%` }}
              title="Caja inicial"
            />
          </div>
        </button>

        {/* Control político */}
        <button
          onClick={() => setPopover((p) => (p === 'control' ? null : 'control'))}
          className="relative rounded-xl bg-[#26324a]/80 hover:bg-[#26324a] px-2 sm:px-2.5 py-1 text-left border border-slate-500/15 transition min-w-0"
        >
          {kpiDeltas?.control && (
            <span
              key={`co_${kpiDeltas.id}`}
              className={`animate-float-delta pointer-events-none absolute left-1/2 -bottom-2 z-50 px-1.5 py-0.5 rounded-full text-[10px] font-black shadow ${
                kpiDeltas.control.startsWith('+') ? 'bg-sky-400 text-slate-950' : 'bg-rose-500 text-white'
              }`}
            >
              {kpiDeltas.control}
            </span>
          )}
          <div className="flex items-baseline justify-between gap-1">
            <span className="text-[9.5px] sm:text-[10px] text-slate-300 font-semibold whitespace-nowrap">
              <span className="sm:hidden">Control</span>
              <span className="hidden sm:inline">Control político</span>
            </span>
            <span className="text-[11px] sm:text-xs font-extrabold text-white tabular-nums whitespace-nowrap">
              {formatPct(state.control, 1)}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-slate-900/70 mt-1 overflow-hidden">
            <div className={`h-full ${controlColor} transition-all`} style={{ width: `${state.control}%` }} />
          </div>
        </button>

        {/* Popover de Aprobación */}
        {popover === 'approval' && (
          <div className="absolute top-full left-2.5 mt-1 w-72 rounded-xl bg-[#202b3d] border border-slate-500/30 shadow-2xl p-3 z-50 text-xs space-y-1.5">
            <div className="flex justify-between font-bold text-white">
              <span>Aprobación hoy: {formatPct(state.approval, 1)}</span>
              <button onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="text-slate-300">Reclamos abiertos: <strong className="text-white">{state.claims.length}</strong></div>
            <div className="text-emerald-300">Mejor: {bestBarrio.name} ({Math.round(bestBarrio.approval)}%)</div>
            <div className="text-rose-300">Peor: {worstBarrio.name} ({Math.round(worstBarrio.approval)}%)</div>
            <button
              onClick={() => {
                setPopover(null);
                onOpenApprovalHeatmap();
              }}
              className="w-full mt-1 py-1.5 rounded-lg bg-[#4fb3ff] text-slate-950 font-bold"
            >
              Ver aprobación por barrio en el mapa
            </button>
          </div>
        )}

        {/* Popover de Control Político */}
        {popover === 'control' && (
          <div className="absolute top-full right-2.5 mt-1 w-72 rounded-xl bg-[#202b3d] border border-slate-500/30 shadow-2xl p-3 z-50 text-xs space-y-1.5">
            <div className="flex justify-between font-bold text-white">
              <span>Control hoy: {formatPct(state.control, 1)}</span>
              <button onClick={() => setPopover(null)} className="text-slate-400 hover:text-white">✕</button>
            </div>
            <div className="text-slate-300">Peso político del gabinete: <strong className="text-[#4fb3ff]">{cabinetWeight}%</strong></div>
            <p className="text-slate-400 leading-snug">
              Lo sostiene tu equipo: contactos, territorio y lealtad. También ayuda a que el Concejo Deliberante apruebe tus proyectos.
            </p>
            <button
              onClick={() => {
                setPopover(null);
                onOpenCabinet();
              }}
              className="w-full mt-1 py-1.5 rounded-lg bg-[#4fb3ff] text-slate-950 font-bold"
            >
              Ver gabinete
            </button>
          </div>
        )}
      </div>

      {/* Fila 3: Sub-barra de estado con Elección, Meta trimestral, Sonido y Menú + VERSIÓN */}
      <div className="px-2 sm:px-4 py-1 bg-[#141c28]/85 border-t border-slate-500/10 flex items-center justify-between gap-1.5 text-[10.5px] sm:text-[11px]">
        <button
          onClick={onOpenGoals}
          className="text-slate-200 hover:text-[#4fb3ff] font-semibold flex items-center gap-1 truncate"
        >
          <span>{electionLabel}</span>
          {curGoal && (
            <span className="hidden sm:inline text-slate-400">
              · Año {Math.floor(state.totalMonthsElapsed / 12) + 1} T{(Math.floor(state.totalMonthsElapsed / 3) % 4) + 1}: <span className="text-amber-300">{curGoal.title} ▸</span>
            </span>
          )}
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={onToggleMute}
            className="p-1 rounded-lg hover:bg-white/10 text-slate-300"
            title={muted ? 'Activar sonido' : 'Silenciar'}
          >
            {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
          </button>
          <button
            onClick={onOpenMenu}
            className="px-2 py-0.5 rounded-lg bg-[#26324a] hover:bg-[#31415f] border border-slate-500/25 text-slate-100 font-bold flex items-center gap-1 transition"
          >
            <Settings size={12} className="text-[#4fb3ff]" />
            <span>Menú</span>
            <span className="text-[10px] text-[#4fb3ff] font-semibold">{APP_VERSION}</span>
          </button>
        </div>
      </div>
    </header>
  );
};
