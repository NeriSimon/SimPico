import React, { useState } from 'react';
import { GameState } from '../types/game';
import {
  AD_CAMPAIGNS,
  INSPECTION_OPS,
  ORDINANCES,
  PROVINCE_REQUESTS,
  PUBLIC_WORKS,
} from '../data/catalogs';
import { PICO_SCHOOLS } from '../data/generalPico';
import { calcCouncilVotes, calcOverallRoadStats } from '../engine/simulation';
import { formatMoney } from '../engine/format';
import { X } from 'lucide-react';

interface ActionsPanelProps {
  state: GameState;
  usdRate: number;
  onClose: () => void;
  onLaunchWork: (defId: string, barrioId: string, schoolName?: string) => void;
  onStartPlaceWork: (defId: string, barrioId: string, schoolName?: string) => void;
  onSendProvinceRequest: (defId: string, barrioId: string) => void;
  onLaunchInspection: (defId: string, barrioId: string) => void;
  onHoldRally: (barrioId: string) => void;
  onRunAdCampaign: (campaignId: string) => void;
  onSubmitOrdinance: (defId: string) => void;
}

export const ActionsPanel: React.FC<ActionsPanelProps> = ({
  state,
  usdRate,
  onClose,
  onLaunchWork,
  onStartPlaceWork,
  onSendProvinceRequest,
  onLaunchInspection,
  onHoldRally,
  onRunAdCampaign,
  onSubmitOrdinance,
}) => {
  const [sub, setSub] = useState<'obras' | 'operativos' | 'acto' | 'campana' | 'concejo'>('obras');
  const [selectedBarrioId, setSelectedBarrioId] = useState(state.barrios[0].id);
  const [selectedSchool, setSelectedSchool] = useState(PICO_SCHOOLS[0]);

  const roads = calcOverallRoadStats(state.barrios);
  const activeNormalWorks = state.works.filter((w) => w.status === 'en_curso' && !w.isFlagship).length;
  const activeProv = state.provinceRequests.filter((r) => r.status === 'en_tramite').length;
  const activeOrd = state.ordinances.filter((o) => o.status === 'en_tramite').length;

  return (
    <div className="fixed inset-x-0 bottom-[62px] z-30 flex justify-center px-2 sm:px-4 pointer-events-none">
      <div className="w-full max-w-2xl max-h-[70dvh] rounded-t-2xl sm:rounded-2xl bg-[#1b2433]/98 backdrop-blur-md border border-slate-500/30 shadow-2xl flex flex-col pointer-events-auto animate-sheet mb-0 sm:mb-2">
        <div className="px-4 py-3 border-b border-slate-500/20 flex items-center justify-between">
          <div>
            <h2 className="font-extrabold text-white text-base">🏗️ Gobernar</h2>
            <p className="text-[11px] text-slate-400">No solo apagar incendios: lo que iniciás vos.</p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        {/* Sub-pestañas */}
        <div className="shrink-0 px-3 py-2 flex gap-1.5 overflow-x-auto border-b border-slate-500/15">
          {[
            { id: 'obras', label: '🏗️ Obras' },
            { id: 'operativos', label: '🚨 Operativos' },
            { id: 'acto', label: '📣 Acto' },
            { id: 'campana', label: '📺 Campaña' },
            { id: 'concejo', label: '🏛️ Concejo' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSub(t.id as typeof sub)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition ${
                sub === t.id
                  ? 'bg-[#4fb3ff] text-slate-950'
                  : 'bg-[#26324a] text-slate-200 hover:bg-[#31415f]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Selector rápido de barrio */}
        {(sub === 'obras' || sub === 'operativos' || sub === 'acto') && (
          <div className="shrink-0 px-3 pt-2 flex items-center gap-2 text-xs min-w-0">
            <span className="text-slate-400 font-semibold shrink-0">Barrio:</span>
            <select
              value={selectedBarrioId}
              onChange={(e) => setSelectedBarrioId(e.target.value)}
              className="flex-1 min-w-0 w-full rounded-lg bg-[#111827] border border-slate-500/30 px-2.5 py-1.5 text-white font-semibold outline-none focus:border-[#4fb3ff]"
            >
              {state.barrios.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name} ({Math.round(b.approval)}% · {b.brokenRoadPct}% rotas)
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="p-3 overflow-y-auto space-y-3">
          {sub === 'obras' && (
            <>
              <div className="rounded-xl bg-[#26324a]/70 p-2.5 border border-slate-500/20 text-xs flex flex-wrap justify-between gap-2">
                <span>Obras en curso: <strong className="text-[#4fb3ff]">{activeNormalWorks}/4</strong></span>
                <span>
                  Calles: <strong className="text-emerald-300">{roads.good}% bien</strong> ·{' '}
                  <strong className="text-amber-300">{roads.cracked}% fisuras</strong> ·{' '}
                  <strong className="text-rose-300">{roads.broken}% rotas</strong>
                </span>
              </div>

              <div className="space-y-2">
                {PUBLIC_WORKS.map((w) => {
                  const locked = Boolean(w.availableAfterMonth && state.totalMonthsElapsed < w.availableAfterMonth);
                  return (
                    <div
                      key={w.id}
                      className={`rounded-xl p-3 border ${
                        w.isFlagship
                          ? 'bg-amber-950/25 border-amber-400/40'
                          : 'bg-[#26324a] border-slate-500/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="font-bold text-white text-sm flex items-center gap-1.5 flex-wrap">
                            <span>{w.emoji}</span>
                            <span>{w.name}</span>
                            {w.isFlagship && (
                              <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-400/20 text-amber-300">
                                Insignia
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-300 mt-0.5">{w.description}</p>
                          <div className="text-[10.5px] text-emerald-300 mt-1 font-semibold">{w.effectSummary}</div>
                          <div className="text-[10.5px] text-slate-400 mt-0.5">
                            {w.instant ? 'Instantánea' : `${w.days} días`}
                            {w.maintenanceMonthly > 0 ? ` · Mant. ${formatMoney(w.maintenanceMonthly, state.currency, usdRate)}/mes` : ''}
                          </div>
                          {w.schoolPicker && (
                            <select
                              value={selectedSchool}
                              onChange={(e) => setSelectedSchool(e.target.value)}
                              className="mt-2 w-full rounded-lg bg-[#111827] border border-slate-500/30 px-2 py-1 text-[11px] text-white"
                            >
                              {PICO_SCHOOLS.map((sc) => (
                                <option key={sc} value={sc}>{sc}</option>
                              ))}
                            </select>
                          )}
                        </div>
                        <div className="shrink-0 flex flex-col gap-1">
                          <button
                            disabled={locked}
                            onClick={() => onLaunchWork(w.id, selectedBarrioId, w.schoolPicker ? selectedSchool : undefined)}
                            className="px-3 py-2 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 font-extrabold text-xs text-center"
                          >
                            {locked ? `Mes ${(w.availableAfterMonth || 6) + 1}` : formatMoney(w.cost, state.currency, usdRate)}
                          </button>
                          {!locked && !w.instant && !w.schoolPicker && (
                            <button
                              onClick={() => onStartPlaceWork(w.id, selectedBarrioId)}
                              className="px-2 py-1 rounded-lg bg-[#1b2433] hover:bg-slate-800 border border-slate-500/30 text-[10px] font-bold text-sky-300"
                            >
                              📍 Ubicar en mapa
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Pedidos a Provincia y Nación */}
              <div className="pt-2 border-t border-slate-500/20 space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Pedir a Provincia y Nación ({activeProv}/2 en trámite)
                </div>
                {PROVINCE_REQUESTS.map((r) => (
                  <div key={r.id} className="rounded-xl p-3 bg-[#202b3d] border border-slate-500/20 flex items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-white text-sm">{r.emoji} {r.name}</div>
                      <div className="text-[11px] text-slate-400">{r.agency} · Respuesta {r.responseDays}d · Obra {r.buildDays}d</div>
                      <div className="text-[11px] text-slate-300">{r.description}</div>
                    </div>
                    <button
                      onClick={() => onSendProvinceRequest(r.id, selectedBarrioId)}
                      className="shrink-0 px-3 py-2 rounded-xl bg-sky-500/25 hover:bg-sky-500/40 text-sky-200 border border-sky-400/40 font-bold text-xs"
                    >
                      Pedir<br />{formatMoney(r.counterpartCost, state.currency, usdRate)}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {sub === 'operativos' && (
            <div className="space-y-2">
              <div className="text-xs text-slate-300 bg-[#26324a]/60 rounded-xl p-2.5 border border-slate-500/15">
                Inspectores disponibles: <strong className="text-[#4fb3ff]">{4 - state.inspections.length} de 4</strong>. Recaudan multas para la caja, pero bajan la aprobación en el barrio.
              </div>
              {INSPECTION_OPS.map((op) => (
                <div key={op.id} className="rounded-xl p-3 bg-[#26324a] border border-slate-500/20 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm">{op.emoji} {op.name}</div>
                    <div className="text-[11px] text-slate-300">{op.description}</div>
                    <div className="flex gap-2 mt-1 text-[10.5px] font-bold">
                      <span className="text-emerald-300">Caja ▲ +{formatMoney(op.revenue, state.currency, usdRate)}</span>
                      <span className="text-rose-300">Aprob. {op.approvalHit}</span>
                      <span className="text-slate-400">{op.days} días</span>
                    </div>
                  </div>
                  <button
                    onClick={() => onLaunchInspection(op.id, selectedBarrioId)}
                    className="shrink-0 px-3 py-2 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-xs"
                  >
                    Enviar
                  </button>
                </div>
              ))}
            </div>
          )}

          {sub === 'acto' && (
            <div className="rounded-xl p-4 bg-[#26324a] border border-slate-500/20 space-y-3">
              <div className="font-extrabold text-white text-base">📣 Acto político en el barrio</div>
              <p className="text-xs text-slate-300">
                Armás gazebos, sonido y caminata con vecinos en el barrio elegido para levantar imagen local y cercanía territorial.
              </p>
              <div className="flex items-center justify-between">
                <div className="text-xs">
                  <div className="text-emerald-300 font-bold">Aprobación barrio +4,5% · General +1,2%</div>
                  <div className="text-slate-400">Costo: {formatMoney(48, state.currency, usdRate)}</div>
                </div>
                <button
                  onClick={() => onHoldRally(selectedBarrioId)}
                  className="px-4 py-2 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-xs"
                >
                  Hacer acto
                </button>
              </div>
            </div>
          )}

          {sub === 'campana' && (
            <div className="space-y-2">
              {AD_CAMPAIGNS.map((c) => (
                <div key={c.id} className="rounded-xl p-3 bg-[#26324a] border border-slate-500/20 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-white text-sm">{c.emoji} {c.name}</div>
                    <div className="text-[11px] text-slate-300">{c.desc}</div>
                    <div className="text-[11px] text-emerald-300 font-bold mt-1">+{c.approvalGain}% aprobación general</div>
                  </div>
                  <button
                    onClick={() => onRunAdCampaign(c.id)}
                    className="shrink-0 px-3 py-2 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-xs"
                  >
                    {formatMoney(c.cost, state.currency, usdRate)}
                  </button>
                </div>
              ))}
            </div>
          )}

          {sub === 'concejo' && (
            <div className="space-y-2">
              <div className="text-xs text-slate-300 bg-[#26324a]/60 rounded-xl p-2.5 border border-slate-500/15">
                Proyectos en trámite: <strong className="text-[#4fb3ff]">{activeOrd}/2</strong> · Mayoría necesaria: <strong>7 de 12 votos</strong>.
              </div>
              {ORDINANCES.map((o) => {
                const vote = calcCouncilVotes(state, o.baseVoteDifficulty);
                const approved = state.approvedOrdinanceIds.includes(o.id) && o.isRevenue;
                return (
                  <div key={o.id} className="rounded-xl p-3 bg-[#26324a] border border-slate-500/20 flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-white text-sm">{o.emoji} {o.name}</div>
                      <div className="text-[11px] text-slate-300 mt-0.5">{o.description}</div>
                      <div className="flex flex-wrap gap-2 mt-1.5 text-[10.5px] font-bold">
                        <span className={vote.yes >= 7 ? 'text-emerald-300' : 'text-rose-300'}>
                          Votos hoy: {vote.yes}/12
                        </span>
                        <span className="text-slate-400">{o.days} días</span>
                        {o.monthlyRevenue > 0 && (
                          <span className="text-emerald-300">+{formatMoney(o.monthlyRevenue, state.currency, usdRate)}/mes</span>
                        )}
                      </div>
                    </div>
                    <button
                      disabled={approved}
                      onClick={() => onSubmitOrdinance(o.id)}
                      className="shrink-0 px-3 py-2 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 disabled:bg-emerald-900/50 disabled:text-emerald-300 text-slate-950 font-extrabold text-xs"
                    >
                      {approved ? 'Vigente' : 'Enviar'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
