import React, { useState } from 'react';
import { Claim, EnvironmentActor, Secretary } from '../types/game';
import { formatMoney } from '../engine/format';
import { getSecretaryManagementScore } from '../engine/simulation';
import { X, ChevronDown, ChevronUp } from 'lucide-react';

interface ClaimCardModalProps {
  claim: Claim;
  secretary: Secretary;
  environment: EnvironmentActor[];
  currency: 'ARS' | 'USD';
  usdRate: number;
  onClose: () => void;
  onChooseOption: (optionId: string) => void;
  onDelegate: () => void;
  onSnooze: () => void;
}

export const ClaimCardModal: React.FC<ClaimCardModalProps> = ({
  claim,
  secretary,
  environment,
  currency,
  usdRate,
  onClose,
  onChooseOption,
  onDelegate,
  onSnooze,
}) => {
  const [expanded, setExpanded] = useState(false);
  const mgmt = getSecretaryManagementScore(secretary);

  const badgeClass =
    claim.isEmergency || claim.urgency === 'emergencia'
      ? 'bg-red-500/20 text-red-300 border-red-500/40'
      : claim.urgency === 'critico'
        ? 'bg-orange-500/20 text-orange-300 border-orange-500/40'
        : claim.urgency === 'amarillo'
          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
          : 'bg-sky-500/20 text-sky-300 border-sky-500/40';

  const badgeText =
    claim.isEmergency || claim.urgency === 'emergencia'
      ? '⚠️ Emergencia'
      : claim.urgency === 'critico'
        ? 'Crítico · ya te cuesta'
        : claim.urgency === 'amarillo'
          ? 'Urgente · ya te cuesta'
          : 'Reciente · en plazo';

  return (
    <div className="fixed inset-0 z-40 flex items-end sm:items-center justify-center p-2 sm:p-4 bg-black/50 backdrop-blur-[2px]">
      <div className="w-full max-w-lg rounded-2xl bg-[#1b2433] border border-slate-500/30 shadow-2xl overflow-hidden animate-sheet">
        <div className="p-4 border-b border-slate-500/15 flex items-start justify-between gap-2 bg-[#202b3d]">
          <div className="flex items-start gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#26324a] flex items-center justify-center text-2xl shrink-0 border border-slate-500/20">
              {claim.icon}
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeClass}`}>
                  {badgeText}
                </span>
                {claim.isQuarterlyDecision && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-200 border border-purple-400/40">
                    ⚖️ Decisión del trimestre
                  </span>
                )}
                {claim.isStoryArc && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/40">
                    📖 Arco narrativo
                  </span>
                )}
                <span className="text-[11px] text-slate-400">📍 {claim.streetHint}</span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold text-white leading-tight mt-1">
                {claim.title}
              </h3>
            </div>
          </div>
          <button onClick={onClose} className="p-1 text-slate-400 hover:text-white rounded-lg">
            <X size={18} />
          </button>
        </div>

        <div className="p-4 space-y-3 max-h-[68vh] overflow-y-auto">
          <p className="text-sm text-slate-200 leading-relaxed">{claim.summary}</p>
          <button
            onClick={() => setExpanded((v) => !v)}
            className="text-xs font-semibold text-[#4fb3ff] flex items-center gap-1"
          >
            {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            {expanded ? 'ocultar detalle' : 'ver más'}
          </button>
          {expanded && (
            <div className="rounded-xl bg-[#111827]/70 p-3 text-xs text-slate-300 border border-slate-500/15">
              {claim.detail}
            </div>
          )}

          {/* Debate interno "QUÉ TE DICEN" estilo MuniSim */}
          {claim.debate && claim.debate.length > 0 && (
            <div className="rounded-xl bg-[#141c28] border border-slate-500/25 p-2.5 space-y-1.5">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
                🗣️ Qué te dicen
              </div>
              {claim.debate.map((d) => {
                const actor = environment.find((a) => a.id === d.actorId);
                return (
                  <div key={d.actorId} className="text-[11.5px] leading-snug text-slate-200">
                    <strong className="text-[#4fb3ff]">{actor?.name || d.actorId}:</strong>{' '}
                    <span className="italic">"{d.quote}"</span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Opciones directas */}
          <div className="space-y-2 pt-1">
            {claim.options.map((opt) => {
              const sidedActor = opt.sidedWith ? environment.find((a) => a.id === opt.sidedWith) : null;
              return (
                <button
                  key={opt.id}
                  onClick={() => onChooseOption(opt.id)}
                  className="w-full text-left p-3 rounded-xl bg-[#26324a] hover:bg-[#31415f] border border-slate-500/25 hover:border-[#4fb3ff]/60 transition"
                >
                  <div className="font-bold text-white text-sm">{opt.label}</div>
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {opt.cost !== 0 && (
                      <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                        opt.cost > 0 ? 'bg-rose-500/20 text-rose-300' : 'bg-emerald-500/20 text-emerald-300'
                      }`}>
                        Caja {opt.cost > 0 ? `−${formatMoney(opt.cost, currency, usdRate)}` : `+${formatMoney(-opt.cost, currency, usdRate)}`}
                      </span>
                    )}
                    {opt.fixedMonthlyCost ? (
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-red-500/25 text-red-200 border border-red-400/40">
                        Gasto fijo −{formatMoney(opt.fixedMonthlyCost, currency, usdRate)}/mes
                      </span>
                    ) : null}
                    <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded-full ${
                      opt.approvalDelta >= 0 ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                    }`}>
                      Aprob. {opt.approvalDelta >= 0 ? '▲' : '▼'} {opt.approvalDelta >= 0 ? '+' : ''}{opt.approvalDelta.toFixed(1)}
                    </span>
                    {opt.controlDelta ? (
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300">
                        Control {opt.controlDelta > 0 ? '+' : ''}{opt.controlDelta}
                      </span>
                    ) : null}
                    {opt.scandalRisk && (
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-orange-500/25 text-orange-200">
                        ⚠️ Riesgo de escándalo
                      </span>
                    )}
                    {sidedActor && (
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-indigo-500/25 text-indigo-200">
                        🗣️ {sidedActor.name.split(' ')[0]}
                      </span>
                    )}
                    {opt.futureBonus && !opt.fixedMonthlyCost && !opt.scandalRisk && (
                      <span className="text-[10.5px] font-bold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300">
                        {opt.futureBonus}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}

            {/* Delegar y Cajonear */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                onClick={onDelegate}
                className="p-2.5 rounded-xl bg-[#161f2e] hover:bg-[#26324a] border border-slate-500/25 text-left transition"
              >
                <div className="text-xs font-bold text-slate-100">👔 Delegar</div>
                <div className="text-[10.5px] text-slate-400 truncate">
                  {secretary.name} · Gestión {mgmt}
                  {secretary.openClaims >= 3 ? ' · ⚠️ Cargado' : ''}
                </div>
              </button>
              {claim.snoozed ? (
                <div className="p-2.5 rounded-xl bg-amber-950/35 border border-amber-500/35 text-left flex items-center">
                  <div className="text-[10.5px] font-bold text-amber-200 leading-tight">
                    🗄️ Cajoneado: sigue escalando mientras no lo resuelvas.
                  </div>
                </div>
              ) : (
                <button
                  onClick={onSnooze}
                  className="p-2.5 rounded-xl bg-[#161f2e] hover:bg-rose-950/40 border border-slate-500/25 text-left transition"
                >
                  <div className="text-xs font-bold text-amber-200">🗄️ Cajonear</div>
                  <div className="text-[10.5px] text-slate-400">
                    {claim.area === 'social' ? 'Control ▼▼' : claim.area === 'hacienda' ? 'Aprob. ▼▼ · Control ▼▼' : 'Aprob. ▼▼'} · +3d · Puede escalar
                  </div>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
