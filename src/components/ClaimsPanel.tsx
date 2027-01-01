import React from 'react';
import { Claim } from '../types/game';
import { X, MapPin } from 'lucide-react';

interface ClaimsPanelProps {
  claims: Claim[];
  onClose: () => void;
  onOpenClaim: (claim: Claim) => void;
}

export const ClaimsPanel: React.FC<ClaimsPanelProps> = ({ claims, onClose, onOpenClaim }) => {
  const urgencyBadge = (c: Claim) => {
    if (c.isEmergency || c.urgency === 'emergencia')
      return { cls: 'bg-red-500/20 text-red-300 border-red-500/40', txt: 'Emergencia' };
    if (c.urgency === 'critico')
      return { cls: 'bg-orange-500/20 text-orange-300 border-orange-500/40', txt: 'Crítico' };
    if (c.urgency === 'amarillo')
      return { cls: 'bg-amber-500/20 text-amber-300 border-amber-500/40', txt: 'Urgente' };
    return { cls: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', txt: 'Reciente' };
  };

  return (
    <div className="fixed inset-x-0 bottom-[62px] top-auto z-30 flex justify-center px-2 sm:px-4 pointer-events-none">
      <div className="w-full max-w-2xl max-h-[68dvh] rounded-t-2xl sm:rounded-2xl bg-[#1b2433]/98 backdrop-blur-md border border-slate-500/30 shadow-2xl flex flex-col pointer-events-auto animate-sheet mb-0 sm:mb-2">
        <div className="px-4 py-3 border-b border-slate-500/20 flex items-center justify-between">
          <div>
            <h2 className="font-extrabold text-white text-base">📋 Reclamos abiertos ({claims.length})</h2>
            <p className="text-[11px] text-slate-400">Tocá un reclamo para volar al barrio y firmar el decreto.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        <div className="p-3 overflow-y-auto space-y-2">
          {claims.length === 0 ? (
            <div className="text-center py-8 text-slate-300 text-sm">
              🎉 ¡Mesa limpia! No quedan reclamos abiertos este mes. Podés cerrar el mes cuando quieras.
            </div>
          ) : (
            claims.map((c) => {
              const b = urgencyBadge(c);
              return (
                <button
                  key={c.id}
                  onClick={() => onOpenClaim(c)}
                  className="w-full text-left p-3 rounded-xl bg-[#26324a] hover:bg-[#31415f] border border-slate-500/20 hover:border-[#4fb3ff]/50 transition flex items-start gap-3"
                >
                  <div className="text-2xl shrink-0 mt-0.5">{c.icon}</div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${b.cls}`}>
                        {b.txt}
                      </span>
                      <span className="text-[11px] text-slate-400 flex items-center gap-0.5">
                        <MapPin size={10} /> {c.barrioName}
                        {c.snoozed && <span className="text-amber-300 font-bold ml-1">· cajoneado</span>}
                        <span className="ml-1 text-slate-500">· {c.daysOpen > 0 ? `${c.daysOpen}d` : 'hoy'}</span>
                      </span>
                    </div>
                    <div className="font-bold text-white text-sm mt-1 truncate">{c.title}</div>
                    <div className="text-xs text-slate-300 line-clamp-1">{c.summary}</div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
