import React, { useState } from 'react';
import { Barrio, GameState } from '../types/game';
import { CAMPAIGN_PROMISES } from '../data/originsAndPromises';
import { APP_VERSION } from '../version';
import { evaluatePromiseStatus, calcCouncilVotes, calcBudgetProjection } from '../engine/simulation';
import { formatMoney, formatPct } from '../engine/format';
import { AvatarSvg } from './AvatarSvg';
import { X } from 'lucide-react';

interface ModalShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
}

export const ModalShell: React.FC<ModalShellProps> = ({ title, subtitle, onClose, children }) => (
  <div className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px] flex items-center justify-center p-3">
    <div className="w-full max-w-lg max-h-[82vh] rounded-2xl bg-[#1b2433] border border-slate-500/30 shadow-2xl flex flex-col animate-sheet overflow-hidden">
      <div className="px-4 py-3 bg-[#202b3d] border-b border-slate-500/20 flex items-center justify-between gap-2">
        <div>
          <h3 className="font-extrabold text-white text-base">{title}</h3>
          {subtitle && <div className="text-[11px] text-slate-400">{subtitle}</div>}
        </div>
        <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
          <X size={18} />
        </button>
      </div>
      <div className="p-4 overflow-y-auto space-y-3">{children}</div>
    </div>
  </div>
);

export const BarrioTourModal: React.FC<{
  state: GameState;
  barrio: Barrio;
  onClose: () => void;
  onSelectBarrioId: (id: string) => void;
  onQuickWork: (defId: string, barrioId: string) => void;
}> = ({ state, barrio, onClose, onSelectBarrioId, onQuickWork }) => {
  const ref = state.referentes.find((r) => r.barrioId === barrio.id);
  const openHere = state.claims.filter((c) => c.barrioId === barrio.id).length;

  return (
    <ModalShell
      title={`RECORRIDA POR ${barrio.name.toUpperCase()}`}
      subtitle={`${barrio.population.toLocaleString('es-AR')} hab. · Zona ${barrio.zone}`}
      onClose={onClose}
    >
      <div className="flex gap-1 overflow-x-auto pb-1">
        {state.barrios.map((b) => (
          <button
            key={b.id}
            onClick={() => onSelectBarrioId(b.id)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap ${
              b.id === barrio.id ? 'bg-[#4fb3ff] text-slate-950' : 'bg-[#26324a] text-slate-300'
            }`}
          >
            {b.name}
          </button>
        ))}
      </div>

      <p className="text-xs text-slate-300">{barrio.shortDesc}</p>

      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="rounded-xl bg-[#26324a] p-2">
          <div className="text-[10px] text-slate-400">Aprobación</div>
          <div className={`font-extrabold text-base ${barrio.approval >= 60 ? 'text-emerald-300' : 'text-amber-300'}`}>
            {Math.round(barrio.approval)}%
          </div>
        </div>
        <div className="rounded-xl bg-[#26324a] p-2">
          <div className="text-[10px] text-slate-400">Alumbrado LED</div>
          <div className="font-extrabold text-base text-yellow-300">{Math.round(barrio.lightingPct)}%</div>
        </div>
        <div className="rounded-xl bg-[#26324a] p-2">
          <div className="text-[10px] text-slate-400">Reclamos</div>
          <div className="font-extrabold text-base text-white">{openHere}</div>
        </div>
      </div>

      <div className="rounded-xl bg-[#202b3d] p-3 text-xs space-y-1">
        <div className="font-bold text-slate-200">Estado de calles ({barrio.totalBlocks} cuadras)</div>
        <div className="text-slate-300">
          <span className="text-emerald-300 font-bold">{barrio.goodRoadPct}% bien</span> ·{' '}
          <span className="text-amber-300 font-bold">{barrio.crackedRoadPct}% fisuras</span> ·{' '}
          <span className="text-rose-300 font-bold">{barrio.brokenRoadPct}% rotas</span>
        </div>
        {ref && (
          <div className="text-slate-400 pt-1">
            Referente barrial: <strong className="text-white">{ref.name}</strong> (Lealtad {ref.loyalty})
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">Qué dicen los vecinos</div>
        {barrio.neighborQuotes.map((q) => (
          <div key={q} className="rounded-xl bg-[#26324a]/80 p-2.5 text-xs italic text-slate-200 border-l-2 border-[#4fb3ff]">
            "{q}"
          </div>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-1.5 pt-1 text-[11px] font-bold">
        <button onClick={() => onQuickWork('bacheo', barrio.id)} className="py-2 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-white">🕳️ Bacheo</button>
        <button onClick={() => onQuickWork('led', barrio.id)} className="py-2 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-yellow-200">💡 LED</button>
        <button onClick={() => onQuickWork('postes_luz', barrio.id)} className="py-2 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-sky-200">🔦 Postes</button>
      </div>
    </ModalShell>
  );
};

export const ThreatModal: React.FC<{
  state: GameState;
  usdRate: number;
  onClose: () => void;
  onCampaign: () => void;
  onGoToPlant: () => void;
}> = ({ state, usdRate, onClose, onCampaign, onGoToPlant }) => (
  <ModalShell
    title={`🗑️ ${state.threat.name}`}
    subtitle="La amenaza estructural del mandato"
    onClose={onClose}
  >
    <div className="space-y-2">
      <div className="flex justify-between text-xs font-bold">
        <span className="text-slate-300">Nivel actual</span>
        <span className={state.threat.level >= 70 ? 'text-red-400' : 'text-amber-300'}>
          {state.threat.level} / 100
        </span>
      </div>
      <div className="h-3 rounded-full bg-slate-900 overflow-hidden">
        <div
          className={`h-full transition-all ${state.threat.level >= 70 ? 'bg-red-500' : state.threat.level >= 40 ? 'bg-amber-400' : 'bg-emerald-400'}`}
          style={{ width: `${state.threat.level}%` }}
        />
      </div>
      <p className="text-xs text-slate-300">
        Se define antes del mes {state.threat.deadlineMonth}. Debajo de 40 está controlada; en 70 o más genera desastre ambiental y golpe fuerte de imagen.
      </p>
    </div>

    <div className="space-y-2 pt-2">
      <button
        onClick={onCampaign}
        className="w-full p-3 rounded-xl bg-[#26324a] hover:bg-[#31415f] text-left border border-slate-500/20"
      >
        <div className="font-bold text-white text-sm">♻️ Campaña de separación en origen</div>
        <div className="text-xs text-emerald-300">Nivel −7 · Costo {formatMoney(72, state.currency, usdRate)}</div>
      </button>
      <button
        onClick={onGoToPlant}
        className="w-full p-3 rounded-xl bg-amber-950/35 hover:bg-amber-900/40 text-left border border-amber-400/40"
      >
        <div className="font-bold text-amber-200 text-sm">♻️ Terminar Planta de separación y reciclaje</div>
        <div className="text-xs text-slate-300">Obra insignia (disponible desde el mes 7) · Nivel −40</div>
      </button>
    </div>
  </ModalShell>
);

export const GoalsAndRulesModal: React.FC<{
  state: GameState;
  usdRate: number;
  onClose: () => void;
}> = ({ state, usdRate, onClose }) => {
  const [tab, setTab] = useState<'metas' | 'reglas'>('metas');
  const curGoal = state.goals[state.currentGoalIndex];
  const monthsLeft = Math.max(0, state.maxMonths - state.totalMonthsElapsed);
  const midtermMonth = Math.floor(state.maxMonths / 2);

  return (
    <ModalShell title="🗳️ Metas, Promesas y Reglas" onClose={onClose}>
      <div className="flex gap-1.5">
        <button
          onClick={() => setTab('metas')}
          className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${tab === 'metas' ? 'bg-[#4fb3ff] text-slate-950' : 'bg-[#26324a] text-slate-200'}`}
        >
          Metas y Promesas
        </button>
        <button
          onClick={() => setTab('reglas')}
          className={`flex-1 py-1.5 rounded-lg text-xs font-bold ${tab === 'reglas' ? 'bg-[#4fb3ff] text-slate-950' : 'bg-[#26324a] text-slate-200'}`}
        >
          📜 Reglas del mandato
        </button>
      </div>

      {tab === 'metas' ? (
        <div className="space-y-3 text-xs">
          {curGoal && (
            <div className="rounded-xl p-3 bg-[#26324a] border border-amber-400/40 space-y-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                Meta trimestral activa
              </div>
              <div className="font-extrabold text-white text-sm">{curGoal.title}</div>
              <div className="text-slate-300">{curGoal.requirement}</div>
              <div className="text-emerald-300 font-bold">
                Premio Fondo de Fortalecimiento: {formatMoney(curGoal.rewardAmount, state.currency, usdRate)}
              </div>
            </div>
          )}

          <div className="rounded-xl p-3 bg-[#202b3d] space-y-1.5">
            <div className="font-bold text-white">Tus 3 promesas de campaña</div>
            {state.selectedPromises.map((id) => {
              const p = CAMPAIGN_PROMISES.find((x) => x.id === id);
              if (!p) return null;
              const ok = evaluatePromiseStatus(state, id);
              return (
                <div key={id} className="flex items-start justify-between gap-2 py-1 border-b border-slate-500/10 last:border-0">
                  <div>
                    <div className="font-bold text-slate-100">{p.emoji} {p.title}</div>
                    <div className="text-[11px] text-slate-400">{p.description}</div>
                  </div>
                  <span className={`font-black text-sm ${ok ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {ok ? '✔' : '✖'}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="rounded-xl p-3 bg-[#202b3d] flex justify-between items-center">
            <div>
              <div className="font-bold text-white">Encuesta hoy: {Math.round(state.approval)}% a {100 - Math.round(state.approval)}%</div>
              <div className="text-[11px] text-slate-400">
                Elección final en {monthsLeft} meses{!state.midtermDone ? ` · Legislativas en ${Math.max(0, midtermMonth - state.totalMonthsElapsed)} meses` : ''}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-2.5 text-xs text-slate-200 leading-relaxed">
          <div className="rounded-xl p-3 bg-[#26324a]">
            <div className="font-extrabold text-emerald-300 mb-1">🗳️ Cómo ganás la elección</div>
            <p>Al final del mandato (48 o 24 meses) tu resultado pondera:</p>
            <ul className="list-disc pl-4 mt-1 space-y-0.5">
              <li><strong>50% Aprobación popular</strong></li>
              <li><strong>30% Control político</strong></li>
              <li><strong>20% Caja sana</strong></li>
            </ul>
            <p className="mt-1 text-slate-400">Cumplir promesas suma votos. Podés reelegir sin límite, pero cada mandato es más exigente.</p>
          </div>
          <div className="rounded-xl p-3 bg-rose-950/35 border border-rose-500/30 space-y-1">
            <div className="font-extrabold text-rose-300 mb-1">⚠️ 4 formas de perder antes de tiempo</div>
            <div>🔥 <strong>Revuelta popular:</strong> Aprobación &lt; 15% durante 2 meses seguidos.</div>
            <div>💸 <strong>Quiebra:</strong> Deuda &gt; 50% de la caja inicial.</div>
            <div>🏦 <strong>Intervención provincial:</strong> Caja en rojo durante 3 meses seguidos.</div>
            <div>🏛️ <strong>Te voltearon en el Concejo:</strong> Control político &lt; 10%.</div>
          </div>
        </div>
      )}
    </ModalShell>
  );
};

export const AdvisorModal: React.FC<{ state: GameState; usdRate: number; onClose: () => void }> = ({
  state,
  usdRate,
  onClose,
}) => {
  const [answer, setAnswer] = useState<string>('Elegí una pregunta rápida y te paso el diagnóstico real de General Pico.');
  const vote = calcCouncilVotes(state, 0);
  const proj = calcBudgetProjection(state);
  const worst = [...state.barrios].sort((a, b) => a.approval - b.approval)[0];

  const questions = [
    {
      label: '💰 La caja',
      text: `Hoy tenemos ${formatMoney(state.cash, state.currency, usdRate)}. Al cierre del mes proyectamos ${formatMoney(proj.net, state.currency, usdRate, true)}. ${proj.net < 0 ? 'Conviene recuperar el atraso de la tasa o aprobar una ordenanza recaudatoria.' : 'Venimos ordenados.'}`,
    },
    {
      label: '🏘️ El barrio que peor está',
      text: `${worst.name} está en ${Math.round(worst.approval)}% de aprobación, con ${worst.brokenRoadPct}% de calles rotas y ${worst.lightingPct}% de luz. Mandar bacheo o LED ahí levanta rápido.`,
    },
    {
      label: '🏛️ Votos en el Concejo',
      text: `Hoy juntamos ${vote.yes} de 12 votos en el Concejo Deliberante (necesitamos 7). ${vote.yes >= 7 ? 'Alcanza para leyes básicas.' : 'Hay que negociar en Rosca antes de mandar ordenanzas.'}`,
    },
    {
      label: '🗳️ Cómo vengo para votar',
      text: `Aprobación en ${formatPct(state.approval, 1)} y control en ${formatPct(state.control, 1)}. ${state.approval >= 52 ? 'Hoy ganamos la elección.' : 'Falta sumar obras visibles y bajar reclamos críticos.'}`,
    },
    {
      label: '🚧 Qué obra conviene',
      text: `Si querés bajar la amenaza del Relleno Sanitario (${state.threat.level}/100), ahorrá para la Planta de Reciclaje. Para imagen rápida, LED y Bacheo.`,
    },
    {
      label: '📰 Qué dicen los diarios',
      text: state.lastNewspaper
        ? `El último titular de El Farol de Pico fue: "${state.lastNewspaper.headline}".`
        : 'Todavía no cerramos el primer mes; el diario sale al cierre.',
    },
  ];

  return (
    <ModalShell title="Martín Ríos — Jefe de Gabinete" subtitle="Asesoría estratégica · relación buena" onClose={onClose}>
      <div className="rounded-xl bg-[#26324a] p-3 text-xs text-slate-100 leading-relaxed border border-[#4fb3ff]/30">
        {answer}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {questions.map((q) => (
          <button
            key={q.label}
            onClick={() => setAnswer(q.text)}
            className="p-2.5 rounded-xl bg-[#202b3d] hover:bg-[#31415f] border border-slate-500/20 text-left text-xs font-bold text-slate-100"
          >
            {q.label}
          </button>
        ))}
      </div>
    </ModalShell>
  );
};

export const AchievementsModal: React.FC<{ state: GameState; onClose: () => void }> = ({ state, onClose }) => (
  <ModalShell
    title="🏆 Logros de General Pico"
    subtitle={`Puntaje total: ${state.score.toLocaleString('es-AR')} pts`}
    onClose={onClose}
  >
    <div className="space-y-1.5">
      {state.achievements.map((a) => (
        <div
          key={a.id}
          className={`p-2.5 rounded-xl border flex items-center justify-between gap-2 text-xs ${
            a.unlocked
              ? 'bg-amber-950/30 border-amber-400/50 text-amber-100'
              : 'bg-[#202b3d] border-slate-500/20 text-slate-400'
          }`}
        >
          <div>
            <div className="font-bold">{a.unlocked ? '🏅' : '🔒'} {a.title}</div>
            <div className="text-[11px] opacity-80">{a.description}</div>
          </div>
          <span className="font-extrabold shrink-0">+{a.points}</span>
        </div>
      ))}
    </div>
  </ModalShell>
);

export const EnvironmentModal: React.FC<{ state: GameState; onClose: () => void }> = ({ state, onClose }) => (
  <ModalShell title="👥 Tu entorno" subtitle="Actores clave con memoria de tus decisiones" onClose={onClose}>
    <div className="space-y-2">
      {state.environment.map((actor) => {
        const mood =
          actor.relation >= 30
            ? { t: 'Bien con vos', c: 'text-emerald-300' }
            : actor.relation <= -20
              ? { t: 'Enojado con vos', c: 'text-rose-300' }
              : { t: 'Ni fu ni fa', c: 'text-amber-300' };
        return (
          <div key={actor.id} className="rounded-xl p-3 bg-[#26324a] border border-slate-500/20 flex items-start gap-2.5">
            <AvatarSvg id={actor.avatarId} size={38} />
            <div className="flex-1 min-w-0 text-xs">
              <div className="flex justify-between gap-1">
                <span className="font-bold text-white truncate">{actor.name}</span>
                <span className={`font-bold shrink-0 ${mood.c}`}>{mood.t}</span>
              </div>
              <div className="text-[10.5px] text-[#4fb3ff]">{actor.role}</div>
              <div className="text-[11px] text-slate-300 mt-1">{actor.lastMemory}</div>
            </div>
          </div>
        );
      })}
    </div>
  </ModalShell>
);

export const MenuModal: React.FC<{
  state: GameState;
  usdRate: number;
  onClose: () => void;
  onToggleCurrency: () => void;
  onOpenTutorial: () => void;
  onSaveNow: () => void;
  onExitToStart: () => void;
}> = ({
  state,
  usdRate,
  onClose,
  onToggleCurrency,
  onOpenTutorial,
  onSaveNow,
  onExitToStart,
}) => (
  <ModalShell title={`⚙️ Menú · SimPico ${APP_VERSION}`} subtitle={`Dólar oficial ref.: $${Math.round(usdRate)} ARS`} onClose={onClose}>
    <div className="space-y-2">
      <button
        onClick={onToggleCurrency}
        className="w-full p-3 rounded-xl bg-[#26324a] hover:bg-[#31415f] text-left flex justify-between items-center text-sm font-bold text-white"
      >
        <span>💱 Moneda visible</span>
        <span className="text-[#4fb3ff]">{state.currency}</span>
      </button>
      <button
        onClick={onOpenTutorial}
        className="w-full p-3 rounded-xl bg-[#26324a] hover:bg-[#31415f] text-left text-sm font-bold text-white"
      >
        🎓 Ver el tutorial de nuevo
      </button>
      <button
        onClick={onSaveNow}
        className="w-full p-3 rounded-xl bg-[#26324a] hover:bg-[#31415f] text-left text-sm font-bold text-emerald-300"
      >
        💾 Guardar partida ahora
      </button>
      <button
        onClick={onExitToStart}
        className="w-full p-3 rounded-xl bg-rose-950/40 hover:bg-rose-900/40 border border-rose-500/30 text-left text-sm font-bold text-rose-200"
      >
        🏠 Volver a tus partidas / Nueva partida
      </button>
    </div>
    <div className="text-[11px] text-slate-400 text-center pt-2">
      SimPico {APP_VERSION} · General Pico, La Pampa · Mapa © OpenStreetMap
    </div>
  </ModalShell>
);
