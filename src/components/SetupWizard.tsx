import React, { useState } from 'react';
import {
  GameState,
  GovernmentMode,
  MandateLengthYears,
  PoliticalOriginId,
} from '../types/game';
import { CITY_INFO } from '../data/generalPico';
import { CAMPAIGN_PROMISES, ORIGIN_MAP, POLITICAL_ORIGINS } from '../data/originsAndPromises';
import { AvatarSvg, AVATAR_COUNT } from './AvatarSvg';
import { APP_VERSION } from '../version';
import { formatDateShort, formatMoney, formatPct } from '../engine/format';
import { Trash2, Play, ChevronRight, ChevronLeft, Check, MapPin } from 'lucide-react';

interface SetupWizardProps {
  saves: GameState[];
  onLoadSave: (save: GameState) => void;
  onDeleteSave: (id: string) => void;
  onStartGame: (params: {
    playerName: string;
    playerAvatarId: number;
    originId: PoliticalOriginId;
    mode: GovernmentMode;
    delegatedZone?: 'Centro' | 'Norte' | 'Sur' | 'Oeste';
    mandateYears: MandateLengthYears;
    selectedPromises: string[];
  }) => void;
}

export const SetupWizard: React.FC<SetupWizardProps> = ({
  saves,
  onLoadSave,
  onDeleteSave,
  onStartGame,
}) => {
  const [step, setStep] = useState<'welcome' | 'profile' | 'mode' | 'origin' | 'won' | 'promises'>(
    saves.length > 0 ? 'welcome' : 'profile'
  );
  const [playerName, setPlayerName] = useState('Intendente Piquense');
  const [avatarId, setAvatarId] = useState(0);
  const [mode, setMode] = useState<GovernmentMode>('intendente');
  const [delegatedZone, setDelegatedZone] = useState<'Centro' | 'Norte' | 'Sur' | 'Oeste'>('Centro');
  const [originId, setOriginId] = useState<PoliticalOriginId>('independiente');
  const [mandateYears, setMandateYears] = useState<MandateLengthYears>(4);
  const [selectedPromises, setSelectedPromises] = useState<string[]>([
    'calles_sin_pozos',
    'salita_nueva',
    'cuentas_ordenadas',
  ]);

  const origin = ORIGIN_MAP[originId];

  const togglePromise = (id: string) => {
    setSelectedPromises((prev) => {
      if (prev.includes(id)) return prev.filter((p) => p !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  return (
    <div className="fixed inset-0 z-40 bg-[#141c28] flex flex-col items-center justify-center p-3 sm:p-6 overflow-y-auto">
      {/* Header marca */}
      <div className="w-full max-w-2xl flex items-center justify-between mb-3 px-1">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-[#4fb3ff] text-slate-950 font-black flex items-center justify-center text-sm shadow">
            SP
          </div>
          <div>
            <div className="font-bold text-slate-100 leading-tight flex items-center gap-2">
              SimPico
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#26324a] text-[#4fb3ff] border border-[#4fb3ff]/30">
                {APP_VERSION}
              </span>
            </div>
            <div className="text-[11px] text-slate-400">General Pico · La Pampa</div>
          </div>
        </div>
        <div className="text-xs text-slate-400 flex items-center gap-1">
          <MapPin size={13} className="text-[#4fb3ff]" />
          {CITY_INFO.population.toLocaleString('es-AR')} hab. · {CITY_INFO.censusLabel}
        </div>
      </div>

      {/* Card principal */}
      <div className="w-full max-w-2xl rounded-2xl bg-[#1b2433] border border-slate-500/20 shadow-2xl overflow-hidden max-h-[86vh] flex flex-col">
        {step === 'welcome' && (
          <div className="p-5 sm:p-7 overflow-y-auto space-y-5">
            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                Ahora el intendente sos vos.
              </h1>
              <p className="text-sm text-slate-300 mt-1">
                Administrá General Pico sobre su mapa real calle por calle: reclamos, obras, gabinete, Concejo Deliberante (12 concejales) y elecciones.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
              {[
                { v: '100%', l: 'Mapa real OSM' },
                { v: '10', l: 'Barrios de Pico' },
                { v: '12', l: 'Concejales' },
                { v: '48', l: 'Meses mandato' },
              ].map((s) => (
                <div key={s.l} className="rounded-xl bg-[#26324a] p-2.5 border border-slate-500/15">
                  <div className="text-lg font-extrabold text-[#4fb3ff]">{s.v}</div>
                  <div className="text-[11px] text-slate-300">{s.l}</div>
                </div>
              ))}
            </div>

            {saves.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Tus partidas guardadas
                </div>
                {saves.map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-xl bg-[#26324a] p-3 border border-slate-500/20 hover:border-[#4fb3ff]/50 transition"
                  >
                    <button
                      onClick={() => onLoadSave(s)}
                      className="flex items-center gap-3 text-left flex-1 min-w-0"
                    >
                      <AvatarSvg id={s.playerAvatarId} size={40} />
                      <div className="min-w-0">
                        <div className="font-bold text-white truncate">
                          {s.playerName} · {ORIGIN_MAP[s.originId].name}
                        </div>
                        <div className="text-xs text-slate-300">
                          {formatDateShort(s.day, s.monthIndex, s.year)} · {formatPct(s.approval, 0)} aprob. · {formatMoney(s.cash, s.currency)}
                        </div>
                      </div>
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => onLoadSave(s)}
                        className="px-3 py-1.5 rounded-lg bg-[#4fb3ff] text-slate-950 font-bold text-xs flex items-center gap-1 hover:bg-sky-300"
                      >
                        <Play size={12} fill="currentColor" /> Seguir
                      </button>
                      <button
                        onClick={() => onDeleteSave(s.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-400 hover:bg-red-500/10"
                        title="Borrar partida"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => setStep('profile')}
              className="w-full py-3 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition"
            >
              Empezar una partida nueva <ChevronRight size={17} />
            </button>
          </div>
        )}

        {step === 'profile' && (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#4fb3ff]">Paso 1 de 4</div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                Bienvenido al gobierno
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                Asumís el 1 de enero de 2027 en General Pico. Cuatro años, una caja que no alcanza y barrios que reclaman. ¿Cómo te llamás?
              </p>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Tu nombre (máx. 32 caracteres)
              </label>
              <input
                type="text"
                maxLength={32}
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="Ej: Neri Simon"
                className="w-full rounded-xl bg-[#111827] border border-slate-500/30 focus:border-[#4fb3ff] outline-none px-3.5 py-2.5 text-white font-semibold"
              />
            </div>

            <div>
              <div className="text-xs font-semibold text-slate-300 mb-2">Elegí tu cara (18 avatares)</div>
              <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                {Array.from({ length: AVATAR_COUNT }).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setAvatarId(i)}
                    className={`rounded-full p-0.5 transition flex items-center justify-center ${
                      avatarId === i
                        ? 'ring-3 ring-[#4fb3ff] scale-105 bg-[#4fb3ff]/20'
                        : 'opacity-80 hover:opacity-100'
                    }`}
                  >
                    <AvatarSvg id={i} size={46} />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              {saves.length > 0 && (
                <button
                  onClick={() => setStep('welcome')}
                  className="px-4 py-2.5 rounded-xl bg-[#26324a] text-slate-200 font-semibold text-sm flex items-center gap-1"
                >
                  <ChevronLeft size={16} /> Volver
                </button>
              )}
              <button
                onClick={() => setStep('mode')}
                className="flex-1 py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-1.5"
              >
                Continuar <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}

        {step === 'mode' && (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#4fb3ff]">Paso 2 de 4</div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                ¿Qué vas a gobernar?
              </h2>
              <p className="text-sm text-slate-300 mt-1">
                General Pico, La Pampa · 67.138 hab. · 10 barrios · 12 concejales (mayoría 7).
              </p>
            </div>

            <div className="space-y-2.5">
              <button
                onClick={() => setMode('intendente')}
                className={`w-full text-left p-4 rounded-xl border transition ${
                  mode === 'intendente'
                    ? 'bg-[#26324a] border-[#4fb3ff] ring-1 ring-[#4fb3ff]/50'
                    : 'bg-[#161f2e] border-slate-500/20 hover:border-slate-400/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="font-extrabold text-white text-base">🏛️ Todo General Pico</div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300">
                    Como intendente
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  67.138 hab. · 2.555 km² ejido · 4 a 6 decisiones por mes · Controlás todo el presupuesto, el gabinete y el Concejo Deliberante.
                </div>
              </button>

              <button
                onClick={() => setMode('delegado')}
                className={`w-full text-left p-4 rounded-xl border transition ${
                  mode === 'delegado'
                    ? 'bg-[#26324a] border-[#4fb3ff] ring-1 ring-[#4fb3ff]/50'
                    : 'bg-[#161f2e] border-slate-500/20 hover:border-slate-400/40'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="font-extrabold text-white text-base">👤 Delegado zonal</div>
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-500/20 text-sky-300">
                    Desafío barrial
                  </span>
                </div>
                <div className="text-xs text-slate-300 mt-1">
                  Foco territorial en una zona de General Pico. Manejás el pulso barrial y te proyectás como candidato a intendente.
                </div>
              </button>

              {mode === 'delegado' && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  {(['Centro', 'Norte', 'Sur', 'Oeste'] as const).map((z) => (
                    <button
                      key={z}
                      onClick={() => setDelegatedZone(z)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold border ${
                        delegatedZone === z
                          ? 'bg-[#4fb3ff] text-slate-950 border-sky-200'
                          : 'bg-[#26324a] text-slate-200 border-slate-500/20'
                      }`}
                    >
                      Zona {z}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setStep('profile')}
                className="px-4 py-2.5 rounded-xl bg-[#26324a] text-slate-200 font-semibold text-sm flex items-center gap-1"
              >
                <ChevronLeft size={16} /> Volver
              </button>
              <button
                onClick={() => setStep('origin')}
                className="flex-1 py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-1.5"
              >
                Continuar <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}

        {step === 'origin' && (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-[#4fb3ff]">Paso 3 de 4</div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                Tu origen político
              </h2>
            </div>

            <div className="grid sm:grid-cols-2 gap-2.5">
              {POLITICAL_ORIGINS.map((o) => (
                <button
                  key={o.id}
                  onClick={() => setOriginId(o.id)}
                  className={`text-left rounded-xl p-3 border relative overflow-hidden transition ${
                    originId === o.id
                      ? 'bg-[#26324a] border-[#4fb3ff] ring-1 ring-[#4fb3ff]/50'
                      : 'bg-[#161f2e] border-slate-500/20 hover:border-slate-400/40'
                  }`}
                >
                  <div
                    className="absolute left-0 top-0 bottom-0 w-1.5"
                    style={{ backgroundColor: o.color }}
                  />
                  <div className="pl-2">
                    <div className="font-extrabold text-white text-sm">{o.name}</div>
                    <p className="text-[11px] text-slate-300 mt-0.5 leading-snug">{o.tagline}</p>
                    <div className="mt-2 space-y-0.5">
                      {o.pros.map((p) => (
                        <div key={p} className="text-[11px] text-emerald-300">+ {p}</div>
                      ))}
                      {o.cons.map((c) => (
                        <div key={c} className="text-[11px] text-rose-300">− {c}</div>
                      ))}
                    </div>
                  </div>
                </button>
              ))}
            </div>

            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                ¿Cuánto dura tu mandato?
              </div>
              <div className="grid grid-cols-2 gap-2">
                {([4, 2] as const).map((yr) => (
                  <button
                    key={yr}
                    onClick={() => setMandateYears(yr)}
                    className={`p-3 rounded-xl border text-left transition ${
                      mandateYears === yr
                        ? 'bg-[#26324a] border-[#4fb3ff]'
                        : 'bg-[#161f2e] border-slate-500/20'
                    }`}
                  >
                    <div className="font-bold text-white text-sm">
                      {yr === 4 ? '4 años (48 meses)' : '2 años (partida corta)'}
                    </div>
                    <div className="text-[11px] text-slate-300 mt-0.5">
                      {yr === 4
                        ? 'Mandato completo con legislativas a mitad de camino.'
                        : 'Todo más rápido: año 1 para ordenar y año 2 electoral.'}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setStep('mode')}
                className="px-4 py-2.5 rounded-xl bg-[#26324a] text-slate-200 font-semibold text-sm flex items-center gap-1"
              >
                <ChevronLeft size={16} /> Volver
              </button>
              <button
                onClick={() => setStep('won')}
                className="flex-1 py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-1.5"
              >
                Asumir <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}

        {step === 'won' && (
          <div className="p-6 text-center space-y-4">
            <div className="inline-block px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-extrabold uppercase tracking-wider">
              🎉 ¡Ganaste la elección!
            </div>
            <h2 className="text-2xl sm:text-3xl font-black text-white">
              Municipalidad de General Pico
            </h2>
            <p className="text-sm text-slate-300 max-w-md mx-auto">
              Asumís como <strong className="text-white">{playerName}</strong> ({origin.name}) en una ciudad pujante del norte pampeano con calles numeradas, Plaza San Martín, Hospital Centeno, Corpico y un Concejo de 12 bancas.
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-left bg-[#161f2e] rounded-xl p-3.5 border border-slate-500/20 text-xs">
              <div><span className="text-slate-400 block">Población</span><strong className="text-white">67.138 hab.</strong></div>
              <div><span className="text-slate-400 block">Barrios</span><strong className="text-white">10 sectores</strong></div>
              <div><span className="text-slate-400 block">Presupuesto inicial</span><strong className="text-emerald-300">${Math.round(2800 * origin.cashMult).toLocaleString('es-AR')} M</strong></div>
              <div><span className="text-slate-400 block">Aprobación</span><strong className="text-white">{55 + origin.approvalMod}%</strong></div>
              <div><span className="text-slate-400 block">Control político</span><strong className="text-white">{50 + origin.controlMod}%</strong></div>
              <div><span className="text-slate-400 block">Mandato</span><strong className="text-white">{mandateYears * 12} meses</strong></div>
            </div>
            <button
              onClick={() => setStep('promises')}
              className="w-full py-3 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm"
            >
              Asumir el cargo ▶
            </button>
          </div>
        )}

        {step === 'promises' && (
          <div className="p-5 sm:p-6 overflow-y-auto space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-[#4fb3ff]">Paso 4 de 4</div>
                <h2 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">
                  Tus promesas de campaña
                </h2>
                <p className="text-sm text-slate-300 mt-0.5">
                  Elegí <strong>3 promesas</strong> para rendir cuentas el día de la elección.
                </p>
              </div>
              <span className={`px-2.5 py-1 rounded-full text-xs font-extrabold ${
                selectedPromises.length === 3
                  ? 'bg-emerald-500/20 text-emerald-300'
                  : 'bg-amber-500/20 text-amber-300'
              }`}>
                {selectedPromises.length}/3
              </span>
            </div>

            <div className="grid sm:grid-cols-2 gap-2">
              {CAMPAIGN_PROMISES.map((p) => {
                const active = selectedPromises.includes(p.id);
                return (
                  <button
                    key={p.id}
                    onClick={() => togglePromise(p.id)}
                    className={`text-left p-3 rounded-xl border transition flex items-start gap-2.5 ${
                      active
                        ? 'bg-[#26324a] border-[#4fb3ff]'
                        : 'bg-[#161f2e] border-slate-500/20 hover:border-slate-400/40'
                    }`}
                  >
                    <span className="text-lg shrink-0 mt-0.5">{p.emoji}</span>
                    <div className="flex-1 min-w-0">
                      <div className="font-bold text-white text-sm flex items-center justify-between gap-1">
                        <span className="truncate">{p.title}</span>
                        {active && <Check size={14} className="text-[#4fb3ff] shrink-0" />}
                      </div>
                      <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">{p.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              disabled={selectedPromises.length !== 3}
              onClick={() =>
                onStartGame({
                  playerName,
                  playerAvatarId: avatarId,
                  originId,
                  mode,
                  delegatedZone: mode === 'delegado' ? delegatedZone : undefined,
                  mandateYears,
                  selectedPromises,
                })
              }
              className="w-full py-3 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 disabled:bg-slate-600 disabled:text-slate-400 text-slate-950 font-extrabold text-sm transition"
            >
              Confirmar mis promesas ▶
            </button>
          </div>
        )}
      </div>

      <div className="text-[10px] text-slate-500 mt-3 text-center">
        Mapas © OpenStreetMap contributors · Edificios © Overture Maps (ODbL) · SimPico {APP_VERSION}
      </div>
    </div>
  );
};
