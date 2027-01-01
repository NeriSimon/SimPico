import React, { useState } from 'react';
import { NewspaperEdition } from '../types/game';
import { CITY_INFO } from '../data/generalPico';
import { formatMoney } from '../engine/format';

interface MonthSummaryModalProps {
  edition: NewspaperEdition;
  currency: 'ARS' | 'USD';
  usdRate: number;
  onContinue: () => void;
}

export const MonthSummaryModal: React.FC<MonthSummaryModalProps> = ({
  edition,
  currency,
  usdRate,
  onContinue,
}) => {
  const [showDetail, setShowDetail] = useState(false);

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl overflow-hidden shadow-2xl animate-sheet max-h-[90vh] flex flex-col">
        {/* Portada de diario beige serif */}
        <div className="newspaper-paper p-5 overflow-y-auto">
          <div className="border-y-4 border-double border-stone-900 py-1.5 text-center">
            <div className="text-[10px] tracking-[0.25em] uppercase font-sans font-bold text-stone-700">
              General Pico · La Pampa · Año {edition.year}
            </div>
            <h2 className="font-serif-news text-3xl sm:text-4xl font-black tracking-tight text-stone-900">
              {CITY_INFO.newspaperName}
            </h2>
            <div className="text-[10px] font-sans uppercase text-stone-600">
              Cierre de {edition.monthName} {edition.year} · Edición N° {edition.month}
            </div>
          </div>

          <div className="mt-4 space-y-2.5 border-b-2 border-stone-800 pb-4">
            <h3 className="font-serif-news text-2xl font-black leading-tight text-stone-950">
              {edition.headline}
            </h3>
            <p className="font-serif-news text-sm text-stone-800 leading-relaxed">
              {edition.subheadline}
            </p>
            <div className="text-[11px] font-sans font-semibold text-stone-600">
              Por {edition.author}
            </div>
            <ul className="space-y-1 pt-1 font-sans text-xs text-stone-800">
              {edition.bullets.map((b) => (
                <li key={b} className="flex items-start gap-1.5">
                  <span className="font-black">•</span>
                  <span>{b}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Resumen ejecutivo */}
          <div className="grid grid-cols-3 gap-2 my-3 font-sans text-center">
            <div className="rounded-lg bg-stone-900/10 p-2">
              <div className="text-[10px] uppercase font-bold text-stone-600">Aprobación</div>
              <div className={`text-sm font-black ${edition.approvalDelta >= 0 ? 'text-emerald-800' : 'text-red-800'}`}>
                {edition.approvalDelta >= 0 ? '+' : ''}{edition.approvalDelta.toFixed(1).replace('.', ',')}%
              </div>
            </div>
            <div className="rounded-lg bg-stone-900/10 p-2">
              <div className="text-[10px] uppercase font-bold text-stone-600">Control</div>
              <div className={`text-sm font-black ${edition.controlDelta >= 0 ? 'text-sky-900' : 'text-red-800'}`}>
                {edition.controlDelta >= 0 ? '+' : ''}{edition.controlDelta.toFixed(1).replace('.', ',')}%
              </div>
            </div>
            <div className="rounded-lg bg-stone-900/10 p-2">
              <div className="text-[10px] uppercase font-bold text-stone-600">Caja</div>
              <div className={`text-sm font-black ${edition.cashDelta >= 0 ? 'text-emerald-800' : 'text-red-800'}`}>
                {formatMoney(edition.cashDelta, currency, usdRate, true)}
              </div>
            </div>
          </div>

          <div className="font-sans text-xs text-stone-800 space-y-1">
            <div>
              ✍️ Decidiste <strong>{edition.decidedCount}</strong> · 👥 tu equipo resolvió <strong>{edition.teamResolvedCount}</strong>
            </div>
            {edition.notes.map((n, i) => (
              <div key={i} className="font-semibold text-stone-900">• {n}</div>
            ))}
            {edition.greenBarriosReady.length > 0 && (
              <div className="text-emerald-900 font-semibold">
                Barrios cerca de ponerse en verde (&gt;60%): {edition.greenBarriosReady.join(', ')}.
              </div>
            )}
          </div>

          {showDetail && (
            <div className="mt-3 pt-3 border-t border-stone-500/40 font-sans text-xs text-stone-900 space-y-2">
              <div className="font-extrabold uppercase tracking-wider text-[10.5px]">Las cuentas del mes</div>
              <div className="flex justify-between"><span>Se recaudó</span><strong className="text-emerald-900">+{formatMoney(edition.revenues, currency, usdRate)}</strong></div>
              <div className="flex justify-between"><span>Sueldos</span><strong>−{formatMoney(edition.salaries, currency, usdRate)}</strong></div>
              <div className="flex justify-between"><span>Mantenimiento obras</span><strong>−{formatMoney(edition.maintenance, currency, usdRate)}</strong></div>
              <div className="flex justify-between"><span>Por tus decisiones</span><strong>{formatMoney(edition.decisionsNet, currency, usdRate, true)}</strong></div>
              {edition.decidedTitles.length > 0 && (
                <div>
                  <div className="font-bold mt-2">Lo que decidiste:</div>
                  <ul className="list-disc pl-4 text-stone-700">
                    {edition.decidedTitles.map((t, i) => <li key={i}>{t}</li>)}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer oscuro */}
        <div className="bg-[#1b2433] px-4 py-3 flex items-center justify-between gap-2">
          <button
            onClick={() => setShowDetail((v) => !v)}
            className="px-3 py-2 rounded-xl bg-[#26324a] hover:bg-[#31415f] text-slate-200 font-bold text-xs"
          >
            {showDetail ? 'Ocultar detalle' : 'Ver detalle'}
          </button>
          <button
            onClick={onContinue}
            className="px-5 py-2 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm"
          >
            Empezar mes nuevo ▶
          </button>
        </div>
      </div>
    </div>
  );
};
