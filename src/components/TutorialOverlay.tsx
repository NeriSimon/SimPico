import React, { useState } from 'react';

const STEPS = [
  {
    title: '1. Tus tres números',
    text: 'Arriba controlás Aprobación, Presupuesto y Control político. Si la aprobación cae bajo 15% dos meses o la caja queda en rojo tres meses, perdés el cargo.',
  },
  {
    title: '2. Tu meta y el Relleno',
    text: 'Cumplí metas trimestrales para cobrar el Fondo de Fortalecimiento. Y vigilá la píldora de Relleno Sanitario arriba a la izquierda.',
  },
  {
    title: '3. Decidí tu primer reclamo',
    text: 'Tocá un pin en el mapa real de General Pico o abrí la pestaña Reclamos para firmar un decreto, delegarlo en tu secretario o cajonearlo.',
  },
  {
    title: '4. Mirá lo que cambió',
    text: 'Usá el botón de Capas (arriba a la derecha) para ver los 10 mapas de calor, incluido el modo nocturno de Alumbrado LED.',
  },
  {
    title: '5. Obras, Rosca y Caja',
    text: 'En Acciones lanzás obras, operativos y proyectos al Concejo (12 concejales). En Rosca negociás votos uno por uno.',
  },
  {
    title: '6. Cerrar el mes',
    text: 'Cuando termines, tocá "Cerrar mes" arriba a la derecha. Vas a ver la portada de El Farol de Pico y posibles llamadas EN VIVO de FM Pico 99.3.',
  },
];

export const TutorialOverlay: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [idx, setIdx] = useState(0);
  const step = STEPS[idx];
  return (
    <div className="fixed inset-x-0 bottom-20 z-50 flex justify-center px-3 pointer-events-none">
      <div className="w-full max-w-md rounded-2xl bg-[#1b2433] border-2 border-[#4fb3ff] shadow-2xl p-4 pointer-events-auto space-y-2.5 animate-sheet">
        <div className="flex justify-between items-center text-[11px] font-bold text-[#4fb3ff]">
          <span>TUTORIAL · PASO {idx + 1} DE {STEPS.length}</span>
          <button onClick={onClose} className="text-slate-400 hover:text-white">Saltar</button>
        </div>
        <h4 className="font-extrabold text-white text-base">{step.title}</h4>
        <p className="text-xs text-slate-200 leading-relaxed">{step.text}</p>
        <div className="flex justify-between items-center pt-1">
          <div className="flex gap-1">
            {STEPS.map((_, i) => (
              <span key={i} className={`w-2 h-2 rounded-full ${i === idx ? 'bg-[#4fb3ff]' : 'bg-slate-600'}`} />
            ))}
          </div>
          <button
            onClick={() => (idx + 1 >= STEPS.length ? onClose() : setIdx(idx + 1))}
            className="px-4 py-1.5 rounded-xl bg-[#4fb3ff] text-slate-950 font-extrabold text-xs"
          >
            {idx + 1 >= STEPS.length ? '¡A gobernar!' : 'Siguiente ▶'}
          </button>
        </div>
      </div>
    </div>
  );
};
