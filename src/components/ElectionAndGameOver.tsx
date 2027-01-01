import React from 'react';
import { ElectionResult, GameOverState } from '../types/game';
import { formatMoney, formatPct } from '../engine/format';

export const ElectionModal: React.FC<{
  result: ElectionResult;
  onContinue: () => void;
  onReelect: () => void;
}> = ({ result, onContinue, onReelect }) => (
  <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
    <div className="w-full max-w-md rounded-2xl bg-[#1b2433] border border-[#4fb3ff]/50 shadow-2xl p-6 text-center space-y-4 animate-sheet">
      <div className="text-xs font-extrabold uppercase tracking-wider text-[#4fb3ff]">
        {result.type === 'legislativas' ? '🗳️ Elecciones legislativas' : '🗳️ Elección general de General Pico'}
      </div>
      <h2 className="text-2xl font-black text-white">
        {result.won ? '🎉 ¡Triunfo en las urnas!' : 'Resultado ajustado'}
      </h2>
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-xl bg-emerald-950/40 border border-emerald-500/40 p-3">
          <div className="text-[11px] text-emerald-300 font-bold">Tu lista</div>
          <div className="text-3xl font-black text-white">{result.votePct}%</div>
        </div>
        <div className="rounded-xl bg-rose-950/40 border border-rose-500/40 p-3">
          <div className="text-[11px] text-rose-300 font-bold">Oposición</div>
          <div className="text-3xl font-black text-white">{result.opponentPct}%</div>
        </div>
      </div>

      {result.type === 'legislativas' && result.newCouncilSeats && (
        <div className="text-xs text-slate-300 bg-[#26324a] rounded-xl p-3">
          Nuevo Concejo (12 bancas): Oficialismo {result.newCouncilSeats.oficialismo} · Aliados {result.newCouncilSeats.aliados} · Vecinales {result.newCouncilSeats.vecinalistas} · Oposición {result.newCouncilSeats.oposicion}
        </div>
      )}

      {result.type === 'general' && (
        <div className="text-xs text-slate-300 bg-[#26324a] rounded-xl p-3 space-y-1 text-left">
          <div>• Aprobación (50%): <strong>{result.approvalPart} pts</strong></div>
          <div>• Control político (30%): <strong>{result.controlPart} pts</strong></div>
          <div>• Caja sana (20%): <strong>{result.cashPart} pts</strong></div>
          <div>• Promesas cumplidas: <strong>{result.promisesFulfilled}/{result.totalPromises}</strong></div>
        </div>
      )}

      {result.type === 'legislativas' ? (
        <button
          onClick={onContinue}
          className="w-full py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm"
        >
          Continuar el mandato ▶
        </button>
      ) : result.won ? (
        <button
          onClick={onReelect}
          className="w-full py-2.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm"
        >
          🎉 Iniciar mandato {result.mandateNumber + 1}° ▶
        </button>
      ) : (
        <button
          onClick={onContinue}
          className="w-full py-2.5 rounded-xl bg-rose-500 text-white font-extrabold text-sm"
        >
          Ver balance final
        </button>
      )}
    </div>
  </div>
);

export const GameOverModal: React.FC<{
  gameOver: GameOverState;
  currency: 'ARS' | 'USD';
  usdRate: number;
  onRestart: () => void;
}> = ({ gameOver, currency, usdRate, onRestart }) => (
  <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
    <div className="w-full max-w-md rounded-2xl bg-[#1b2433] border-2 border-red-500/60 shadow-2xl p-6 text-center space-y-4 animate-sheet">
      <div className="text-xs font-extrabold uppercase tracking-wider text-red-400">
        Fin de la gestión
      </div>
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
      <button
        onClick={onRestart}
        className="w-full py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm"
      >
        Volver a intentar
      </button>
    </div>
  </div>
);
