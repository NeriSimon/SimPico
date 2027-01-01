import React, { useState } from 'react';
import { GameState, RadioInterview } from '../types/game';
import { PhoneCall, Mic } from 'lucide-react';

interface RadioInterviewModalProps {
  interview: RadioInterview;
  state: GameState;
  onFinish: (imageDelta: number, summary: string) => void;
}

export const RadioInterviewModal: React.FC<RadioInterviewModalProps> = ({
  interview,
  state,
  onFinish,
}) => {
  const [stage, setStage] = useState<'ringing' | 'live' | 'done'>('ringing');
  const [qIndex, setQIndex] = useState(0);
  const [totalDelta, setTotalDelta] = useState(0);
  const [lastReply, setLastReply] = useState<string | null>(null);

  const curQ = interview.questions[qIndex];

  const handleAnswer = (opt: typeof curQ.options[number]) => {
    let isTrue = true;
    if (opt.factCheck === 'works') {
      isTrue = state.works.length > 0;
    } else if (opt.factCheck === 'cash') {
      isTrue = state.cash >= 0;
    } else if (opt.factCheck === 'claims') {
      isTrue = state.claims.filter((c) => c.urgency === 'critico').length <= 1;
    }
    const reply = isTrue ? opt.replyIfTrue : (opt.replyIfFalse || opt.replyIfTrue);
    const delta = isTrue ? opt.imageDeltaTrue : (opt.imageDeltaFalse ?? opt.imageDeltaTrue);
    setLastReply(reply);
    setTotalDelta((d) => Math.round((d + delta) * 10) / 10);
  };

  const nextQuestion = () => {
    setLastReply(null);
    if (qIndex + 1 >= interview.questions.length) {
      setStage('done');
    } else {
      setQIndex((i) => i + 1);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3">
      <div className="w-full max-w-md rounded-2xl bg-[#1b2433] border-2 border-red-500/80 shadow-2xl overflow-hidden animate-sheet">
        {/* Header radio */}
        <div className="px-4 py-3 bg-gradient-to-r from-red-950 to-[#1b2433] border-b border-red-500/40 flex items-center justify-between">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-red-300 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
              {stage === 'ringing' ? 'LLAMADA ENTRANTE' : 'EN VIVO · AL AIRE'}
            </div>
            <div className="font-extrabold text-white text-base">
              {interview.station} · {interview.show}
            </div>
          </div>
          {stage === 'ringing' ? (
            <PhoneCall size={22} className="text-red-400 animate-phone" />
          ) : (
            <Mic size={22} className="text-red-400" />
          )}
        </div>

        <div className="p-4 space-y-3">
          {stage === 'ringing' && (
            <>
              <p className="text-sm text-slate-200 leading-relaxed">
                Quieren hablar con vos <strong>EN VIVO</strong> sobre <strong>"{interview.topic}"</strong> en {interview.barrioName}. ¿Salís al aire?
              </p>
              <div className="grid grid-cols-1 gap-2 pt-1">
                <button
                  onClick={() => setStage('live')}
                  className="py-2.5 rounded-xl bg-red-500 hover:bg-red-400 text-white font-extrabold text-sm"
                >
                  🎙️ Salir al aire
                </button>
                <button
                  onClick={() => onFinish(-1, 'No atendiste la llamada de FM Pico 99.3 (−1,0 de imagen).')}
                  className="py-2 rounded-xl bg-[#26324a] hover:bg-[#31415f] text-slate-300 font-semibold text-xs"
                >
                  No hablar (−1,0 de imagen)
                </button>
              </div>
            </>
          )}

          {stage === 'live' && curQ && (
            <>
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Pregunta {qIndex + 1} de {interview.questions.length}</span>
                <span className="font-bold text-slate-200">{curQ.isCaller ? '📞' : '🎙️'} {curQ.speaker}</span>
              </div>

              <div className="rounded-xl bg-[#111827] border border-slate-500/20 p-3 text-sm text-slate-100 leading-relaxed">
                "{curQ.prompt}"
              </div>

              {lastReply ? (
                <div className="space-y-3">
                  <div className="rounded-xl bg-amber-950/35 border border-amber-400/40 p-3 text-xs text-amber-100 leading-relaxed">
                    <strong>Repercusión al aire:</strong> {lastReply}
                  </div>
                  <button
                    onClick={nextQuestion}
                    className="w-full py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm"
                  >
                    {qIndex + 1 >= interview.questions.length ? 'Ver cierre de la nota ▶' : 'Siguiente pregunta ▶'}
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {curQ.options.map((opt) => (
                    <button
                      key={opt.label}
                      onClick={() => handleAnswer(opt)}
                      className="w-full text-left p-2.5 rounded-xl bg-[#26324a] hover:bg-[#31415f] border border-slate-500/25 text-xs font-semibold text-white transition"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}

          {stage === 'done' && (
            <div className="text-center space-y-3 py-2">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Veredicto mediático
              </div>
              <div className={`text-3xl font-black ${totalDelta >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {totalDelta >= 0 ? '📈' : '📉'} Imagen {totalDelta >= 0 ? '+' : ''}{totalDelta.toFixed(1).replace('.', ',')}
              </div>
              <p className="text-xs text-slate-300">
                Terminó la entrevista en {interview.station}. Los grupos de WhatsApp de General Pico ya están comentando tus respuestas.
              </p>
              <button
                onClick={() => onFinish(totalDelta, `Entrevista en ${interview.station}: imagen ${totalDelta >= 0 ? '+' : ''}${totalDelta.toFixed(1)}.`)}
                className="w-full py-2.5 rounded-xl bg-[#4fb3ff] hover:bg-sky-300 text-slate-950 font-extrabold text-sm"
              >
                Volver a la gestión
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
