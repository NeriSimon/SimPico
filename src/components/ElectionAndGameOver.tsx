import React, { useState } from 'react';
import { ElectionResult, GameOverState } from '../types/game';
import { MANDATE2_PROJECTS } from '../data/originsAndPromises';
import { formatMoney, formatPct } from '../engine/format';
import { AvatarSvg } from './AvatarSvg';
import { Check } from 'lucide-react';

export const ElectionModal: React.FC<{
  result: ElectionResult;
  onContinue: () => void;
  onReelect: (projects: string[]) => void;
}> = ({ result, onContinue, onReelect }) => {
  const [step, setStep] = useState<'result' | 'm2_projects'>('result');
  const [picked, setPicked] = useState<string[]>(['m2_urbanizar', 'm2_univ', 'm2_tech']);

  const toggleProject = (id: string) => {
    setPicked((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 3 ? [...prev, id] : prev
    );
  };

  if (step === 'm2_projects') {
    return (
      <div className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
        <div className="w-full max-w-xl rounded-2xl bg-[#1b2433] border border-[#4fb3ff]/50 shadow-2xl p-5 space-y-4 max-h-[88dvh] flex flex-col animate-sheet">
          <div>
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#4fb3ff]">
              Mandato {result.mandateNumber + 1}° · General Pico
            </div>
            <h2 className="text-xl font-black text-white mt-0.5">
              Elegí 3 grandes proyectos para este mandato
            </h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Arranca una nueva etapa con metas más altas y nueva amenaza: <strong>🦟 Dengue</strong>.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 gap-2 overflow-y-auto pr-1">
            {MANDATE2_PROJECTS.map((p) => {
              const active = picked.includes(p.id);
              return (
                <button
                  key={p.id}
                  onClick={() => toggleProject(p.id)}
                  className={`text-left p-2.5 rounded-xl border transition flex items-start gap-2 ${
                    active ? 'bg-[#26324a] border-[#4fb3ff]' : 'bg-[#161f2e] border-slate-500/20'
                  }`}
                >
                  <span className="text-base">{p.emoji}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-bold text-white flex justify-between gap-1">
                      <span className="truncate">{p.title}</span>
                      {active && <Check size={13} className="text-[#4fb3ff] shrink-0" />}
                    </div>
                    <div className="text-[10.5px] text-slate-300">{p.description}</div>
                  </div>
                </button>
              );
            })}
          </div>
          <button
            disabled={picked.length !== 3}
            onClick={() => onReelect(picked)}
            className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 disabled:bg-slate-600 text-slate-950 font-extrabold text-sm"
          >
            Asumir Mandato {result.mandateNumber + 1}° ({picked.length}/3) ▶
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl bg-[#1b2433] border border-[#4fb3ff]/50 shadow-2xl p-5 space-y-4 max-h-[88dvh] overflow-y-auto animate-sheet">
        <div className="text-center">
          <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#4fb3ff]">
            {result.type === 'legislativas' ? '🗳️ Elecciones legislativas' : '🗳️ Elección general de General Pico'}
          </div>
          <h2 className="text-2xl font-black text-white mt-0.5">
            {result.type === 'legislativas'
              ? result.won ? '🗳️ Ganaste las legislativas' : 'Legislativas ajustadas'
              : result.won ? `🏆 ${result.mandateNumber === 1 ? 'Primera reelección' : `Reelección ${result.mandateNumber}°`}` : 'No alcanzó esta vez'}
          </h2>
        </div>

        {/* Grilla 2x2 */}
        <div className="grid grid-cols-2 gap-2.5 text-center">
          <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/40 p-2.5">
            <div className="text-[10.5px] text-emerald-300 font-bold">Tus votos</div>
            <div className="text-2xl font-black text-white">{result.votePct}%</div>
          </div>
          <div className="rounded-xl bg-rose-950/40 border border-rose-500/40 p-2.5">
            <div className="text-[10.5px] text-rose-300 font-bold">Rubén Silva</div>
            <div className="text-2xl font-black text-white">{result.opponentPct}%</div>
          </div>
          {result.type === 'legislativas' && (
            <>
              <div className="rounded-xl bg-[#26324a] border border-slate-500/20 p-2.5">
                <div className="text-[10.5px] text-slate-300">Bancas ganadas</div>
                <div className="text-lg font-extrabold text-white">{result.seatsWon ?? 0} de 6</div>
              </div>
              <div className="rounded-xl bg-[#26324a] border border-slate-500/20 p-2.5">
                <div className="text-[10.5px] text-slate-300">Bancas propias</div>
                <div className="text-lg font-extrabold text-[#4fb3ff]">
                  {result.prevOwnSeats ?? 0} → {result.newOwnSeats ?? 0} (may. 7)
                </div>
              </div>
            </>
          )}
        </div>

        {result.type === 'general' && (
          <>
            {/* Epílogos de Tu Entorno */}
            {result.epilogues && result.epilogues.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-slate-400">
                  Qué dice cada uno
                </div>
                <div className="space-y-1.5">
                  {result.epilogues.map((ep) => (
                    <div
                      key={ep.role}
                      className={`p-2 rounded-xl border flex items-center gap-2 text-[11px] ${
                        ep.positive
                          ? 'bg-emerald-950/25 border-emerald-500/30 text-emerald-100'
                          : 'bg-rose-950/25 border-rose-500/30 text-rose-100'
                      }`}
                    >
                      <AvatarSvg id={ep.avatarId} size={28} />
                      <div className="min-w-0">
                        <div className="font-bold truncate">{ep.name} ({ep.role})</div>
                        <div className="opacity-90 leading-snug">{ep.text}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Comparativa antes vs después */}
            <div className="rounded-xl bg-[#26324a] p-3 text-xs space-y-1">
              <div className="font-extrabold uppercase tracking-wider text-[10px] text-slate-400 mb-1">Indicadores</div>
              <div className="flex justify-between"><span>Aprobación (50%)</span><strong>{result.approvalPart} pts · antes {Math.round(result.prevApproval || 55)}%</strong></div>
              <div className="flex justify-between"><span>Control político (30%)</span><strong>{result.controlPart} pts · antes {Math.round(result.prevControl || 50)}%</strong></div>
              <div className="flex justify-between"><span>Caja sana (20%)</span><strong>{result.cashPart} pts · promesas {result.promisesFulfilled}/{result.totalPromises}</strong></div>
            </div>

            {/* Desglose transparente de puntaje */}
            {result.scoreBreakdown && (
              <div className="rounded-xl bg-[#141c28] border border-amber-400/30 p-3 text-xs space-y-1">
                <div className="flex justify-between items-center font-black text-amber-300 text-sm pb-1 border-b border-slate-500/20">
                  <span>⭐ Puntaje: {(result.totalScore || 0).toLocaleString('es-AR')}</span>
                  {result.isRecord && <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-400 text-slate-950">¡Récord!</span>}
                </div>
                {result.scoreBreakdown.map((item) => (
                  <div key={item.label} className="flex justify-between text-[11px] text-slate-300">
                    <span>{item.label}</span>
                    <strong className={item.points >= 0 ? 'text-emerald-300' : 'text-rose-300'}>
                      {item.points >= 0 ? '+' : ''}{item.points.toLocaleString('es-AR')}
                    </strong>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {result.type === 'legislativas' ? (
          <button onClick={onContinue} className="w-full py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm">
            Seguir ▶
          </button>
        ) : result.won ? (
          <button onClick={() => setStep('m2_projects')} className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm">
            Seguir gobernando (Mandato {result.mandateNumber + 1}°) ▶
          </button>
        ) : (
          <button onClick={onContinue} className="w-full py-2.5 rounded-xl bg-rose-500 text-white font-extrabold text-sm">
            Ver balance final
          </button>
        )}
      </div>
    </div>
  );
};

export const GameOverModal: React.FC<{
  gameOver: GameOverState;
  currency: 'ARS' | 'USD';
  usdRate: number;
  onRestart: () => void;
}> = ({ gameOver, currency, usdRate, onRestart }) => (
  <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
    <div className="w-full max-w-md rounded-2xl bg-[#1b2433] border-2 border-red-500/60 shadow-2xl p-6 text-center space-y-4 animate-sheet">
      <div className="text-xs font-extrabold uppercase tracking-wider text-red-400">Fin de la gestión</div>
      <h2 className="text-2xl font-black text-white">{gameOver.title}</h2>
      <p className="text-sm text-slate-300 leading-relaxed">{gameOver.description}</p>
      <div className="grid grid-cols-3 gap-2 text-xs bg-[#26324a] rounded-xl p-3">
        <div>
          <div className="text-slate-400">Aprobación</div>
          <div className="font-bold text-white">{formatPct(gameOver.finalApproval, 1)}</div>
        </div>
        <div>
          <div className="text-slate-400">Control</div>
          <div className="font-bold text-white">{formatPct(gameOver.finalControl, 1)}</div>
        </div>
        <div>
          <div className="text-slate-400">Caja</div>
          <div className="font-bold text-white">{formatMoney(gameOver.finalCash, currency, usdRate)}</div>
        </div>
      </div>
      <div className="text-amber-300 font-extrabold text-sm">
        Puntaje final: {gameOver.score.toLocaleString('es-AR')} pts
      </div>
      <button onClick={onRestart} className="w-full py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm">
        Volver a intentar
      </button>
    </div>
  </div>
);
