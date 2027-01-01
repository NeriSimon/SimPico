import React, { useState } from 'react';
import { GameState, HeatmapLayerId } from '../types/game';
import { SEARCHABLE_PLACES } from '../data/generalPico';
import { Layers, HelpCircle, Trophy, Users, Search, X } from 'lucide-react';

interface FloatingWidgetsProps {
  state: GameState;
  heatmap: HeatmapLayerId;
  onChangeHeatmap: (h: HeatmapLayerId) => void;
  onFlyTo: (x: number, y: number, zoom?: number) => void;
  onOpenAdvisor: () => void;
  onOpenAchievements: () => void;
  onOpenEnvironment: () => void;
  onOpenThreat: () => void;
}

const HEATMAP_OPTIONS: { id: HeatmapLayerId; emoji: string; label: string }[] = [
  { id: 'none', emoji: '🗺️', label: 'Mapa normal' },
  { id: 'seguridad', emoji: '🚓', label: 'Seguridad' },
  { id: 'camaras', emoji: '📹', label: 'Cámaras' },
  { id: 'salud', emoji: '🏥', label: 'Salud' },
  { id: 'educacion', emoji: '🏫', label: 'Educación' },
  { id: 'servicios', emoji: '💧', label: 'Servicios' },
  { id: 'alumbrado', emoji: '🌙', label: 'Alumbrado' },
  { id: 'calles', emoji: '🕳️', label: 'Calles' },
  { id: 'inundaciones', emoji: '🌊', label: 'Inundaciones' },
  { id: 'transito', emoji: '🚗', label: 'Tránsito' },
  { id: 'aprobacion', emoji: '👍', label: 'Aprobación' },
];

export const FloatingWidgets: React.FC<FloatingWidgetsProps> = ({
  state,
  heatmap,
  onChangeHeatmap,
  onFlyTo,
  onOpenAdvisor,
  onOpenAchievements,
  onOpenEnvironment,
  onOpenThreat,
}) => {
  const [showLayers, setShowLayers] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [query, setQuery] = useState('');

  const threatColor = state.threat.resolved
    ? 'border-emerald-400/70 bg-emerald-950/85 text-emerald-200'
    : state.threat.level >= 65
      ? 'border-red-500/70 bg-red-950/85 text-red-200'
      : state.threat.level >= 40
        ? 'border-amber-400/60 bg-amber-950/80 text-amber-200'
        : 'border-slate-500/30 bg-[#1b2433]/90 text-slate-100';

  const matches = query.trim()
    ? SEARCHABLE_PLACES.filter((p) =>
        p.name.toLowerCase().includes(query.trim().toLowerCase())
      ).slice(0, 7)
    : SEARCHABLE_PLACES.slice(0, 6);

  return (
    <>
      {/* Arriba izquierda: Amenaza del mandato + Buscar */}
      <div className="fixed top-[126px] sm:top-[126px] left-2 sm:left-3 z-20 flex flex-col gap-1.5">
        <button
          onClick={onOpenThreat}
          className={`px-3 py-1.5 rounded-full border backdrop-blur-md shadow-lg text-xs font-bold flex items-center gap-1.5 transition hover:scale-[1.03] ${threatColor}`}
        >
          <span>{state.threat.shortLabel === 'Dengue' ? '🦟' : '🗑️'}</span>
          <span>{state.threat.resolved ? `${state.threat.shortLabel}: superada` : `${state.threat.shortLabel} ${state.threat.level}`}</span>
        </button>

        <button
          onClick={() => setShowSearch((v) => !v)}
          className="px-3 py-1.5 rounded-full bg-[#1b2433]/90 hover:bg-[#26324a] border border-slate-500/30 backdrop-blur-md shadow-lg text-xs font-semibold text-slate-200 flex items-center gap-1.5"
        >
          <Search size={13} className="text-[#4fb3ff]" /> Buscar
        </button>

        {showSearch && (
          <div className="w-64 rounded-xl bg-[#1b2433]/95 border border-slate-500/30 shadow-2xl p-2 space-y-1.5 backdrop-blur-md">
            <div className="flex items-center gap-1.5 bg-[#111827] rounded-lg px-2 py-1.5">
              <Search size={13} className="text-slate-400" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Barrio, calle o lugar"
                className="bg-transparent outline-none text-xs text-white flex-1"
              />
              <button onClick={() => setShowSearch(false)} className="text-slate-400 hover:text-white">
                <X size={13} />
              </button>
            </div>
            <div className="max-h-48 overflow-y-auto space-y-1">
              {matches.map((m) => (
                <button
                  key={`${m.type}_${m.name}`}
                  onClick={() => {
                    onFlyTo(m.x, m.y, m.type === 'Barrio' ? 0.72 : 1.05);
                    setShowSearch(false);
                    setQuery('');
                  }}
                  className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-[#26324a] flex items-center justify-between text-xs"
                >
                  <span className="text-slate-100 truncate">{m.name}</span>
                  <span className="text-[10px] text-slate-400 shrink-0 ml-2">{m.type}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Arriba derecha: 4 botones circulares */}
      <div className="fixed top-[126px] sm:top-[126px] right-2 sm:right-3 z-20 flex flex-col gap-1.5 sm:gap-2 items-end">
        <button
          onClick={() => setShowLayers((v) => !v)}
          className={`w-9 h-9 sm:w-10 sm:h-10 rounded-full border shadow-lg flex items-center justify-center transition ${
            heatmap !== 'none' || showLayers
              ? 'bg-[#4fb3ff] text-slate-950 border-sky-200'
              : 'bg-[#1b2433]/92 hover:bg-[#26324a] text-slate-100 border-slate-500/30'
          }`}
          title="Capas del mapa (mapa de calor)"
        >
          <Layers size={18} />
        </button>

        {showLayers && (
          <div className="w-48 rounded-xl bg-[#1b2433]/95 border border-slate-500/30 shadow-2xl p-1.5 space-y-0.5 backdrop-blur-md">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 px-2 py-1">
              Capas del mapa
            </div>
            {HEATMAP_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => {
                  onChangeHeatmap(opt.id);
                  setShowLayers(false);
                }}
                className={`w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center gap-2 ${
                  heatmap === opt.id
                    ? 'bg-[#4fb3ff] text-slate-950 font-bold'
                    : 'text-slate-200 hover:bg-[#26324a]'
                }`}
              >
                <span>{opt.emoji}</span>
                <span>{opt.label}</span>
              </button>
            ))}
          </div>
        )}

        <button
          onClick={onOpenAdvisor}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1b2433]/92 hover:bg-[#26324a] border border-slate-500/30 shadow-lg flex items-center justify-center text-slate-100"
          title="Asesor — Jefe de Gabinete"
        >
          <HelpCircle size={17} />
        </button>

        <button
          onClick={onOpenAchievements}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1b2433]/92 hover:bg-[#26324a] border border-slate-500/30 shadow-lg flex items-center justify-center text-amber-300 relative"
          title="Logros"
        >
          <Trophy size={16} />
          <span className="absolute -bottom-1 -right-1 text-[9px] font-extrabold px-1 rounded-full bg-amber-500 text-slate-950">
            {state.achievements.filter((a) => a.unlocked).length}
          </span>
        </button>

        <button
          onClick={onOpenEnvironment}
          className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#1b2433]/92 hover:bg-[#26324a] border border-slate-500/30 shadow-lg flex items-center justify-center text-[#4fb3ff]"
          title="Tu entorno"
        >
          <Users size={16} />
        </button>
      </div>
    </>
  );
};
