import React from 'react';
import { type PartMode, type ReadingA, type ReadingB, STANDARD_RESISTOR_OHMS } from '../physics/experimentData';
import { Trash2, Download, Undo2 } from 'lucide-react';

interface BoardRecordPanelProps {
  mode: PartMode;
  activeTab: 'table' | 'graph' | 'record';
  readingsA: ReadingA[];
  readingsB: ReadingB[];
  zeroErrorV: number;
  zeroErrorI: number;
  zeroErrorNoted: boolean;
  onUndoReading: () => void;
  onClearTable: () => void;
}

function linearFit(points: { x: number; y: number }[]) {
  if (points.length < 2) return null;
  const n = points.length;
  const sumX = points.reduce((a, p) => a + p.x, 0);
  const sumY = points.reduce((a, p) => a + p.y, 0);
  const sumXY = points.reduce((a, p) => a + p.x * p.y, 0);
  const sumXX = points.reduce((a, p) => a + p.x * p.x, 0);
  const denom = n * sumXX - sumX * sumX;
  if (Math.abs(denom) < 1e-9) return null;
  const slope = (n * sumXY - sumX * sumY) / denom;
  const intercept = (sumY - slope * sumX) / n;
  return { slope, intercept };
}

export const BoardRecordPanel: React.FC<BoardRecordPanelProps> = ({
  mode,
  activeTab,
  readingsA,
  readingsB,
  zeroErrorV,
  zeroErrorI,
  zeroErrorNoted,
  onUndoReading,
  onClearTable,
}) => {
  const pointsA = readingsA.map((r) => ({ x: r.lengthCm, y: r.vCorr }));
  const fitA = linearFit(pointsA);
  const meanIA =
    readingsA.length > 0 ? readingsA.reduce((a, r) => a + r.iCorr, 0) / readingsA.length : 0;
  const lambdaOhmPerCm = fitA && meanIA > 0 ? fitA.slope / meanIA : null;

  const pointsB = readingsB.map((r) => ({ x: r.iCorr, y: r.vCorr }));
  const fitB = linearFit(pointsB);
  const meanRB =
    readingsB.length > 0 ? readingsB.reduce((a, r) => a + r.resistance, 0) / readingsB.length : null;

  const exportCsv = () => {
    const rows =
      mode === 'A'
        ? [
            'S.No,Length_cm,V_obs_V,V_corr_V,I_obs_A,I_corr_A',
            ...readingsA.map((r) => `${r.sNo},${r.lengthCm},${r.vObs},${r.vCorr},${r.iObs},${r.iCorr}`),
          ]
        : [
            'S.No,Source_V,Length_cm,V_obs_V,V_corr_V,I_obs_A,I_corr_A,R_Ohm',
            ...readingsB.map(
              (r) => `${r.sNo},${r.sourceV},${r.lengthCm},${r.vObs},${r.vCorr},${r.iObs},${r.iCorr},${r.resistance}`
            ),
          ];
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `class12_physics_part_${mode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  if (activeTab === 'table') {
    return (
      <div className="space-y-3 text-xs">
        <div className="rounded-lg border border-slate-700/80 bg-slate-950/70 p-2.5">
          <div className="font-semibold text-sky-300">Zero Error & Least Count</div>
          <div className="mt-1 text-slate-300">
            Voltmeter LC = <span className="font-mono text-white">0.05 V</span> · Zero Error{' '}
            <span className="font-mono text-amber-300">
              {zeroErrorNoted ? `+${zeroErrorV.toFixed(2)} V` : 'Not noted yet'}
            </span>
          </div>
          <div className="text-slate-300">
            Ammeter LC = <span className="font-mono text-white">0.02 A</span> · Zero Error{' '}
            <span className="font-mono text-amber-300">
              {zeroErrorNoted ? `${zeroErrorI.toFixed(2)} A` : 'Not noted yet'}
            </span>
          </div>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-700">
          {mode === 'A' ? (
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-800 text-slate-200">
                <tr>
                  <th className="px-2 py-1.5">#</th>
                  <th className="px-2 py-1.5">l (cm)</th>
                  <th className="px-2 py-1.5">V_obs</th>
                  <th className="px-2 py-1.5 text-sky-300">V_corr</th>
                  <th className="px-2 py-1.5">I_corr</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-900/60 font-mono">
                {readingsA.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-4 text-center font-sans text-slate-400">
                      No readings yet. Move Jockey C and click Record Reading.
                    </td>
                  </tr>
                ) : (
                  readingsA.map((r) => (
                    <tr key={r.sNo}>
                      <td className="px-2 py-1.5 text-slate-400">{r.sNo}</td>
                      <td className="px-2 py-1.5">{r.lengthCm.toFixed(1)}</td>
                      <td className="px-2 py-1.5 text-slate-400">{r.vObs.toFixed(2)}</td>
                      <td className="px-2 py-1.5 text-sky-300">{r.vCorr.toFixed(2)}</td>
                      <td className="px-2 py-1.5 text-emerald-300">{r.iCorr.toFixed(2)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          ) : (
            <table className="w-full text-left text-[11px]">
              <thead className="bg-slate-800 text-slate-200">
                <tr>
                  <th className="px-2 py-1.5">#</th>
                  <th className="px-2 py-1.5">Supply</th>
                  <th className="px-2 py-1.5 text-sky-300">V_corr</th>
                  <th className="px-2 py-1.5 text-emerald-300">I_corr</th>
                  <th className="px-2 py-1.5 text-amber-300">R = V/I</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-900/60 font-mono">
                {readingsB.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-4 text-center font-sans text-slate-400">
                      No readings yet. Vary D.C. Source (2V–12V) at fixed length and click Record Reading.
                    </td>
                  </tr>
                ) : (
                  readingsB.map((r) => (
                    <tr key={r.sNo}>
                      <td className="px-2 py-1.5 text-slate-400">{r.sNo}</td>
                      <td className="px-2 py-1.5">{r.sourceV.toFixed(0)}V</td>
                      <td className="px-2 py-1.5 text-sky-300">{r.vCorr.toFixed(2)}</td>
                      <td className="px-2 py-1.5 text-emerald-300">{r.iCorr.toFixed(2)}</td>
                      <td className="px-2 py-1.5 text-amber-300">{r.resistance.toFixed(2)} Ω</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            onClick={onUndoReading}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            <Undo2 className="h-3.5 w-3.5" /> Undo
          </button>
          <button
            onClick={onClearTable}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-700"
          >
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
          <button
            onClick={exportCsv}
            className="ml-auto flex items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-sky-500"
          >
            <Download className="h-3.5 w-3.5" /> CSV
          </button>
        </div>
      </div>
    );
  }

  if (activeTab === 'graph') {
    const pts = mode === 'A' ? pointsA : pointsB;
    const fit = mode === 'A' ? fitA : fitB;
    const maxX = mode === 'A' ? 105 : Math.max(1.2, ...pts.map((p) => p.x * 1.15));
    const maxY = Math.max(1.5, ...pts.map((p) => p.y * 1.2));
    const W = 320;
    const H = 210;
    const padL = 38;
    const padB = 28;
    const padT = 14;
    const padR = 14;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const toPx = (x: number, y: number) => ({
      px: padL + (x / maxX) * plotW,
      py: padT + plotH - (y / maxY) * plotH,
    });

    return (
      <div className="space-y-3 text-xs">
        <div className="rounded-lg border border-slate-700 bg-slate-950 p-2">
          <div className="mb-1 text-center font-semibold text-slate-200">
            {mode === 'A' ? 'Graph: Potential Difference V (V) vs Length l (cm)' : 'Graph: Voltage V (V) vs Current I (A)'}
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full rounded bg-slate-900">
            {/* Grid */}
            {[0.25, 0.5, 0.75, 1].map((f) => (
              <g key={f}>
                <line
                  x1={padL}
                  y1={padT + plotH * (1 - f)}
                  x2={W - padR}
                  y2={padT + plotH * (1 - f)}
                  stroke="#1e293b"
                />
                <line
                  x1={padL + plotW * f}
                  y1={padT}
                  x2={padL + plotW * f}
                  y2={H - padB}
                  stroke="#1e293b"
                />
              </g>
            ))}
            {/* Axes */}
            <line x1={padL} y1={padT} x2={padL} y2={H - padB} stroke="#94a3b8" strokeWidth={1.5} />
            <line x1={padL} y1={H - padB} x2={W - padR} y2={H - padB} stroke="#94a3b8" strokeWidth={1.5} />

            <text x={W / 2} y={H - 6} textAnchor="middle" fill="#cbd5e1" fontSize="10">
              {mode === 'A' ? 'Length l (cm) →' : 'Current I (A) →'}
            </text>
            <text
              x={12}
              y={H / 2}
              textAnchor="middle"
              fill="#cbd5e1"
              fontSize="10"
              transform={`rotate(-90 12 ${H / 2})`}
            >
              V_corr (V) →
            </text>

            {/* Best-fit line */}
            {fit && (
              <line
                x1={toPx(0, Math.max(0, fit.intercept)).px}
                y1={toPx(0, Math.max(0, fit.intercept)).py}
                x2={toPx(maxX * 0.95, fit.slope * maxX * 0.95 + fit.intercept).px}
                y2={toPx(maxX * 0.95, fit.slope * maxX * 0.95 + fit.intercept).py}
                stroke="#38bdf8"
                strokeWidth={2}
                strokeDasharray="4 2"
              />
            )}

            {/* Points */}
            {pts.map((p, idx) => {
              const { px, py } = toPx(p.x, p.y);
              return <circle key={idx} cx={px} cy={py} r={4} fill="#facc15" stroke="#0f172a" strokeWidth={1.2} />;
            })}
          </svg>
        </div>

        <div className="rounded-lg border border-slate-700 bg-slate-950/80 p-3 space-y-1.5">
          {mode === 'A' ? (
            <>
              <div className="font-semibold text-sky-300">Board Calculations (Part A)</div>
              <div>
                Slope <span className="font-mono">S = ΔV / Δl</span> ={' '}
                <span className="font-mono text-white">
                  {fitA ? `${fitA.slope.toFixed(4)} V/cm` : 'Record ≥ 2 readings'}
                </span>
              </div>
              <div>
                Mean Current <span className="font-mono">I</span> ={' '}
                <span className="font-mono text-white">{readingsA.length ? `${meanIA.toFixed(2)} A` : '--'}</span>
              </div>
              <div className="border-t border-slate-800 pt-1.5 text-emerald-300 font-semibold">
                λ = S / I ={' '}
                <span className="font-mono">
                  {lambdaOhmPerCm ? `${lambdaOhmPerCm.toFixed(4)} Ω/cm (${(lambdaOhmPerCm * 100).toFixed(2)} Ω/m)` : '--'}
                </span>
              </div>
            </>
          ) : (
            <>
              <div className="font-semibold text-sky-300">Board Calculations (Part B: Ohm's Law)</div>
              <div>
                Slope <span className="font-mono">R = ΔV / ΔI</span> ={' '}
                <span className="font-mono text-white">
                  {fitB ? `${fitB.slope.toFixed(2)} Ω` : 'Record ≥ 2 readings'}
                </span>
              </div>
              <div className="border-t border-slate-800 pt-1.5 text-emerald-300 font-semibold">
                Mean R = V / I = <span className="font-mono">{meanRB ? `${meanRB.toFixed(2)} Ω` : '--'}</span>
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // Board-style written journal / notes tab
  return (
    <div className="space-y-3 text-xs leading-relaxed text-slate-200">
      <div className="rounded-lg border border-amber-500/40 bg-amber-950/20 p-3">
        <div className="font-bold text-amber-300">AIM (Class 12 Board Practical)</div>
        <p className="mt-1">
          To determine the resistance per unit length (λ) of a given resistance wire and to verify Ohm's Law by plotting
          a V vs I graph.
        </p>
      </div>

      <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-3">
        <div className="font-bold text-sky-300">APPARATUS REQUIRED</div>
        <ul className="mt-1 list-disc pl-4 text-slate-300 space-y-0.5">
          <li>A 100 cm resistance wire AB mounted on a wooden board</li>
          <li>D.C. Battery Eliminator (2V–12V), One-way Plug Key (K)</li>
          <li>D.C. Ammeter (0–3 A, LC = 0.02 A) in series</li>
          <li>D.C. Voltmeter (0–5 V, LC = 0.05 V) in parallel</li>
          <li>Standard Resistor (R = {STANDARD_RESISTOR_OHMS.toFixed(1)} Ω), Sliding Jockey (C), Connecting wires</li>
        </ul>
      </div>

      <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-3">
        <div className="font-bold text-sky-300">FORMULAE & ZERO ERROR</div>
        <div className="mt-1 space-y-1 font-mono text-[11px] text-slate-200">
          <div>V_corr = V_obs − (Zero Error e_V)</div>
          <div>I_corr = I_obs − (Zero Error e_I)</div>
          <div>Slope S = ΔV / Δl (V/cm)</div>
          <div className="text-emerald-300">λ = S / I (Ω/cm)</div>
          <div className="text-amber-300">Ohm's Law: V / I = R (constant)</div>
        </div>
      </div>

      <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-3">
        <div className="font-bold text-sky-300">PRECAUTIONS (FOR BOARD EXAM)</div>
        <ul className="mt-1 list-disc pl-4 text-slate-300 space-y-0.5">
          <li>Ensure all terminal screws are tight and clean.</li>
          <li>Always note zero error of both meters with Key K open.</li>
          <li>Remove the plug key between readings so the wire does not heat up.</li>
          <li>Do not drag the jockey harshly; tap it gently at the desired mark.</li>
        </ul>
      </div>
    </div>
  );
};
