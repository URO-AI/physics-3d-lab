import { useMemo, useState } from 'react';
import {
  APPARATUS_GUIDE,
  type CameraPreset,
  type PartMode,
  type ReadingA,
  type ReadingB,
  TERMINALS,
  VIVA_QUESTIONS,
  type VivaQuestion,
  WIRE_STEPS,
  computeReadings,
} from './physics/experimentData';
import { type ConnectedWire, LabScene3D } from './components/LabScene3D';
import { MirrorScaleModal } from './components/MirrorScaleModal';
import { BoardRecordPanel } from './components/BoardRecordPanel';
import { VivaPopup } from './components/VivaPopup';
import {
  BookOpen,
  Eye,
  Table2,
  LineChart,
  FileText,
  GraduationCap,
  Zap,
  Undo2,
  RotateCcw,
  Target,
  AlertTriangle,
  HelpCircle,
  X,
  Check,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

interface ErrorDialogState {
  title: string;
  message: string;
  showHint?: boolean;
}

export function App() {
  const [mode, setMode] = useState<PartMode>('A');
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('bench');
  const [showGuide, setShowGuide] = useState(true);
  const [guideTab, setGuideTab] = useState<'steps' | 'apparatus'>('steps');
  const [rightTab, setRightTab] = useState<'table' | 'graph' | 'record' | null>(null);
  const [showScaleModal, setShowScaleModal] = useState(false);

  // Circuit & apparatus state
  const [connectedWires, setConnectedWires] = useState<ConnectedWire[]>([]);
  const [selectedTerminal, setSelectedTerminal] = useState<string | null>(null);
  const [jockeyCm, setJockeyCm] = useState(30);
  const [sourceV, setSourceV] = useState(4.0);
  const [keyClosed, setKeyClosed] = useState(false);
  const [showFlow, setShowFlow] = useState(true);

  // Hidden physical properties (constant per wire)
  const [trueLambda, setTrueLambda] = useState(0.045);
  const zeroErrorV = 0.05; // Realistic +0.05 V off-zero reading on Voltmeter
  const zeroErrorI = 0.0;

  // Progress & data
  const [zeroErrorNoted, setZeroErrorNoted] = useState(false);
  const [readingsA, setReadingsA] = useState<ReadingA[]>([]);
  const [readingsB, setReadingsB] = useState<ReadingB[]>([]);

  // Feedback & Viva
  const [toast, setToast] = useState<string | null>(null);
  const [errorDialog, setErrorDialog] = useState<ErrorDialogState | null>(null);
  const [activeViva, setActiveViva] = useState<VivaQuestion | null>(null);
  const [vivaIndex, setVivaIndex] = useState(0);
  const [askedMilestones, setAskedMilestones] = useState<Record<string, boolean>>({});

  const allWiresConnected = connectedWires.length >= WIRE_STEPS.length;
  const nextWireStep = !allWiresConnected ? WIRE_STEPS[connectedWires.length] : null;

  const simReadings = useMemo(
    () =>
      computeReadings({
        allWiresConnected,
        keyClosed,
        sourceV,
        jockeyCm,
        trueLambda,
        zeroErrorV,
        zeroErrorI,
      }),
    [allWiresConnected, keyClosed, sourceV, jockeyCm, trueLambda]
  );

  const showToastMsg = (msg: string) => {
    setToast(msg);
  };

  const triggerMilestoneViva = (milestone: VivaQuestion['milestone']) => {
    if (askedMilestones[milestone]) return;
    const q = VIVA_QUESTIONS.find((item) => item.milestone === milestone);
    if (q) {
      setAskedMilestones((prev) => ({ ...prev, [milestone]: true }));
      setActiveViva(q);
    }
  };

  const handleConnectWireStep = (stepIndex: number) => {
    if (stepIndex !== connectedWires.length) return;
    const step = WIRE_STEPS[stepIndex];
    const nextWires = [...connectedWires, { from: step.from, to: step.to, color: step.color }];
    setConnectedWires(nextWires);
    setSelectedTerminal(null);
    showToastMsg(`Connected: ${step.title}`);

    if (nextWires.length === WIRE_STEPS.length) {
      setTimeout(() => triggerMilestoneViva('wiring'), 350);
    }
  };

  const handleTerminalClick = (terminalId: string) => {
    if (allWiresConnected) {
      showToastMsg('All 7 wires are already connected! Use Undo Wire or Reset Wires to modify.');
      return;
    }

    if (!selectedTerminal) {
      setSelectedTerminal(terminalId);
      const info = TERMINALS[terminalId];
      showToastMsg(`Selected ${info.label}. Now tap the matching terminal.`);
      return;
    }

    if (selectedTerminal === terminalId) {
      setSelectedTerminal(null);
      return;
    }

    // Check against next expected wire step
    const expected = WIRE_STEPS[connectedWires.length];
    const matchesForward = selectedTerminal === expected.from && terminalId === expected.to;
    const matchesReverse = selectedTerminal === expected.to && terminalId === expected.from;

    if (matchesForward || matchesReverse) {
      handleConnectWireStep(connectedWires.length);
    } else {
      const a = TERMINALS[selectedTerminal];
      const b = TERMINALS[terminalId];
      setSelectedTerminal(null);
      setErrorDialog({
        title: 'Incorrect Wire Connection',
        message: `You tried connecting ${a.label} to ${b.label}. For Step ${expected.step} of 7, connect ${expected.title}. (${expected.why})`,
        showHint: true,
      });
    }
  };

  const handleNoteZeroError = () => {
    if (keyClosed) {
      setErrorDialog({
        title: 'Open Plug Key First!',
        message:
          'You cannot check Zero Error while current is flowing! Open Key K first so current is zero, then inspect the resting meter needles.',
      });
      return;
    }
    setZeroErrorNoted(true);
    setErrorDialog({
      title: 'Zero Error Noted (+0.05 V)',
      message: `With Key K OPEN (no current), the Voltmeter needle sits at +${zeroErrorV.toFixed(
        2
      )} V instead of 0.00 V, and Ammeter is at 0.00 A.\n\nRule: Positive zero error means the meter reads too high, so we SUBTRACT 0.05 V from every observed Voltmeter reading (V_corr = V_obs − 0.05 V). The Observation Table does this automatically for you.`,
    });
    setTimeout(() => triggerMilestoneViva('zero_error'), 400);
  };

  const handleRecordData = () => {
    if (!allWiresConnected) {
      const missing = WIRE_STEPS.length - connectedWires.length;
      setErrorDialog({
        title: 'Circuit Wiring Incomplete',
        message: `${missing} wire${missing > 1 ? 's are' : ' is'} still missing. Finish connecting all 7 wires before taking readings.`,
        showHint: true,
      });
      return;
    }

    if (!zeroErrorNoted) {
      setErrorDialog({
        title: 'Check Zero Error First',
        message:
          'Look closely at the Voltmeter with Key K OPEN — it is reading +0.05 V! Click "Zero Error" first so you do not record an off-zero error into your board table.',
      });
      return;
    }

    if (!keyClosed) {
      setErrorDialog({
        title: 'Plug Key K is OPEN',
        message:
          'No current is flowing because the brass plug is out of Key K. Insert the plug (click Key: OPEN) before recording a reading.',
      });
      return;
    }

    if (mode === 'A') {
      if (readingsA.some((r) => Math.abs(r.lengthCm - jockeyCm) < 0.2)) {
        setErrorDialog({
          title: 'Duplicate Length',
          message: `You already recorded a reading at l = ${jockeyCm.toFixed(
            1
          )} cm. Slide Jockey C to a new position (e.g., 20, 40, 60, 80, 100 cm).`,
        });
        return;
      }
      const next: ReadingA = {
        sNo: readingsA.length + 1,
        lengthCm: Number(jockeyCm.toFixed(1)),
        vObs: simReadings.vObs,
        vCorr: simReadings.vCorr,
        iObs: simReadings.iObs,
        iCorr: simReadings.iCorr,
      };
      const updated = [...readingsA, next];
      setReadingsA(updated);
      setRightTab('table');
      showToastMsg(
        `Recorded #${next.sNo}: l=${next.lengthCm} cm, V_corr=${next.vCorr.toFixed(2)} V, I=${next.iCorr.toFixed(
          2
        )} A. Remove Key K before next reading!`
      );
      if (updated.length === 3) {
        setTimeout(() => triggerMilestoneViva('readings'), 350);
      }
    } else {
      if (readingsB.some((r) => Math.abs(r.sourceV - sourceV) < 0.1)) {
        setErrorDialog({
          title: 'Duplicate Supply Voltage',
          message: `You already recorded a reading at ${sourceV.toFixed(
            1
          )} V. Change the D.C. Source voltage (2V, 4V, 6V, 8V, 10V, 12V) while keeping Jockey C fixed.`,
        });
        return;
      }
      const rVal = simReadings.iCorr > 0 ? simReadings.vCorr / simReadings.iCorr : 0;
      const next: ReadingB = {
        sNo: readingsB.length + 1,
        sourceV,
        lengthCm: Number(jockeyCm.toFixed(1)),
        vObs: simReadings.vObs,
        vCorr: simReadings.vCorr,
        iObs: simReadings.iObs,
        iCorr: simReadings.iCorr,
        resistance: Number(rVal.toFixed(2)),
      };
      setReadingsB((prev) => [...prev, next]);
      setRightTab('table');
      showToastMsg(
        `Recorded Ohm's Law #${next.sNo}: V=${next.vCorr.toFixed(2)} V, I=${next.iCorr.toFixed(2)} A, R=${next.resistance.toFixed(
          2
        )} Ω.`
      );
    }
  };

  const handleNewWire = () => {
    const newLam = Number((0.035 + Math.random() * 0.025).toFixed(3));
    setTrueLambda(newLam);
    setReadingsA([]);
    setReadingsB([]);
    setKeyClosed(false);
    showToastMsg('Loaded a new resistance wire with a different unknown λ! Record new readings to find it.');
  };

  const activeCount = mode === 'A' ? readingsA.length : readingsB.length;
  const currentStage = !allWiresConnected
    ? 1
    : !zeroErrorNoted
      ? 2
      : !keyClosed && activeCount === 0
        ? 3
        : activeCount < 5
          ? 4
          : 5;

  return (
    <div className="lab-shell">
      {/* 3D Bench */}
      <LabScene3D
        connectedWires={connectedWires}
        selectedTerminal={selectedTerminal}
        onTerminalClick={handleTerminalClick}
        jockeyCm={jockeyCm}
        sourceV={sourceV}
        keyClosed={keyClosed}
        vObs={simReadings.vObs}
        iObs={simReadings.iObs}
        showFlow={showFlow}
        cameraPreset={cameraPreset}
        highlightedStepIndex={!allWiresConnected ? connectedWires.length : null}
        onKeyToggle={() => setKeyClosed((k) => !k)}
      />

      {/* Top Header */}
      <header className="lab-header">
        <div className="header-group">
          <span className="badge-class">CLASS XII</span>
          <span className="lab-title">Exp 1: Resistance of a Wire (λ) &amp; Ohm's Law</span>
        </div>

        <div className="pill-tabs">
          <button className={`pill-tab ${mode === 'A' ? 'active' : ''}`} onClick={() => setMode('A')}>
            Part A · Wire λ
          </button>
          <button className={`pill-tab ${mode === 'B' ? 'active' : ''}`} onClick={() => setMode('B')}>
            Part B · Ohm's Law
          </button>
        </div>

        <div className="header-group">
          <div className="pill-tabs">
            {(['bench', 'meters', 'bridge', 'source'] as CameraPreset[]).map((cam) => (
              <button
                key={cam}
                className={`pill-tab ${cameraPreset === cam ? 'active' : ''}`}
                onClick={() => setCameraPreset(cam)}
              >
                {cam === 'bench' ? 'Bench' : cam === 'meters' ? 'Meters' : cam === 'bridge' ? 'Wire AB' : 'Source'}
              </button>
            ))}
          </div>

          <button
            className={`tool-btn ${showGuide ? 'active' : ''}`}
            onClick={() =>
              setShowGuide((s) => {
                const next = !s;
                if (next && window.innerWidth <= 768) setRightTab(null);
                return next;
              })
            }
          >
            <BookOpen className="h-3.5 w-3.5" /> Guide
          </button>
          <button className="tool-btn" onClick={() => setShowScaleModal(true)}>
            <Eye className="h-3.5 w-3.5" /> Scale
          </button>
          <button
            className={`tool-btn ${rightTab === 'table' ? 'active' : ''}`}
            onClick={() =>
              setRightTab((t) => {
                const next = t === 'table' ? null : 'table';
                if (next && window.innerWidth <= 768) setShowGuide(false);
                return next;
              })
            }
          >
            <Table2 className="h-3.5 w-3.5" /> Table
          </button>
          <button
            className={`tool-btn ${rightTab === 'graph' ? 'active' : ''}`}
            onClick={() =>
              setRightTab((t) => {
                const next = t === 'graph' ? null : 'graph';
                if (next && window.innerWidth <= 768) setShowGuide(false);
                return next;
              })
            }
          >
            <LineChart className="h-3.5 w-3.5" /> Graph
          </button>
          <button
            className={`tool-btn ${rightTab === 'record' ? 'active' : ''}`}
            onClick={() =>
              setRightTab((t) => {
                const next = t === 'record' ? null : 'record';
                if (next && window.innerWidth <= 768) setShowGuide(false);
                return next;
              })
            }
          >
            <FileText className="h-3.5 w-3.5" /> Notes
          </button>
          <button
            className="tool-btn"
            onClick={() => {
              setActiveViva(VIVA_QUESTIONS[vivaIndex]);
            }}
          >
            <GraduationCap className="h-3.5 w-3.5" /> Viva
          </button>
        </div>
      </header>

      {/* Clean Centered Stepper (never clips) */}
      <div className="stepper-bar">
        {[
          { id: 1, label: `Wire up (${connectedWires.length}/7)` },
          { id: 2, label: 'Zero Error' },
          { id: 3, label: 'Insert Key K' },
          { id: 4, label: `Readings (${activeCount}/5)` },
          { id: 5, label: 'Graph & Result' },
        ].map((st) => {
          const isDone = st.id < currentStage || (st.id === 5 && activeCount >= 5);
          const isCurr = st.id === currentStage && !isDone;
          return (
            <div key={st.id} className={`step-chip ${isDone ? 'done' : isCurr ? 'current' : ''}`}>
              {isDone ? <Check className="h-3 w-3" /> : <span>{st.id}.</span>}
              <span>{st.label}</span>
            </div>
          );
        })}
      </div>

      {/* Left Panel: Practical Manual & Apparatus Guide */}
      {showGuide && (
        <aside className="side-panel left">
          <div className="panel-header">
            <span>Practical Guide</span>
            <button className="btn-muted" style={{ padding: '2px 7px' }} onClick={() => setShowGuide(false)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex gap-1.5 border-b border-slate-800 p-2">
            <button
              className={`pill-tab flex-1 ${guideTab === 'steps' ? 'active' : ''}`}
              onClick={() => setGuideTab('steps')}
            >
              Steps
            </button>
            <button
              className={`pill-tab flex-1 ${guideTab === 'apparatus' ? 'active' : ''}`}
              onClick={() => setGuideTab('apparatus')}
            >
              Know Apparatus
            </button>
          </div>

          <div className="panel-body space-y-3 text-xs">
            {guideTab === 'steps' ? (
              <>
                <div className="rounded-lg border border-slate-700 bg-slate-950/70 p-2.5">
                  <div className="font-bold text-sky-300">
                    {mode === 'A' ? 'PART A: Determine λ (Ω/cm)' : 'PART B: Verify Ohm’s Law'}
                  </div>
                  <p className="mt-1 text-slate-300">
                    {mode === 'A'
                      ? 'Keep D.C. Source fixed (e.g. 4.0 V). Slide Jockey C to 5 lengths (20–100 cm) and record V and I.'
                      : 'Keep Jockey C fixed (e.g. 100 cm). Vary D.C. Source (2V → 12V) and record V and I.'}
                  </p>
                </div>

                {nextWireStep ? (
                  <div className="rounded-lg border border-sky-500/40 bg-slate-950 p-3 space-y-2">
                    <div className="text-[11px] font-bold text-sky-400">
                      WIRING STEP {nextWireStep.step} OF {WIRE_STEPS.length}
                    </div>
                    <div className="text-sm font-bold text-white">{nextWireStep.title}</div>
                    <p className="text-slate-300">{nextWireStep.instruction}</p>
                    <div className="rounded bg-slate-900 p-2 text-[11px] text-amber-200">
                      <strong>Why:</strong> {nextWireStep.why}
                    </div>
                    <button
                      onClick={() => handleConnectWireStep(connectedWires.length)}
                      className="btn-success w-full"
                    >
                      Connect This Wire ({nextWireStep.colorName})
                    </button>
                  </div>
                ) : (
                  <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/40 p-3 space-y-1.5">
                    <div className="font-bold text-emerald-300">All 7 Wires Connected!</div>
                    <ol className="list-disc pl-4 text-slate-200 space-y-1">
                      <li>
                        With <strong>Key: OPEN</strong>, click <strong>Zero Error</strong> to note the Voltmeter's
                        +0.05 V offset.
                      </li>
                      <li>
                        Click <strong>Key: OPEN</strong> to insert the plug (<strong>CLOSED</strong>).
                      </li>
                      <li>
                        {mode === 'A'
                          ? 'Slide Jockey C to 20, 40, 60, 80, 100 cm and click Record Reading.'
                          : 'Change D.C. Source voltage (2V–12V) and click Record Reading.'}
                      </li>
                      <li>Open Key K between readings so the wire stays cool.</li>
                    </ol>
                  </div>
                )}

                <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-2.5 flex items-center justify-between">
                  <span className="text-slate-300">Try another unknown wire:</span>
                  <button onClick={handleNewWire} className="btn-muted">
                    New Wire
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                {APPARATUS_GUIDE.map((item) => (
                  <div key={item.id} className="rounded-lg border border-slate-700 bg-slate-950/75 p-2.5">
                    <div className="flex items-center gap-2 font-bold text-white">
                      <span
                        className="inline-flex h-5 w-6 items-center justify-center rounded text-[11px] font-bold text-white"
                        style={{ backgroundColor: item.badgeColor }}
                      >
                        {item.symbol}
                      </span>
                      {item.name}
                    </div>
                    <p className="mt-1 text-slate-300">{item.role}</p>
                    <p className="mt-1 text-[11px] text-sky-300">{item.connectionRule}</p>
                    {item.leastCount && (
                      <div className="mt-1 text-[11px] font-mono text-amber-300">LC: {item.leastCount}</div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      )}

      {/* Right Panel: Single Non-Overlapping Panel */}
      {rightTab && (
        <aside className="side-panel right">
          <div className="panel-header">
            <span>
              {rightTab === 'table'
                ? `Observation Table (Part ${mode})`
                : rightTab === 'graph'
                  ? `Graph & Result (Part ${mode})`
                  : 'Class 12 Board Practical Notes'}
            </span>
            <button className="btn-muted" style={{ padding: '2px 7px' }} onClick={() => setRightTab(null)}>
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="panel-body">
            <BoardRecordPanel
              mode={mode}
              activeTab={rightTab}
              readingsA={readingsA}
              readingsB={readingsB}
              zeroErrorV={zeroErrorV}
              zeroErrorI={zeroErrorI}
              zeroErrorNoted={zeroErrorNoted}
              onUndoReading={() => {
                if (mode === 'A') setReadingsA((p) => p.slice(0, -1));
                else setReadingsB((p) => p.slice(0, -1));
              }}
              onClearTable={() => {
                if (mode === 'A') setReadingsA([]);
                else setReadingsB([]);
              }}
            />
          </div>
        </aside>
      )}

      {/* Bottom Apparatus Control Dock */}
      <footer className="control-dock">
        <div className="dock-group">
          <span className="font-semibold text-slate-300">Jockey (C):</span>
          <button
            className="btn-muted"
            style={{ padding: '4px 6px' }}
            onClick={() => setJockeyCm((v) => Math.max(10, Number((v - 0.5).toFixed(1))))}
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>
          <input
            type="range"
            min={10}
            max={100}
            step={0.5}
            value={jockeyCm}
            onChange={(e) => setJockeyCm(Number(e.target.value))}
            style={{ width: 120 }}
          />
          <span className="font-mono font-bold text-sky-300" style={{ minWidth: 56 }}>
            {jockeyCm.toFixed(1)} cm
          </span>
          <button
            className="btn-muted"
            style={{ padding: '4px 6px' }}
            onClick={() => setJockeyCm((v) => Math.min(100, Number((v + 0.5).toFixed(1))))}
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="dock-group">
          <span className="font-semibold text-slate-300">D.C. Source:</span>
          <select
            value={sourceV}
            onChange={(e) => setSourceV(Number(e.target.value))}
            className="rounded-lg border border-slate-700 bg-slate-800 px-2 py-1 text-xs font-semibold text-white"
          >
            {[2, 4, 6, 8, 10, 12].map((v) => (
              <option key={v} value={v}>
                {v.toFixed(1)} V
              </option>
            ))}
          </select>
        </div>

        <button
          onClick={() => setKeyClosed((k) => !k)}
          className={keyClosed ? 'btn-success' : 'btn-danger'}
        >
          {keyClosed ? 'Key: CLOSED' : 'Key: OPEN'}
        </button>

        <button
          onClick={() => setConnectedWires((w) => w.slice(0, -1))}
          disabled={connectedWires.length === 0}
          className="btn-muted flex items-center gap-1"
        >
          <Undo2 className="h-3.5 w-3.5" /> Undo Wire
        </button>

        <button
          onClick={() => {
            setConnectedWires([]);
            setSelectedTerminal(null);
            setKeyClosed(false);
          }}
          className="btn-muted flex items-center gap-1"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reset
        </button>

        <button onClick={handleNoteZeroError} className="btn-muted flex items-center gap-1">
          <Target className="h-3.5 w-3.5 text-amber-300" /> Zero Error
        </button>

        <button
          onClick={() => setShowFlow((f) => !f)}
          className={`btn-muted flex items-center gap-1 ${showFlow ? 'text-amber-300' : ''}`}
        >
          <Zap className="h-3.5 w-3.5" /> Flow {showFlow ? 'On' : 'Off'}
        </button>

        <button onClick={handleRecordData} className="btn-primary">
          Record Reading
        </button>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div className="toast-banner flex items-start justify-between gap-3">
          <span>{toast}</span>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Friendly Error / Zero Error Modal */}
      {errorDialog && (
        <div className="modal-backdrop">
          <div className="modal-card space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2 font-bold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                <span>{errorDialog.title}</span>
              </div>
              <button onClick={() => setErrorDialog(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="text-xs leading-relaxed text-slate-200" style={{ whiteSpace: 'pre-line' }}>
              {errorDialog.message}
            </p>
            <div className="flex justify-end gap-2 pt-1">
              {errorDialog.showHint && nextWireStep && (
                <button
                  onClick={() => {
                    setErrorDialog(null);
                    setShowGuide(true);
                    setGuideTab('steps');
                    showToastMsg(`Hint: ${nextWireStep.instruction}`);
                  }}
                  className="btn-muted flex items-center gap-1"
                >
                  <HelpCircle className="h-3.5 w-3.5 text-sky-400" /> Show Hint
                </button>
              )}
              <button onClick={() => setErrorDialog(null)} className="btn-primary">
                OK, got it
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Magnified Scale Modal */}
      <MirrorScaleModal
        open={showScaleModal}
        onClose={() => setShowScaleModal(false)}
        vObs={simReadings.vObs}
        iObs={simReadings.iObs}
        jockeyCm={jockeyCm}
        zeroErrorV={zeroErrorV}
        keyClosed={keyClosed}
      />

      {/* Popup Viva Modal */}
      <VivaPopup
        question={activeViva}
        onClose={() => setActiveViva(null)}
        hasNext={vivaIndex < VIVA_QUESTIONS.length - 1}
        onNext={() => {
          const nextIdx = (vivaIndex + 1) % VIVA_QUESTIONS.length;
          setVivaIndex(nextIdx);
          setActiveViva(VIVA_QUESTIONS[nextIdx]);
        }}
      />
    </div>
  );
}

export default App;
