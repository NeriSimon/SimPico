import React, { useState } from 'react';
import { CouncilMember, GameState, Referente } from '../types/game';
import { ORIGIN_MAP } from '../data/originsAndPromises';
import { calcCouncilVotes } from '../engine/simulation';
import { formatMoney } from '../engine/format';
import { AvatarSvg } from './AvatarSvg';
import { X } from 'lucide-react';

interface RoscaPanelProps {
  state: GameState;
  usdRate: number;
  onClose: () => void;
  onDealCouncil: (id: string, kind: 'obra' | 'cargo' | 'favor') => void;
  onDealReferente: (id: string, kind: 'mate' | 'comedor' | 'puestos') => void;
  onOppositionAction: (kind: 'negociar' | 'confrontar') => void;
  onBuyMediaAd: () => void;
}

export const RoscaPanel: React.FC<RoscaPanelProps> = ({
  state,
  usdRate,
  onClose,
  onDealCouncil,
  onDealReferente,
  onOppositionAction,
  onBuyMediaAd,
}) => {
  const [sub, setSub] = useState<'concejo' | 'referentes' | 'oposicion' | 'medios' | 'favores'>('concejo');
  const [activeCon, setActiveCon] = useState<CouncilMember | null>(null);
  const [activeRef, setActiveRef] = useState<Referente | null>(null);

  const vote = calcCouncilVotes(state, 0);
  const origin = ORIGIN_MAP[state.originId];

  const blocks = {
    oficialismo: state.council.filter((c) => c.block === 'oficialismo'),
    aliados: state.council.filter((c) => c.block === 'aliados'),
    vecinalistas: state.council.filter((c) => c.block === 'vecinalistas'),
    oposicion: state.council.filter((c) => c.block === 'oposicion'),
  };

  return (
    <div className="fixed inset-x-0 bottom-[62px] z-30 flex justify-center px-2 sm:px-4 pointer-events-none">
      <div className="w-full max-w-2xl max-h-[70dvh] rounded-t-2xl sm:rounded-2xl bg-[#1b2433]/98 backdrop-blur-md border border-slate-500/30 shadow-2xl flex flex-col pointer-events-auto animate-sheet mb-0 sm:mb-2">
        <div className="px-4 py-3 border-b border-slate-500/20 flex items-center justify-between">
          <div>
            <h2 className="font-extrabold text-white text-base">🤝 La rosca</h2>
            <p className="text-[11px] text-slate-400">
              Concejo Deliberante: <strong className={vote.yes >= 7 ? 'text-emerald-300' : 'text-rose-300'}>{vote.yes}/12</strong> (mayoría: 7)
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
            <X size={18} />
          </button>
        </div>

        {/* Nación y Provincia */}
        <div className="px-3 pt-2 flex flex-wrap gap-1.5 text-[10.5px]">
          <span className="px-2 py-1 rounded-lg bg-[#26324a] border border-slate-500/20">
            🇦🇷 Nación ({origin.nationParty}):{' '}
            <strong className={origin.nationAffinity === 'aliado' ? 'text-emerald-300' : origin.nationAffinity === 'neutral' ? 'text-amber-300' : 'text-rose-300'}>
              {origin.nationAffinity}
            </strong>
          </span>
          <span className="px-2 py-1 rounded-lg bg-[#26324a] border border-slate-500/20">
            🏛️ La Pampa ({origin.provinceParty}):{' '}
            <strong className={origin.provinceAffinity === 'aliado' ? 'text-emerald-300' : origin.provinceAffinity === 'neutral' ? 'text-amber-300' : 'text-rose-300'}>
              {origin.provinceAffinity}
            </strong>
          </span>
        </div>

        <div className="shrink-0 px-3 py-2 flex gap-1.5 overflow-x-auto border-b border-slate-500/15">
          {[
            { id: 'concejo', label: '🏛️ Concejo' },
            { id: 'referentes', label: '🧉 Referentes' },
            { id: 'oposicion', label: '😈 Oposición' },
            { id: 'medios', label: '📺 Medios' },
            { id: 'favores', label: `📒 Favores (${state.favors.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setSub(t.id as typeof sub)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap ${
                sub === t.id ? 'bg-[#4fb3ff] text-slate-950' : 'bg-[#26324a] text-slate-200'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-3 overflow-y-auto space-y-2.5">
          {sub === 'concejo' && (
            <>
              <div className="grid grid-cols-4 gap-1.5 text-center text-[10.5px]">
                <div className="rounded-lg bg-sky-500/15 border border-sky-500/30 p-1.5">
                  <div className="font-bold text-sky-300">Oficialismo</div>
                  <div className="text-white font-extrabold">{blocks.oficialismo.length}</div>
                </div>
                <div className="rounded-lg bg-emerald-500/15 border border-emerald-500/30 p-1.5">
                  <div className="font-bold text-emerald-300">Aliados</div>
                  <div className="text-white font-extrabold">{blocks.aliados.length}</div>
                </div>
                <div className="rounded-lg bg-amber-500/15 border border-amber-500/30 p-1.5">
                  <div className="font-bold text-amber-300">Vecinales</div>
                  <div className="text-white font-extrabold">{blocks.vecinalistas.length}</div>
                </div>
                <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-1.5">
                  <div className="font-bold text-rose-300">Oposición</div>
                  <div className="text-white font-extrabold">{blocks.oposicion.length}</div>
                </div>
              </div>

              {activeCon && (
                <div className="rounded-xl bg-[#202b3d] border border-[#4fb3ff]/50 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="font-bold text-white text-sm">Negociar con {activeCon.name}</div>
                    <button onClick={() => setActiveCon(null)} className="text-slate-400 hover:text-white">✕</button>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-1.5 text-xs">
                    <button
                      onClick={() => { onDealCouncil(activeCon.id, 'obra'); setActiveCon(null); }}
                      className="p-2 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-left border border-slate-500/20"
                    >
                      <div className="font-bold text-white">🏗️ Obra en su barrio</div>
                      <div className="text-[10.5px] text-emerald-300">+22 lealtad · {formatMoney(65, state.currency, usdRate)}</div>
                    </button>
                    <button
                      onClick={() => { onDealCouncil(activeCon.id, 'cargo'); setActiveCon(null); }}
                      className="p-2 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-left border border-slate-500/20"
                    >
                      <div className="font-bold text-white">💼 Cargo familiar</div>
                      <div className="text-[10.5px] text-amber-300">+26 lealtad · Deuda</div>
                    </button>
                    <button
                      onClick={() => { onDealCouncil(activeCon.id, 'favor'); setActiveCon(null); }}
                      className="p-2 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-left border border-slate-500/20"
                    >
                      <div className="font-bold text-white">🤝 "Te debo una"</div>
                      <div className="text-[10.5px] text-sky-300">+16 lealtad · Gratis</div>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-1.5">
                {state.council.map((c) => {
                  const votesYes = vote.votingYesIds.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      onClick={() => setActiveCon(c)}
                      className="text-left p-2.5 rounded-xl bg-[#26324a] hover:bg-[#31415f] border border-slate-500/20 flex items-center gap-2.5"
                    >
                      <AvatarSvg id={c.avatarId} size={34} />
                      <div className="flex-1 min-w-0">
                        <div className="font-bold text-white text-xs truncate">{c.name}</div>
                        <div className="text-[10px] text-slate-400">
                          {c.block === 'oficialismo' ? 'Oficialismo' : c.block === 'aliados' ? 'Aliados' : c.block === 'vecinalistas' ? 'Vecinalistas' : 'Oposición'} · {c.barrioName}
                        </div>
                        <div className="text-[10px] font-semibold mt-0.5 flex justify-between">
                          <span className={votesYes ? 'text-emerald-300' : 'text-rose-300'}>
                            {votesYes ? '✋ te vota' : '✖️ en contra'}
                          </span>
                          <span className="text-slate-300">Lealtad {c.loyalty}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {sub === 'referentes' && (
            <div className="space-y-2">
              {activeRef && (
                <div className="rounded-xl bg-[#202b3d] border border-[#4fb3ff]/50 p-3 space-y-2">
                  <div className="flex justify-between items-center">
                    <div className="font-bold text-white text-sm">{activeRef.name} ({activeRef.barrioName})</div>
                    <button onClick={() => setActiveRef(null)} className="text-slate-400 hover:text-white">✕</button>
                  </div>
                  <div className="grid sm:grid-cols-3 gap-1.5 text-xs">
                    <button
                      onClick={() => { onDealReferente(activeRef.id, 'mate'); setActiveRef(null); }}
                      className="p-2 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-left"
                    >
                      <div className="font-bold text-white">🧉 Ir a tomar mate</div>
                      <div className="text-[10.5px] text-emerald-300">Gratis · +6 lealtad</div>
                    </button>
                    <button
                      onClick={() => { onDealReferente(activeRef.id, 'comedor'); setActiveRef(null); }}
                      className="p-2 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-left"
                    >
                      <div className="font-bold text-white">💵 Plata para comedor</div>
                      <div className="text-[10.5px] text-emerald-300">+14 lealtad · {formatMoney(22, state.currency, usdRate)}</div>
                    </button>
                    <button
                      onClick={() => { onDealReferente(activeRef.id, 'puestos'); setActiveRef(null); }}
                      className="p-2 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-left"
                    >
                      <div className="font-bold text-white">🪪 Puestos en la Muni</div>
                      <div className="text-[10.5px] text-amber-300">+22 lealtad · Deuda</div>
                    </button>
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-2 gap-1.5">
                {state.referentes.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => setActiveRef(r)}
                    className="text-left p-2.5 rounded-xl bg-[#26324a] hover:bg-[#31415f] border border-slate-500/20 flex items-center gap-2.5"
                  >
                    <AvatarSvg id={r.avatarId} size={34} />
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-white text-xs truncate">{r.name}</div>
                      <div className="text-[10px] text-slate-400">{r.barrioName}</div>
                      <div className="text-[10px] font-semibold flex justify-between mt-0.5">
                        <span className={r.mobilizes ? 'text-emerald-300' : 'text-slate-400'}>
                          {r.mobilizes ? 'Te moviliza gente' : 'Tranquilo'}
                        </span>
                        <span className="text-slate-200">Lealtad {r.loyalty}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {sub === 'oposicion' && (
            <div className="rounded-xl p-4 bg-[#26324a] border border-slate-500/20 space-y-3">
              <div className="flex items-center justify-between">
                <div>
                  <div className="font-extrabold text-white text-base">😈 Rubén Silva — Oposición</div>
                  <div className="text-xs text-slate-300">Fuerza opositora actual: <strong className="text-rose-300">{state.oppositionStrength}/100</strong></div>
                </div>
              </div>
              <div className="h-2 rounded-full bg-slate-900 overflow-hidden">
                <div className="h-full bg-rose-500" style={{ width: `${state.oppositionStrength}%` }} />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onOppositionAction('negociar')}
                  className="p-3 rounded-xl bg-[#1b2433] hover:bg-slate-800 border border-slate-500/25 text-left"
                >
                  <div className="font-bold text-white text-sm">☕ Negociar</div>
                  <div className="text-[11px] text-slate-300">Fuerza −10 · Control −3</div>
                </button>
                <button
                  onClick={() => onOppositionAction('confrontar')}
                  className="p-3 rounded-xl bg-rose-950/40 hover:bg-rose-900/40 border border-rose-500/35 text-left"
                >
                  <div className="font-bold text-rose-200 text-sm">🥊 Confrontar</div>
                  <div className="text-[11px] text-slate-300">Según tu aprobación actual</div>
                </button>
              </div>
            </div>
          )}

          {sub === 'medios' && (
            <div className="rounded-xl p-4 bg-[#26324a] border border-slate-500/20 space-y-3">
              <div className="font-extrabold text-white text-base">📺 Pauta en medios de General Pico</div>
              <p className="text-xs text-slate-300">
                Pauta publicitaria en portales, radios y El Farol de Pico. Suma +2% de aprobación y le quita aire a la oposición.
              </p>
              <button
                onClick={onBuyMediaAd}
                className="px-4 py-2 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-xs"
              >
                📣 Comprar pauta ({formatMoney(52, state.currency, usdRate)})
              </button>
            </div>
          )}

          {sub === 'favores' && (
            <div className="space-y-1.5">
              {state.favors.length === 0 ? (
                <div className="text-xs text-slate-400 p-4 text-center bg-[#26324a]/50 rounded-xl">
                  No debés ningún favor político. ¡Mantené las manos limpias!
                </div>
              ) : (
                state.favors.map((f) => (
                  <div key={f.id} className="rounded-xl p-3 bg-[#26324a] border border-amber-500/30 text-xs">
                    <div className="font-bold text-amber-200">Para: {f.to}</div>
                    <div className="text-slate-300">{f.description}</div>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
