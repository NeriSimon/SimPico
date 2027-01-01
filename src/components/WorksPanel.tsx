import React from 'react';
import { GameState } from '../types/game';
import { formatMoney } from '../engine/format';
import { X } from 'lucide-react';

interface WorksPanelProps {
  state: GameState;
  usdRate: number;
  onClose: () => void;
  onInaugurateWork: (workId: string) => void;
  onInaugurateRequest: (reqId: string) => void;
  onFlyToWork: (x: number, y: number) => void;
}

export const WorksPanel: React.FC<WorksPanelProps> = ({
  state,
  usdRate,
  onClose,
  onInaugurateWork,
  onInaugurateRequest,
  onFlyToWork,
}) => {
  const ready = state.works.filter((w) => w.status === 'lista_inaugurar');
  const inProgress = state.works.filter((w) => w.status === 'en_curso');
  const done = state.works.filter((w) => w.status === 'inaugurada');
  const reqReady = state.provinceRequests.filter((r) => r.status === 'aprobado_inaugurar');
  const reqPending = state.provinceRequests.filter((r) => r.status === 'en_tramite' || r.status === 'en_obra');

  return (
    <div className="fixed inset-x-0 bottom-[62px] z-30 flex justify-center px-2 sm:px-4 pointer-events-none">
      <div className="w-full max-w-2xl max-h-[68dvh] rounded-t-2xl sm:rounded-2xl bg-[#1b2433]/98 backdrop-blur-md border border-slate-500/30 shadow-2xl flex flex-col pointer-events-auto animate-sheet mb-0 sm:mb-2">
        <div className="px-4 py-3 border-b border-slate-500/20 flex items-center justify-between">
          <div>
            <h2 className="font-extrabold text-white text-base">🚧 Obras y pedidos</h2>
            <p className="text-[11px] text-slate-400">
              Inauguradas: {state.totalInauguratedWorks} · En curso: {inProgress.length} · Listas: {ready.length + reqReady.length}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        <div className="p-3 overflow-y-auto space-y-3">
          {(ready.length > 0 || reqReady.length > 0) && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                🎉 Listas para cortar cinta
              </div>
              {ready.map((w) => (
                <div key={w.id} className="rounded-xl p-3 bg-emerald-950/35 border border-emerald-500/40 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm">{w.emoji} {w.name}</div>
                    <div className="text-xs text-slate-300">{w.barrioName}{w.schoolName ? ` · ${w.schoolName}` : ''}</div>
                  </div>
                  <button
                    onClick={() => onInaugurateWork(w.id)}
                    className="px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs"
                  >
                    Inaugurar
                  </button>
                </div>
              ))}
              {reqReady.map((r) => (
                <div key={r.id} className="rounded-xl p-3 bg-emerald-950/35 border border-emerald-500/40 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm">{r.emoji} {r.name} ({r.agency})</div>
                    <div className="text-xs text-slate-300">{r.barrioName}</div>
                  </div>
                  <button
                    onClick={() => onInaugurateRequest(r.id)}
                    className="px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs"
                  >
                    Inaugurar
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              En construcción ({inProgress.length})
            </div>
            {inProgress.length === 0 ? (
              <div className="text-xs text-slate-400 bg-[#26324a]/50 rounded-xl p-3">
                No tenés obras municipales en marcha. Lanzá una desde la pestaña <strong>Acciones</strong>.
              </div>
            ) : (
              inProgress.map((w) => {
                const pct = Math.round(((w.daysTotal - w.daysLeft) / Math.max(1, w.daysTotal)) * 100);
                return (
                  <button
                    key={w.id}
                    onClick={() => onFlyToWork(w.x, w.y)}
                    className="w-full text-left rounded-xl p-3 bg-[#26324a] hover:bg-[#31415f] border border-slate-500/20 space-y-1.5"
                  >
                    <div className="flex justify-between text-sm font-bold text-white">
                      <span>{w.emoji} {w.name} · {w.barrioName}</span>
                      <span className="text-xs text-amber-300">{w.daysLeft}d</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-slate-900 overflow-hidden">
                      <div className="h-full bg-[#4fb3ff]" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {reqPending.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Pedidos a Provincia y Nación ({reqPending.length})
              </div>
              {reqPending.map((r) => (
                <div key={r.id} className="rounded-xl p-3 bg-[#202b3d] border border-slate-500/20 flex justify-between items-center text-xs">
                  <div>
                    <div className="font-bold text-white">{r.emoji} {r.name} · {r.barrioName}</div>
                    <div className="text-slate-400">{r.agency} · {r.status === 'en_tramite' ? 'Esperando respuesta' : 'En obra'}</div>
                  </div>
                  <span className="font-bold text-sky-300">{r.daysLeft}d</span>
                </div>
              ))}
            </div>
          )}

          {done.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Inauguradas ({done.length})
              </div>
              {done.map((w) => (
                <div key={w.id} className="rounded-lg px-3 py-2 bg-[#161f2e] border border-slate-500/15 flex justify-between text-xs text-slate-300">
                  <span>{w.emoji} {w.name} · {w.barrioName}</span>
                  <span>{formatMoney(w.cost, state.currency, usdRate)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
