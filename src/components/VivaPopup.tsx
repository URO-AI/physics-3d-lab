import React, { useState } from 'react';
import { type VivaQuestion } from '../physics/experimentData';
import { GraduationCap, CheckCircle2, XCircle, X } from 'lucide-react';

interface VivaPopupProps {
  question: VivaQuestion | null;
  onClose: () => void;
  onNext?: () => void;
  hasNext?: boolean;
}

export const VivaPopup: React.FC<VivaPopupProps> = ({ question, onClose, onNext, hasNext }) => {
  const [selected, setSelected] = useState<number | null>(null);

  if (!question) return null;
  const answered = selected !== null;
  const isCorrect = selected === question.correctIndex;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-xl border border-indigo-500/40 bg-slate-900 p-5 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2 text-indigo-300">
            <GraduationCap className="h-5 w-5" />
            <span className="text-sm font-bold">Board Viva Voce Check</span>
          </div>
          <button
            onClick={() => {
              setSelected(null);
              onClose();
            }}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-4 text-sm font-medium text-white">{question.question}</p>

        <div className="space-y-2">
          {question.options.map((opt, idx) => {
            let style = 'border-slate-700 bg-slate-800/70 text-slate-200 hover:border-indigo-400';
            if (answered) {
              if (idx === question.correctIndex) {
                style = 'border-emerald-500 bg-emerald-950/50 text-emerald-200';
              } else if (idx === selected) {
                style = 'border-rose-500 bg-rose-950/50 text-rose-200';
              } else {
                style = 'border-slate-800 bg-slate-900/40 text-slate-500';
              }
            }
            return (
              <button
                key={idx}
                disabled={answered}
                onClick={() => setSelected(idx)}
                className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2.5 text-left text-xs transition ${style}`}
              >
                <span className="mt-0.5 font-mono font-bold">{String.fromCharCode(65 + idx)}.</span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {answered && (
          <div
            className={`mt-4 rounded-lg border p-3 text-xs ${
              isCorrect
                ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
                : 'border-amber-500/40 bg-amber-950/40 text-amber-200'
            }`}
          >
            <div className="mb-1 flex items-center gap-1.5 font-bold">
              {isCorrect ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Correct!
                </>
              ) : (
                <>
                  <XCircle className="h-4 w-4 text-rose-400" /> Not quite — here is why:
                </>
              )}
            </div>
            <p className="leading-relaxed">{question.explanation}</p>
          </div>
        )}

        <div className="mt-4 flex justify-end gap-2">
          {answered && hasNext && onNext && (
            <button
              onClick={() => {
                setSelected(null);
                onNext();
              }}
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
            >
              Next Viva Question →
            </button>
          )}
          <button
            onClick={() => {
              setSelected(null);
              onClose();
            }}
            className="rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            {answered ? 'Back to Lab' : 'Skip for now'}
          </button>
        </div>
      </div>
    </div>
  );
};
