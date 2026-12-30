import React from 'react';
import { X, Eye } from 'lucide-react';

interface MirrorScaleModalProps {
  open: boolean;
  onClose: () => void;
  vObs: number;
  iObs: number;
  jockeyCm: number;
  zeroErrorV: number;
  keyClosed: boolean;
}

const LinearMirrorScale: React.FC<{
  label: string;
  unit: string;
  min: number;
  max: number;
  stepMajor: number;
  stepMinor: number;
  value: number;
  accent: string;
}> = ({ label, unit, min, max, stepMajor, stepMinor, value, accent }) => {
  const width = 460;
  const pad = 28;
  const span = width - pad * 2;
  const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
  const pointerX = pad + frac * span;

  const ticks: { val: number; x: number; major: boolean }[] = [];
  const count = Math.round((max - min) / stepMinor);
  for (let i = 0; i <= count; i++) {
    const val = Number((min + i * stepMinor).toFixed(3));
    const x = pad + (i / count) * span;
    const major = Math.abs((val - min) % stepMajor) < 0.001 || Math.abs(((val - min) % stepMajor) - stepMajor) < 0.001;
    ticks.push({ val, x, major });
  }

  return (
    <div className="rounded-lg border border-slate-700 bg-slate-950/90 p-3">
      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="font-semibold text-slate-200">{label}</span>
        <span className="font-mono font-bold" style={{ color: accent }}>
          {value.toFixed(2)} {unit}
        </span>
      </div>
      <svg viewBox={`0 0 ${width} 62`} className="w-full rounded bg-amber-50">
        {/* Anti-parallax mirror strip */}
        <rect x={0} y={24} width={width} height={14} fill="#cbd5e1" opacity={0.7} />
        {ticks.map((t, idx) => (
          <g key={idx}>
            <line
              x1={t.x}
              y1={0}
              x2={t.x}
              y2={t.major ? 22 : 12}
              stroke={t.major ? '#0f172a' : '#64748b'}
              strokeWidth={t.major ? 2 : 1}
            />
            {t.major && (
              <text x={t.x} y={53} textAnchor="middle" fontSize="11" fontWeight="bold" fill="#0f172a">
                {t.val.toFixed(stepMajor < 1 ? 1 : 0)}
              </text>
            )}
          </g>
        ))}
        {/* Needle hairline */}
        <line x1={pointerX} y1={0} x2={pointerX} y2={42} stroke="#dc2626" strokeWidth={2.5} />
        <polygon points={`${pointerX - 4},0 ${pointerX + 4},0 ${pointerX},7`} fill="#dc2626" />
      </svg>
    </div>
  );
};

export const MirrorScaleModal: React.FC<MirrorScaleModalProps> = ({
  open,
  onClose,
  vObs,
  iObs,
  jockeyCm,
  zeroErrorV,
  keyClosed,
}) => {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl rounded-xl border border-slate-700 bg-slate-900 p-4 shadow-2xl">
        <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <Eye className="h-4 w-4 text-sky-400" />
            <h3 className="text-sm font-bold text-white">Magnified Meter Scales (Anti-Parallax Mirror Strip)</h3>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close scale reader"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-3 text-xs text-slate-300">
          {!keyClosed
            ? `Plug Key is OPEN (no current). Look at the Voltmeter needle: it sits at +${zeroErrorV.toFixed(2)} V instead of 0.00 V — that is a positive zero error!`
            : `Read directly above the red needle so its reflection in the grey mirror strip is hidden (no parallax).`}
        </p>

        <div className="space-y-3">
          <LinearMirrorScale
            label="D.C. Voltmeter (Least Count = 0.05 V)"
            unit="V"
            min={0}
            max={2.5}
            stepMajor={0.5}
            stepMinor={0.05}
            value={vObs}
            accent="#38bdf8"
          />
          <LinearMirrorScale
            label="D.C. Ammeter (Least Count = 0.02 A)"
            unit="A"
            min={0}
            max={1.2}
            stepMajor={0.2}
            stepMinor={0.02}
            value={iObs}
            accent="#f87171"
          />
          <LinearMirrorScale
            label="100 cm Resistance Wire AB (Jockey C)"
            unit="cm"
            min={0}
            max={100}
            stepMajor={10}
            stepMinor={1}
            value={jockeyCm}
            accent="#facc15"
          />
        </div>
      </div>
    </div>
  );
};
