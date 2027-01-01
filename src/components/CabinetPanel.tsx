import React, { useState } from 'react';
import { GameState, Secretary } from '../types/game';
import {
  CABINET_AREA_LABELS,
  CABINET_AREAS,
  createSecretaryCandidate,
  getSecretaryManagementScore,
} from '../engine/simulation';
import { formatMoney } from '../engine/format';
import { AvatarSvg } from './AvatarSvg';
import { X } from 'lucide-react';

interface CabinetPanelProps {
  state: GameState;
  usdRate: number;
  onClose: () => void;
  onCabinetMeeting: () => void;
  onAuditSecretary: (secId: string) => void;
  onRotateSecretary: (secId: string) => void;
  onReplaceSecretary: (oldId: string, candidate: Secretary) => void;
}

const TRAIT_LABELS: Record<keyof Secretary['traits'], string> = {
  carisma: 'Carisma',
  visibilidad: 'Visibilidad',
  honestidad: 'Honestidad',
  ambicion: 'Ambición',
  lealtad: 'Lealtad',
  conexiones: 'Conexiones',
  capacidad: 'Capacidad',
  resiliencia: 'Resiliencia',
  velocidad: 'Velocidad',
};

export const CabinetPanel: React.FC<CabinetPanelProps> = ({
  state,
  usdRate,
  onClose,
  onCabinetMeeting,
  onAuditSecretary,
  onRotateSecretary,
  onReplaceSecretary,
}) => {
  const [candidatesFor, setCandidatesFor] = useState<{ sec: Secretary; list: Secretary[] } | null>(null);

  const openReplace = (sec: Secretary) => {
    const list = [
      createSecretaryCandidate(sec.area, state.originId, 1),
      createSecretaryCandidate(sec.area, state.originId, 6),
      createSecretaryCandidate(sec.area, state.originId, 12),
    ];
    setCandidatesFor({ sec, list });
  };

  return (
    <div className="fixed inset-x-0 bottom-[62px] z-30 flex justify-center px-2 sm:px-4 pointer-events-none">
      <div className="w-full max-w-2xl max-h-[70dvh] rounded-t-2xl sm:rounded-2xl bg-[#1b2433]/98 backdrop-blur-md border border-slate-500/30 shadow-2xl flex flex-col pointer-events-auto animate-sheet mb-0 sm:mb-2">
        <div className="px-4 py-3 border-b border-slate-500/20 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-white text-base">👔 Gabinete municipal</h2>
            <p className="text-[11px] text-slate-400">5 secretarías · Los rasgos ocultos se revelan delegando o auditando.</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              disabled={state.cabinetMeetingCooldown > 0}
              onClick={onCabinetMeeting}
              className="px-2.5 py-1.5 rounded-lg bg-[#4fb3ff] hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-[11px]"
            >
              {state.cabinetMeetingCooldown > 0
                ? `Reunión (${state.cabinetMeetingCooldown}d)`
                : '🗣️ Reunión (+8 lealtad)'}
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="p-3 overflow-y-auto space-y-2.5">
          {candidatesFor && (
            <div className="rounded-xl p-3 bg-[#202b3d] border border-[#4fb3ff]/60 space-y-2">
              <div className="flex justify-between items-center">
                <div className="font-bold text-white text-sm">
                  Terna de reemplazo para {CABINET_AREA_LABELS[candidatesFor.sec.area]}
                </div>
                <button onClick={() => setCandidatesFor(null)} className="text-slate-400 hover:text-white">✕</button>
              </div>
              <div className="text-[11px] text-rose-300">
                Costo político de echar a {candidatesFor.sec.name}: Aprobación −1,5 · Control −4
              </div>
              <div className="grid sm:grid-cols-3 gap-2">
                {candidatesFor.list.map((cand) => (
                  <button
                    key={cand.id}
                    onClick={() => {
                      onReplaceSecretary(candidatesFor.sec.id, cand);
                      setCandidatesFor(null);
                    }}
                    className="p-2.5 rounded-xl bg-[#26324a] hover:bg-[#31415f] border border-slate-500/20 text-left space-y-1"
                  >
                    <div className="flex items-center gap-2">
                      <AvatarSvg id={cand.avatarId} size={30} />
                      <div className="font-bold text-white text-xs leading-tight">{cand.name}</div>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {cand.tags.slice(0, 2).map((tg) => (
                        <span
                          key={tg.label}
                          className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded ${
                            tg.kind === 'pos' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {tg.label}
                        </span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {CABINET_AREAS.map((area) => {
            const sec = state.cabinet.find((s) => s.area === area) || state.cabinet[0];
            const mgmt = getSecretaryManagementScore(sec);
            const shown = sec.audited ? sec.traits : sec.perceivedTraits;
            return (
              <div key={sec.id} className="rounded-xl p-3 bg-[#26324a] border border-slate-500/20 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <AvatarSvg id={sec.avatarId} size={42} />
                    <div>
                      <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#4fb3ff]">
                        {CABINET_AREA_LABELS[sec.area]}
                      </div>
                      <div className="font-bold text-white text-sm">{sec.name}</div>
                      <div className="text-[11px] text-slate-400">
                        {sec.monthsInRole} mes(es) · {sec.openClaims} reclamos · Recursos {sec.realBudgetPct}%
                      </div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-slate-400">Gestión</div>
                    <div className="text-base font-extrabold text-white">{mgmt}</div>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1">
                  {sec.tags.map((tg) => (
                    <span
                      key={tg.label}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        tg.kind === 'pos'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : tg.kind === 'neg'
                            ? 'bg-rose-500/20 text-rose-300'
                            : 'bg-slate-600/40 text-slate-200'
                      }`}
                    >
                      {tg.label}
                    </span>
                  ))}
                  {!sec.audited && (
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300">
                      Sin auditar
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-x-3 gap-y-1 text-[10.5px] pt-1">
                  {(Object.keys(TRAIT_LABELS) as (keyof Secretary['traits'])[]).map((k) => (
                    <div key={k} className="flex justify-between text-slate-300">
                      <span>{TRAIT_LABELS[k]}</span>
                      <strong className="text-white tabular-nums">
                        {shown[k]}{sec.audited ? '' : '?'}
                      </strong>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap gap-1.5 pt-1">
                  {!sec.audited && (
                    <button
                      onClick={() => onAuditSecretary(sec.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#1b2433] hover:bg-slate-800 border border-slate-500/25 text-[11px] font-bold text-amber-200"
                    >
                      🔍 Auditar ({formatMoney(32, state.currency, usdRate)})
                    </button>
                  )}
                  <button
                    onClick={() => onRotateSecretary(sec.id)}
                    className="px-2.5 py-1 rounded-lg bg-[#1b2433] hover:bg-slate-800 border border-slate-500/25 text-[11px] font-bold text-slate-200"
                  >
                    🔄 Mover área
                  </button>
                  <button
                    onClick={() => openReplace(sec)}
                    className="px-2.5 py-1 rounded-lg bg-rose-950/40 hover:bg-rose-900/40 border border-rose-500/30 text-[11px] font-bold text-rose-200"
                  >
                    Reemplazar
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
