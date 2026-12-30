export type PartMode = 'A' | 'B';
export type CameraPreset = 'bench' | 'meters' | 'bridge' | 'source';

export interface TerminalDef {
  id: string;
  label: string;
  device: string;
  polarity: '+' | '−' | 'neutral';
  hint: string;
}

export interface WireStepDef {
  step: number;
  from: string;
  to: string;
  color: string;
  colorName: string;
  title: string;
  instruction: string;
  why: string;
}

export interface ApparatusInfo {
  id: string;
  name: string;
  symbol: string;
  badgeColor: string;
  role: string;
  connectionRule: string;
  leastCount?: string;
}

export interface ReadingA {
  sNo: number;
  lengthCm: number;
  vObs: number;
  vCorr: number;
  iObs: number;
  iCorr: number;
}

export interface ReadingB {
  sNo: number;
  sourceV: number;
  lengthCm: number;
  vObs: number;
  vCorr: number;
  iObs: number;
  iCorr: number;
  resistance: number;
}

export interface VivaQuestion {
  id: string;
  milestone: 'wiring' | 'zero_error' | 'readings' | 'manual';
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const TERMINALS: Record<string, TerminalDef> = {
  bat_pos: {
    id: 'bat_pos',
    label: 'Battery (+)',
    device: 'D.C. Source (Battery Eliminator)',
    polarity: '+',
    hint: 'Positive red terminal of the D.C. power supply.',
  },
  bat_neg: {
    id: 'bat_neg',
    label: 'Battery (−)',
    device: 'D.C. Source (Battery Eliminator)',
    polarity: '−',
    hint: 'Negative black terminal where current returns.',
  },
  amm_pos: {
    id: 'amm_pos',
    label: 'Ammeter (+)',
    device: 'D.C. Ammeter (0–3 A)',
    polarity: '+',
    hint: 'Ammeter measures current in SERIES. Current enters through (+).',
  },
  amm_neg: {
    id: 'amm_neg',
    label: 'Ammeter (−)',
    device: 'D.C. Ammeter (0–3 A)',
    polarity: '−',
    hint: 'Negative terminal of Ammeter.',
  },
  res_t1: {
    id: 'res_t1',
    label: 'Resistor (T1)',
    device: 'Standard Resistor (R = 2.0 Ω)',
    polarity: 'neutral',
    hint: 'Left terminal of the 2.0 Ω standard resistor (non-polar).',
  },
  res_t2: {
    id: 'res_t2',
    label: 'Resistor (T2)',
    device: 'Standard Resistor (R = 2.0 Ω)',
    polarity: 'neutral',
    hint: 'Right terminal of the 2.0 Ω standard resistor.',
  },
  wire_a: {
    id: 'wire_a',
    label: 'Wire End A (0 cm)',
    device: '100 cm Resistance Wire AB',
    polarity: 'neutral',
    hint: 'Zero-cm brass block (End A) of the 100 cm resistance wire.',
  },
  wire_b: {
    id: 'wire_b',
    label: 'Wire End B (100 cm)',
    device: '100 cm Resistance Wire AB',
    polarity: 'neutral',
    hint: '100-cm brass block (End B) of the 100 cm resistance wire.',
  },
  key_1: {
    id: 'key_1',
    label: 'Plug Key (K1)',
    device: 'One-Way Plug Key (K)',
    polarity: 'neutral',
    hint: 'First terminal of the plug key switch.',
  },
  key_2: {
    id: 'key_2',
    label: 'Plug Key (K2)',
    device: 'One-Way Plug Key (K)',
    polarity: 'neutral',
    hint: 'Second terminal of the plug key switch.',
  },
  volt_pos: {
    id: 'volt_pos',
    label: 'Voltmeter (+)',
    device: 'D.C. Voltmeter (0–5 V)',
    polarity: '+',
    hint: 'Voltmeter measures potential difference in PARALLEL across wire AC.',
  },
  volt_neg: {
    id: 'volt_neg',
    label: 'Voltmeter (−)',
    device: 'D.C. Voltmeter (0–5 V)',
    polarity: '−',
    hint: 'Negative terminal of Voltmeter, connected to sliding Jockey C.',
  },
  jockey_c: {
    id: 'jockey_c',
    label: 'Sliding Jockey (C)',
    device: 'Sliding Jockey (C)',
    polarity: 'neutral',
    hint: 'Movable brass contact that slides along Wire AB (10–100 cm).',
  },
};

export const WIRE_STEPS: WireStepDef[] = [
  {
    step: 1,
    from: 'bat_pos',
    to: 'amm_pos',
    color: '#ef4444',
    colorName: 'RED',
    title: 'Battery (+) → Ammeter (+)',
    instruction: 'Connect RED wire from D.C. Source (+) to Ammeter (+).',
    why: 'An Ammeter has very low resistance and is always connected in SERIES, with (+) facing the battery (+).',
  },
  {
    step: 2,
    from: 'amm_neg',
    to: 'res_t1',
    color: '#3b82f6',
    colorName: 'BLUE',
    title: 'Ammeter (−) → Resistor (T1)',
    instruction: 'Connect BLUE wire from Ammeter (−) to Standard Resistor (T1).',
    why: 'Current continues in series through the 2.0 Ω resistor to limit total current and prevent wire heating.',
  },
  {
    step: 3,
    from: 'res_t2',
    to: 'wire_a',
    color: '#eab308',
    colorName: 'YELLOW',
    title: 'Resistor (T2) → Wire End A',
    instruction: 'Connect YELLOW wire from Standard Resistor (T2) to Wire End A (0 cm).',
    why: 'Sends the steady series current into the 0 cm end of the 100 cm resistance wire AB.',
  },
  {
    step: 4,
    from: 'wire_b',
    to: 'key_1',
    color: '#22c55e',
    colorName: 'GREEN',
    title: 'Wire End B → Plug Key (K1)',
    instruction: 'Connect GREEN wire from Wire End B (100 cm) to Plug Key (K1).',
    why: 'Routes the current out of the 100 cm end of the wire into the switch.',
  },
  {
    step: 5,
    from: 'key_2',
    to: 'bat_neg',
    color: '#94a3b8',
    colorName: 'BLACK',
    title: 'Plug Key (K2) → Battery (−)',
    instruction: 'Connect BLACK wire from Plug Key (K2) back to D.C. Source (−).',
    why: 'Completes the main series loop. Current only flows when the plug key is inserted.',
  },
  {
    step: 6,
    from: 'volt_pos',
    to: 'wire_a',
    color: '#f97316',
    colorName: 'ORANGE',
    title: 'Voltmeter (+) → Wire End A',
    instruction: 'Connect ORANGE wire from Voltmeter (+) to Wire End A (0 cm).',
    why: 'A Voltmeter has very high resistance and is connected in PARALLEL across the wire segment AC.',
  },
  {
    step: 7,
    from: 'volt_neg',
    to: 'jockey_c',
    color: '#06b6d4',
    colorName: 'CYAN',
    title: 'Voltmeter (−) → Sliding Jockey (C)',
    instruction: 'Connect CYAN lead from Voltmeter (−) to Sliding Jockey (C).',
    why: 'Sliding Jockey C lets you vary the tapped length l (from 0 cm to C) and read V across that length.',
  },
];

export const APPARATUS_GUIDE: ApparatusInfo[] = [
  {
    id: 'ammeter',
    name: 'D.C. Ammeter (A)',
    symbol: 'A',
    badgeColor: '#ef4444',
    role: 'Measures electric current (I) in Amperes.',
    connectionRule: 'Always connected in SERIES. Has very low resistance so it does not block current.',
    leastCount: '0.02 A (Range 0–3 A)',
  },
  {
    id: 'voltmeter',
    name: 'D.C. Voltmeter (V)',
    symbol: 'V',
    badgeColor: '#3b82f6',
    role: 'Measures potential difference (V) in Volts across length l.',
    connectionRule: 'Always connected in PARALLEL across the two points being measured. Has very high resistance.',
    leastCount: '0.05 V (Range 0–5 V)',
  },
  {
    id: 'resistor',
    name: 'Standard Resistor (R = 2.0 Ω)',
    symbol: 'R',
    badgeColor: '#f59e0b',
    role: 'Known fixed resistance in series with Wire AB.',
    connectionRule: 'Non-polar (T1/T2 can be swapped). Keeps current safe so the wire does not overheat.',
  },
  {
    id: 'bridge',
    name: '100 cm Wire AB & Jockey (C)',
    symbol: 'AB',
    badgeColor: '#eab308',
    role: 'Uniform resistance wire mounted along a 0–100 cm meter scale.',
    connectionRule: 'Jockey C taps any length l from End A without cutting the wire.',
    leastCount: '0.1 cm (1 mm)',
  },
  {
    id: 'key',
    name: 'One-Way Plug Key (K)',
    symbol: 'K',
    badgeColor: '#22c55e',
    role: 'Acts as the circuit switch.',
    connectionRule: 'Keep OPEN while checking zero error or between readings; insert plug ONLY while taking a reading.',
  },
];

export const VIVA_QUESTIONS: VivaQuestion[] = [
  {
    id: 'viva_series_parallel',
    milestone: 'wiring',
    question: 'Why is the Ammeter connected in series while the Voltmeter is connected in parallel?',
    options: [
      'Ammeter has very low resistance (needs full circuit current); Voltmeter has very high resistance (measures potential difference across two points).',
      'Ammeter has very high resistance to block current; Voltmeter has low resistance.',
      'Both have equal resistance, it is only a convention.',
      'Voltmeter must be in series so it can read zero error.',
    ],
    correctIndex: 0,
    explanation:
      'An ideal ammeter has zero resistance so it does not alter circuit current in series. An ideal voltmeter has infinite resistance so it draws negligible current when placed in parallel.',
  },
  {
    id: 'viva_zero_error',
    milestone: 'zero_error',
    question: 'With the plug key OPEN, your Voltmeter needle rests at +0.05 V. How do you correct your readings?',
    options: [
      'Add 0.05 V to every observed Voltmeter reading.',
      'Subtract 0.05 V from every observed Voltmeter reading (V_corr = V_obs − e_V).',
      'Ignore it because +0.05 V is smaller than 0.1 V.',
      'Multiply every reading by 0.05.',
    ],
    correctIndex: 1,
    explanation:
      'A positive zero error (+0.05 V) means the meter already reads 0.05 V too high before any voltage is applied, so you subtract +0.05 V from every observed reading.',
  },
  {
    id: 'viva_key_out',
    milestone: 'readings',
    question: 'Why should you take the plug out of Key K between readings instead of leaving it closed?',
    options: [
      'To save battery voltage only.',
      'Continuous current heats up the wire AB, which increases its resistance R and spoils Ohm’s law linearity.',
      'The jockey stops sliding if the key is left in.',
      'Zero error changes if the key stays in.',
    ],
    correctIndex: 1,
    explanation:
      'According to Joule’s law (H = I²Rt), prolonged current heats the metallic wire. Higher temperature increases resistance (R ∝ T), causing V/I to drift.',
  },
  {
    id: 'viva_ohms_law',
    milestone: 'manual',
    question: 'What does a straight-line V vs I graph passing through the origin prove?',
    options: [
      'Resistance increases with current.',
      'V ∝ I at constant temperature — verifying Ohm’s Law, where slope V/I = constant resistance R.',
      'Current is independent of voltage.',
      'The wire has zero resistance.',
    ],
    correctIndex: 1,
    explanation:
      'At constant temperature, V = IR is linear with zero intercept. A straight line through (0, 0) confirms constant resistance R = ΔV / ΔI.',
  },
];

export const STANDARD_RESISTOR_OHMS = 2.0;
export const VOLTMETER_LEAST_COUNT = 0.05;
export const AMMETER_LEAST_COUNT = 0.02;

export function quantize(value: number, leastCount: number): number {
  return Math.round(value / leastCount) * leastCount;
}

export interface SimState {
  allWiresConnected: boolean;
  keyClosed: boolean;
  sourceV: number;
  jockeyCm: number;
  trueLambda: number; // Ω/cm (typically ~0.045)
  zeroErrorV: number; // e.g., +0.05 V
  zeroErrorI: number; // e.g., 0.00 A
}

export function computeReadings(sim: SimState) {
  if (!sim.allWiresConnected || !sim.keyClosed) {
    return {
      vTrue: 0,
      iTrue: 0,
      vObs: sim.zeroErrorV,
      iObs: sim.zeroErrorI,
      vCorr: 0,
      iCorr: 0,
    };
  }
  const rWireTotal = sim.trueLambda * 100; // 100 cm wire
  const rInternal = 0.2; // small battery internal + contact resistance
  const rTotal = STANDARD_RESISTOR_OHMS + rWireTotal + rInternal;
  const iTrue = sim.sourceV / rTotal;
  const vTrue = iTrue * (sim.trueLambda * sim.jockeyCm);

  const vObs = quantize(vTrue + sim.zeroErrorV, VOLTMETER_LEAST_COUNT);
  const iObs = quantize(iTrue + sim.zeroErrorI, AMMETER_LEAST_COUNT);
  return {
    vTrue,
    iTrue,
    vObs: Number(vObs.toFixed(2)),
    iObs: Number(iObs.toFixed(2)),
    vCorr: Number((vObs - sim.zeroErrorV).toFixed(2)),
    iCorr: Number((iObs - sim.zeroErrorI).toFixed(2)),
  };
}
