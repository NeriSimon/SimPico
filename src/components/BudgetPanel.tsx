import React, { useState } from 'react';
import { CabinetArea, GameState } from '../types/game';
import { CABINET_AREA_LABELS, CABINET_AREAS, calcBudgetProjection } from '../engine/simulation';
import { ORDINANCES } from '../data/catalogs';
import { formatMoney } from '../engine/format';
import { X, Minus, Plus } from 'lucide-react';

interface BudgetPanelProps {
  state: GameState;
  usdRate: number;
  onClose: () => void;
  onAdjustTsg: (deltaPct: number) => void;
  onRecoverInflationDelay: () => void;
  onAdjustAreaBudget: (area: CabinetArea, delta: number) => void;
  onSubmitRevenueOrdinance: (defId: string) => void;
}

export const BudgetPanel: React.FC<BudgetPanelProps> = ({
  state,
  usdRate,
  onClose,
  onAdjustTsg,
  onRecoverInflationDelay,
  onAdjustAreaBudget,
  onSubmitRevenueOrdinance,
}) => {
  const [showLedger, setShowLedger] = useState(false);
  const [ledgerFilter, setLedgerFilter] = useState<'todo' | 'ingreso' | 'egreso' | 'secretario'>('todo');
  const proj = calcBudgetProjection(state);

  const revenueOrdinances = ORDINANCES.filter((o) => o.isRevenue);
  const filteredLedger = state.ledger.filter((e) =>
    ledgerFilter === 'todo' ? true : e.category === ledgerFilter
  );

  return (
    <div className="fixed inset-x-0 bottom-[62px] z-30 flex justify-center px-2 sm:px-4 pointer-events-none">
      <div className="w-full max-w-2xl max-h-[70dvh] rounded-t-2xl sm:rounded-2xl bg-[#1b2433]/98 backdrop-blur-md border border-slate-500/30 shadow-2xl flex flex-col pointer-events-auto animate-sheet mb-0 sm:mb-2">
        <div className="px-4 py-3 border-b border-slate-500/20 flex items-center justify-between gap-2">
          <div>
            <h2 className="font-extrabold text-white text-base">💰 Presupuesto y Caja</h2>
            <p className="text-[11px] text-slate-400">Inflación mensual estimada: {(state.inflationMonthly * 100).toFixed(1)}%</p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setShowLedger((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg bg-[#26324a] hover:bg-[#31415f] border border-slate-500/25 text-xs font-bold text-[#4fb3ff]"
            >
              📒 {showLedger ? 'Volver a caja' : 'Rendición de cuentas'}
            </button>
            <button onClick={onClose} className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10">
              <X size={18} />
            </button>
          </div>
        </div>

        {showLedger ? (
          <div className="p-3 overflow-y-auto space-y-2">
            <div className="flex gap-1">
              {(['todo', 'ingreso', 'egreso', 'secretario'] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setLedgerFilter(f)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold capitalize ${
                    ledgerFilter === f ? 'bg-[#4fb3ff] text-slate-950' : 'bg-[#26324a] text-slate-300'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
            <div className="space-y-1">
              {filteredLedger.map((entry) => (
                <div key={entry.id} className="rounded-lg px-3 py-2 bg-[#26324a]/70 border border-slate-500/15 flex items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="text-slate-100 truncate">{entry.concept}</div>
                    <div className="text-[10px] text-slate-400">
                      {entry.dateLabel}{entry.actor ? ` · ${entry.actor}` : ''}
                    </div>
                  </div>
                  <span className={`font-extrabold tabular-nums shrink-0 ${entry.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                    {formatMoney(entry.amount, state.currency, usdRate, true)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="p-3 overflow-y-auto space-y-3">
            {/* Proyección de cierre */}
            <div className="rounded-xl p-3 bg-[#26324a] border border-slate-500/25 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <div className="text-slate-400">Saldo hoy</div>
                <div className={`font-extrabold text-sm ${state.cash < 0 ? 'text-red-400' : 'text-white'}`}>
                  {formatMoney(state.cash, state.currency, usdRate)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Vas a recaudar</div>
                <div className="font-extrabold text-sm text-emerald-300">
                  +{formatMoney(proj.revenues, state.currency, usdRate)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Vas a gastar</div>
                <div className="font-extrabold text-sm text-rose-300">
                  −{formatMoney(proj.expenses, state.currency, usdRate)}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Resultado mes</div>
                <div className={`font-extrabold text-sm ${proj.net >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
                  {formatMoney(proj.net, state.currency, usdRate, true)}
                </div>
              </div>
            </div>

            {/* Desglose de ingresos */}
            <div className="rounded-xl p-3 bg-[#202b3d] border border-slate-500/20 space-y-1.5 text-xs">
              <div className="font-bold text-white uppercase tracking-wider text-[10.5px] mb-1">Ingresos mensuales</div>
              <div className="flex justify-between"><span>Tasa por Servicios (paga el {Math.round(state.collectionRate * 100)}%)</span><strong className="text-emerald-300">{formatMoney(proj.tsg, state.currency, usdRate)}</strong></div>
              <div className="flex justify-between"><span>Coparticipación provincial (sigue inflación)</span><strong className="text-emerald-300">{formatMoney(proj.copart, state.currency, usdRate)}</strong></div>
              <div className="flex justify-between"><span>Transferencias (según control político)</span><strong className="text-emerald-300">{formatMoney(proj.transf, state.currency, usdRate)}</strong></div>
              {proj.extra > 0 && (
                <div className="flex justify-between"><span>Nuevos ingresos por ordenanzas</span><strong className="text-emerald-300">{formatMoney(proj.extra, state.currency, usdRate)}</strong></div>
              )}
              {proj.fixedExtra > 0 && (
                <div className="flex justify-between"><span>Gastos fijos por decisiones</span><strong className="text-rose-300">−{formatMoney(proj.fixedExtra, state.currency, usdRate)}</strong></div>
              )}

              {/* Control de tasa */}
              <div className="pt-2 mt-2 border-t border-slate-500/20 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <div className="font-bold text-white">Tasa municipal: {state.tsgRatePct}%</div>
                  {state.tsgDelayPct > 0.5 && (
                    <div className="text-[10.5px] text-amber-300">Atraso por inflación: {state.tsgDelayPct}%</div>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button onClick={() => onAdjustTsg(-5)} aria-label="Bajar tasa municipal 5%" className="p-1.5 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-white"><Minus size={14} /></button>
                  <button onClick={() => onAdjustTsg(5)} aria-label="Subir tasa municipal 5%" className="p-1.5 rounded-lg bg-[#26324a] hover:bg-[#31415f] text-white"><Plus size={14} /></button>
                  {state.tsgDelayPct >= 1 && (
                    <button
                      onClick={onRecoverInflationDelay}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500/20 border border-amber-400/40 text-amber-200 font-bold text-[10.5px]"
                    >
                      Recuperar atraso (+{Math.round(state.tsgDelayPct)}%)
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Gasto por secretaría */}
            <div className="rounded-xl p-3 bg-[#202b3d] border border-slate-500/20 space-y-2 text-xs">
              <div className="flex justify-between items-center">
                <span className="font-bold text-white uppercase tracking-wider text-[10.5px]">Sueldos y contratos por secretaría</span>
                {state.debtBalance > 0 && (
                  <span className="text-[10.5px] text-rose-300 font-bold">
                    Deuda: {formatMoney(state.debtBalance, state.currency, usdRate)} ({state.debtMonthsLeft} cuotas)
                  </span>
                )}
              </div>
              {CABINET_AREAS.map((area) => {
                const sec = state.cabinet.find((s) => s.area === area);
                return (
                  <div key={area} className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100 truncate">{CABINET_AREA_LABELS[area]}</div>
                      <div className="text-[10px] text-slate-400">Recursos reales: {sec?.realBudgetPct ?? 100}%</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="font-bold text-rose-200 tabular-nums">{formatMoney(state.secretariatBudgets[area], state.currency, usdRate)}</span>
                      <button onClick={() => onAdjustAreaBudget(area, -50)} aria-label={`Reducir presupuesto de ${CABINET_AREA_LABELS[area]}`} className="p-1 rounded bg-[#26324a] hover:bg-[#31415f] text-white"><Minus size={12} /></button>
                      <button onClick={() => onAdjustAreaBudget(area, 50)} aria-label={`Aumentar presupuesto de ${CABINET_AREA_LABELS[area]}`} className="p-1 rounded bg-[#26324a] hover:bg-[#31415f] text-white"><Plus size={12} /></button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Ordenanzas recaudatorias */}
            <div className="rounded-xl p-3 bg-[#202b3d] border border-slate-500/20 space-y-1.5 text-xs">
              <div className="font-bold text-white uppercase tracking-wider text-[10.5px]">Para recaudar más (vía Concejo)</div>
              {revenueOrdinances.map((o) => {
                const approved = state.approvedOrdinanceIds.includes(o.id);
                return (
                  <div key={o.id} className="flex items-center justify-between gap-2">
                    <span className="text-slate-200 truncate">{o.emoji} {o.name}</span>
                    <button
                      disabled={approved}
                      onClick={() => onSubmitRevenueOrdinance(o.id)}
                      className="px-2.5 py-1 rounded-lg bg-[#4fb3ff] disabled:bg-emerald-900/40 disabled:text-emerald-300 text-slate-950 font-bold text-[10.5px] shrink-0"
                    >
                      {approved ? 'Vigente' : `Enviar (+${formatMoney(o.monthlyRevenue, state.currency, usdRate)})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
