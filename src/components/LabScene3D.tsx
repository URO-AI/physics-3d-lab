import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { type CameraPreset, TERMINALS, WIRE_STEPS } from '../physics/experimentData';

export interface ConnectedWire {
  from: string;
  to: string;
  color: string;
}

interface LabScene3DProps {
  connectedWires: ConnectedWire[];
  selectedTerminal: string | null;
  onTerminalClick: (terminalId: string) => void;
  jockeyCm: number;
  sourceV: number;
  keyClosed: boolean;
  vObs: number;
  iObs: number;
  showFlow: boolean;
  cameraPreset: CameraPreset;
  highlightedStepIndex: number | null; // 0..6 in Practice mode
  onKeyToggle?: () => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  bench: { pos: [0.3, 9.6, 10.6], target: [0.3, 0.2, 0.3] },
  meters: { pos: [-2.4, 4.4, 5.2], target: [-2.0, 0.7, 0.8] },
  bridge: { pos: [1.6, 4.2, 4.8], target: [1.6, 0.25, 0.4] },
  source: { pos: [-1.4, 4.3, 3.6], target: [-1.2, 0.6, -2.0] },
};

function makeLabelTexture(
  title: string,
  subtitle: string,
  accent: string,
  bg = '#0f172a',
  w = 512,
  h = 160
) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, w - 8, h - 8);

  ctx.fillStyle = accent;
  ctx.fillRect(4, 4, 16, h - 8);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 40px Inter, system-ui, sans-serif';
  ctx.fillText(title, 36, 66);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 26px Inter, system-ui, sans-serif';
  ctx.fillText(subtitle, 36, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function drawMeterFace(
  ctx: CanvasRenderingContext2D,
  symbol: 'A' | 'V',
  maxVal: number,
  majorStep: number,
  reading: number,
  accent: string
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  // Header band
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(symbol === 'A' ? 'D.C. AMMETER (0–3 A)' : 'D.C. VOLTMETER (0–5 V)', w / 2, 31);

  // Scale arc
  const cx = w / 2;
  const cy = h * 0.84;
  const r = w * 0.36;
  const startAngle = Math.PI * 1.18;
  const endAngle = Math.PI * 1.82;

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAngle, endAngle);
  ctx.stroke();

  const totalTicks = symbol === 'A' ? 30 : 50;
  for (let i = 0; i <= totalTicks; i++) {
    const t = i / totalTicks;
    const ang = startAngle + t * (endAngle - startAngle);
    const isMajor = i % (symbol === 'A' ? 5 : 10) === 0;
    const len = isMajor ? 18 : 9;
    const x1 = cx + Math.cos(ang) * (r - len);
    const y1 = cy + Math.sin(ang) * (r - len);
    const x2 = cx + Math.cos(ang) * r;
    const y2 = cy + Math.sin(ang) * r;

    ctx.strokeStyle = isMajor ? '#0f172a' : '#64748b';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    if (isMajor) {
      const val = (t * maxVal).toFixed(symbol === 'A' && majorStep < 1 ? 1 : 0);
      const lx = cx + Math.cos(ang) * (r - 36);
      const ly = cy + Math.sin(ang) * (r - 36) + 7;
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 20px Inter, sans-serif';
      ctx.fillText(val, lx, ly);
    }
  }

  // Big symbol in center
  ctx.fillStyle = accent;
  ctx.font = 'bold 46px Inter, sans-serif';
  ctx.fillText(symbol, cx, cy - r * 0.32);

  // Needle
  const clamped = Math.max(-0.08 * maxVal, Math.min(maxVal, reading));
  const frac = clamped / maxVal;
  const nAng = startAngle + frac * (endAngle - startAngle);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(nAng) * (r - 8), cy + Math.sin(nAng) * (r - 8));
  ctx.stroke();

  // Pivot cap
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, 10, 0, Math.PI * 2);
  ctx.fill();

  // Digital LCD bar at bottom
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(w * 0.22, h - 52, w * 0.56, 40);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 24px monospace';
  ctx.fillText(`${reading.toFixed(2)} ${symbol}`, cx, h - 24);
}

function makeRulerTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 2048, 160);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(2, 2, 2044, 156);

  const pad = 64;
  const span = 2048 - pad * 2;
  for (let cm = 0; cm <= 100; cm++) {
    const x = pad + (cm / 100) * span;
    const isTen = cm % 10 === 0;
    const isFive = cm % 5 === 0;
    const tickH = isTen ? 46 : isFive ? 32 : 18;
    ctx.strokeStyle = isTen ? '#0f172a' : '#475569';
    ctx.lineWidth = isTen ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, tickH);
    ctx.stroke();

    if (isTen) {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 26px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(cm), x, 78);
    }
  }
  ctx.fillStyle = '#0369a1';
  ctx.font = 'bold 26px Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('100 cm RESISTANCE WIRE AB (cm)', 1024, 134);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export const LabScene3D: React.FC<LabScene3DProps> = ({
  connectedWires,
  selectedTerminal,
  onTerminalClick,
  jockeyCm,
  sourceV,
  keyClosed,
  vObs,
  iObs,
  showFlow,
  cameraPreset,
  highlightedStepIndex,
  onKeyToggle,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hoveredTerminal, setHoveredTerminal] = useState<{
    id: string;
    x: number;
    y: number;
  } | null>(null);

  const propsRef = useRef({
    connectedWires,
    selectedTerminal,
    onTerminalClick,
    jockeyCm,
    sourceV,
    keyClosed,
    vObs,
    iObs,
    showFlow,
    highlightedStepIndex,
    onKeyToggle,
  });
  propsRef.current = {
    connectedWires,
    selectedTerminal,
    onTerminalClick,
    jockeyCm,
    sourceV,
    keyClosed,
    vObs,
    iObs,
    showFlow,
    highlightedStepIndex,
    onKeyToggle,
  };

  const cameraGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    cameraGoalRef.current = {
      pos: new THREE.Vector3(...preset.pos),
      target: new THREE.Vector3(...preset.target),
    };
  }, [cameraPreset]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#0b1120');
    scene.fog = new THREE.Fog('#0b1120', 18, 34);

    const camera = new THREE.PerspectiveCamera(45, container.clientWidth / container.clientHeight, 0.1, 100);
    const isPortrait = container.clientWidth < container.clientHeight;
    camera.position.set(
      CAMERA_PRESETS.bench.pos[0],
      isPortrait ? 12.2 : CAMERA_PRESETS.bench.pos[1],
      isPortrait ? 13.8 : CAMERA_PRESETS.bench.pos[2]
    );

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(...CAMERA_PRESETS.bench.target);
    controls.maxPolarAngle = Math.PI * 0.46;
    controls.minDistance = 2.6;
    controls.maxDistance = 16;

    // Cancel camera animation if user manually orbits
    const onControlStart = () => {
      cameraGoalRef.current = null;
    };
    controls.addEventListener('start', onControlStart);

    // Lighting
    const ambient = new THREE.AmbientLight('#cbd5e1', 0.85);
    scene.add(ambient);

    const dirLight = new THREE.DirectionalLight('#ffffff', 1.45);
    dirLight.position.set(5, 10, 6);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.camera.near = 1;
    dirLight.shadow.camera.far = 25;
    dirLight.shadow.camera.left = -8;
    dirLight.shadow.camera.right = 8;
    dirLight.shadow.camera.top = 8;
    dirLight.shadow.camera.bottom = -8;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight('#93c5fd', 0.45);
    fillLight.position.set(-6, 5, -4);
    scene.add(fillLight);

    // Lab Bench Table + Dark Mat
    const benchGeo = new THREE.BoxGeometry(14, 0.4, 9);
    const benchMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.75, metalness: 0.1 });
    const bench = new THREE.Mesh(benchGeo, benchMat);
    bench.position.y = -0.2;
    bench.receiveShadow = true;
    scene.add(bench);

    const matGeo = new THREE.PlaneGeometry(12.6, 7.6);
    const matMat = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.9 });
    const mat = new THREE.Mesh(matGeo, matMat);
    mat.rotation.x = -Math.PI / 2;
    mat.position.y = 0.005;
    mat.receiveShadow = true;
    scene.add(mat);

    const grid = new THREE.GridHelper(12, 24, '#1e293b', '#172033');
    grid.position.y = 0.01;
    scene.add(grid);

    // Helper to place floor label plaques
    const addMatLabel = (title: string, sub: string, accent: string, x: number, z: number, w = 2.1, h = 0.65) => {
      const plane = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: makeLabelTexture(title, sub, accent) })
      );
      plane.rotation.x = -Math.PI / 2;
      plane.position.set(x, 0.015, z);
      scene.add(plane);
    };

    // Terminal registry
    const terminalMeshes = new Map<string, THREE.Mesh>();
    const terminalRings = new Map<string, THREE.Mesh>();
    const terminalPositions = new Map<string, THREE.Vector3>();

    const addTerminal = (id: string, pos: THREE.Vector3, polarity: '+' | '−' | 'neutral') => {
      const color = polarity === '+' ? '#ef4444' : polarity === '−' ? '#334155' : '#eab308';
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.11, 0.13, 0.22, 20),
        new THREE.MeshStandardMaterial({ color, metalness: 0.45, roughness: 0.35 })
      );
      post.position.copy(pos);
      post.castShadow = true;
      post.userData = { terminalId: id };
      scene.add(post);

      // Larger invisible touch target for mobile finger taps
      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 10, 10),
        new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
      );
      hitMesh.userData = { terminalId: id };
      post.add(hitMesh);

      // Brass screw top
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 0.06, 16),
        new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.8, roughness: 0.25 })
      );
      cap.position.set(0, 0.13, 0);
      post.add(cap);

      // Interactive highlight ring
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.16, 0.24, 28),
        new THREE.MeshBasicMaterial({ color: '#38bdf8', side: THREE.DoubleSide, transparent: true, opacity: 0 })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(pos.x, pos.y + 0.12, pos.z);
      scene.add(ring);

      terminalMeshes.set(id, post);
      terminalRings.set(id, ring);
      terminalPositions.set(id, pos.clone().add(new THREE.Vector3(0, 0.08, 0)));
    };

    // 1. D.C. SOURCE (Battery Eliminator) at (-1.5, 0, -2.1)
    const sourceBox = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.0, 1.3),
      new THREE.MeshStandardMaterial({ color: '#1e3a8a', roughness: 0.45, metalness: 0.2 })
    );
    sourceBox.position.set(-1.5, 0.5, -2.1);
    sourceBox.castShadow = true;
    sourceBox.receiveShadow = true;
    scene.add(sourceBox);

    const sourceFace = new THREE.Mesh(
      new THREE.PlaneGeometry(2.0, 0.65),
      new THREE.MeshBasicMaterial({ map: makeLabelTexture('D.C. SOURCE', '2V – 12V Supply', '#38bdf8') })
    );
    sourceFace.position.set(-1.5, 0.58, -1.44);
    scene.add(sourceFace);
    addMatLabel('D.C. SOURCE', 'Battery Eliminator', '#38bdf8', -1.5, -1.1, 2.2, 0.62);

    addTerminal('bat_pos', new THREE.Vector3(-2.1, 0.2, -1.3), '+');
    addTerminal('bat_neg', new THREE.Vector3(-0.9, 0.2, -1.3), '−');

    // 2. PLUG KEY (K) at (2.4, 0, -2.0)
    const keyBase = new THREE.Mesh(
      new THREE.BoxGeometry(1.4, 0.22, 0.9),
      new THREE.MeshStandardMaterial({ color: '#111827', roughness: 0.6 })
    );
    keyBase.position.set(2.4, 0.11, -2.0);
    keyBase.castShadow = true;
    scene.add(keyBase);

    const brassBlockL = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.16, 0.45),
      new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.2 })
    );
    brassBlockL.position.set(2.12, 0.3, -2.0);
    scene.add(brassBlockL);

    const brassBlockR = brassBlockL.clone();
    brassBlockR.position.set(2.68, 0.3, -2.0);
    scene.add(brassBlockR);

    // Removable Brass Plug
    const plugGroup = new THREE.Group();
    const plugPin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.06, 0.28, 16),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.85, roughness: 0.2 })
    );
    const plugCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.14, 0.18, 16),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.5 })
    );
    plugCap.position.y = 0.2;
    plugGroup.add(plugPin, plugCap);
    plugGroup.position.set(2.4, 0.72, -2.0);
    plugGroup.userData = { isPlugKey: true };
    scene.add(plugGroup);

    addMatLabel('PLUG KEY (K)', 'Switch (Tap to toggle)', '#22c55e', 2.4, -1.2, 2.0, 0.6);
    addTerminal('key_1', new THREE.Vector3(1.85, 0.3, -2.0), 'neutral');
    addTerminal('key_2', new THREE.Vector3(2.95, 0.3, -2.0), 'neutral');

    // 3. AMMETER (A) at (-4.0, 0, 0.0)
    const ammeterGroup = new THREE.Group();
    ammeterGroup.position.set(-4.0, 0, 0.0);
    ammeterGroup.rotation.y = 0.28;
    const ammBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.35, 1.15),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.25 })
    );
    ammBody.position.y = 0.675;
    ammBody.castShadow = true;
    ammeterGroup.add(ammBody);

    const ammCanvas = document.createElement('canvas');
    ammCanvas.width = 512;
    ammCanvas.height = 384;
    const ammCtx = ammCanvas.getContext('2d')!;
    drawMeterFace(ammCtx, 'A', 3.0, 0.5, 0, '#dc2626');
    const ammTex = new THREE.CanvasTexture(ammCanvas);
    ammTex.colorSpace = THREE.SRGBColorSpace;
    const ammScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.15), new THREE.MeshBasicMaterial({ map: ammTex }));
    ammScreen.position.set(0, 0.7, 0.585);
    ammeterGroup.add(ammScreen);
    scene.add(ammeterGroup);
    addMatLabel('AMMETER (A)', 'Connect in SERIES', '#ef4444', -4.0, 1.15, 2.1, 0.62);

    // World terminal positions for rotated ammeter
    const ammPosWorld = new THREE.Vector3(-0.5, 0.2, 0.62).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.28).add(ammeterGroup.position);
    const ammNegWorld = new THREE.Vector3(0.5, 0.2, 0.62).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0.28).add(ammeterGroup.position);
    addTerminal('amm_pos', ammPosWorld, '+');
    addTerminal('amm_neg', ammNegWorld, '−');

    // 4. STANDARD RESISTOR (R = 2.0 Ω) at (-1.8, 0, 0.2)
    const resBase = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.72, 0.55, 28),
      new THREE.MeshStandardMaterial({ color: '#475569', metalness: 0.4, roughness: 0.4 })
    );
    resBase.position.set(-1.8, 0.275, 0.2);
    resBase.castShadow = true;
    scene.add(resBase);

    const resTop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.55, 0.55, 0.04, 28),
      new THREE.MeshBasicMaterial({ map: makeLabelTexture('R = 2.0 Ω', 'Standard Resistor', '#f59e0b', '#1e293b', 512, 200) })
    );
    resTop.position.set(-1.8, 0.56, 0.2);
    scene.add(resTop);
    addMatLabel('RESISTOR R=2Ω', 'Limits current', '#f59e0b', -1.8, 1.15, 1.9, 0.58);

    addTerminal('res_t1', new THREE.Vector3(-2.15, 0.62, 0.2), 'neutral');
    addTerminal('res_t2', new THREE.Vector3(-1.45, 0.62, 0.2), 'neutral');

    // 5. 100 cm RESISTANCE WIRE AB (Meter Bridge Board) from x = -0.3 to +4.7 at z = 0.4
    const wireStartX = -0.3;
    const wireEndX = 4.7;
    const wireSpan = wireEndX - wireStartX; // 5.0 units = 100 cm

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.24, 1.1),
      new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.65 })
    );
    board.position.set(2.2, 0.12, 0.4);
    board.castShadow = true;
    board.receiveShadow = true;
    scene.add(board);

    const ruler = new THREE.Mesh(
      new THREE.PlaneGeometry(5.2, 0.42),
      new THREE.MeshBasicMaterial({ map: makeRulerTexture() })
    );
    ruler.rotation.x = -Math.PI / 2;
    ruler.position.set(2.2, 0.245, 0.55);
    scene.add(ruler);

    // Brass terminal blocks A and B
    const blockA = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.18, 0.45),
      new THREE.MeshStandardMaterial({ color: '#eab308', metalness: 0.85, roughness: 0.25 })
    );
    blockA.position.set(wireStartX - 0.16, 0.32, 0.22);
    scene.add(blockA);

    const blockB = blockA.clone();
    blockB.position.set(wireEndX + 0.16, 0.32, 0.22);
    scene.add(blockB);

    // Stretched resistance wire AB
    const resistanceWire = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.018, wireSpan, 12),
      new THREE.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.9, roughness: 0.2 })
    );
    resistanceWire.rotation.z = Math.PI / 2;
    resistanceWire.position.set(2.2, 0.32, 0.22);
    scene.add(resistanceWire);

    addMatLabel('100 cm WIRE AB', 'Slide Jockey C along wire', '#eab308', 2.2, 1.32, 2.8, 0.6);

    addTerminal('wire_a', new THREE.Vector3(wireStartX - 0.16, 0.44, 0.22), 'neutral');
    addTerminal('wire_b', new THREE.Vector3(wireEndX + 0.16, 0.44, 0.22), 'neutral');

    // Sliding Jockey (C)
    const jockeyGroup = new THREE.Group();
    const jockeyHandle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 0.65, 20),
      new THREE.MeshStandardMaterial({ color: '#0284c7', roughness: 0.35 })
    );
    jockeyHandle.position.y = 0.36;
    jockeyHandle.castShadow = true;
    const jockeyTip = new THREE.Mesh(
      new THREE.ConeGeometry(0.06, 0.18, 16),
      new THREE.MeshStandardMaterial({ color: '#facc15', metalness: 0.85, roughness: 0.2 })
    );
    jockeyTip.rotation.x = Math.PI;
    jockeyTip.position.y = 0.02;
    jockeyGroup.add(jockeyHandle, jockeyTip);
    jockeyGroup.position.set(wireStartX + (30 / 100) * wireSpan, 0.34, 0.22);
    scene.add(jockeyGroup);

    // Jockey terminal sits on top of jockey handle
    addTerminal('jockey_c', new THREE.Vector3(jockeyGroup.position.x, 0.96, 0.22), 'neutral');

    // 6. VOLTMETER (V) at (0.6, 0, 2.55)
    const voltGroup = new THREE.Group();
    voltGroup.position.set(0.6, 0, 2.55);
    const voltBody = new THREE.Mesh(
      new THREE.BoxGeometry(1.75, 1.35, 1.15),
      new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.25 })
    );
    voltBody.position.y = 0.675;
    voltBody.castShadow = true;
    voltGroup.add(voltBody);

    const voltCanvas = document.createElement('canvas');
    voltCanvas.width = 512;
    voltCanvas.height = 384;
    const voltCtx = voltCanvas.getContext('2d')!;
    drawMeterFace(voltCtx, 'V', 5.0, 1.0, 0.05, '#2563eb');
    const voltTex = new THREE.CanvasTexture(voltCanvas);
    voltTex.colorSpace = THREE.SRGBColorSpace;
    const voltScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 1.15), new THREE.MeshBasicMaterial({ map: voltTex }));
    voltScreen.position.set(0, 0.7, 0.585);
    voltGroup.add(voltScreen);
    scene.add(voltGroup);
    addMatLabel('VOLTMETER (V)', 'Connect in PARALLEL', '#3b82f6', 0.6, 3.45, 2.2, 0.62);

    addTerminal('volt_pos', new THREE.Vector3(0.1, 0.2, 3.18), '+');
    addTerminal('volt_neg', new THREE.Vector3(1.1, 0.2, 3.18), '−');

    // Wire & Flow Groups
    const wireGroup = new THREE.Group();
    scene.add(wireGroup);
    const flowGroup = new THREE.Group();
    scene.add(flowGroup);

    let lastWireHash = '';
    const flowCurves: { curve: THREE.CatmullRomCurve3; dot: THREE.Mesh }[] = [];

    const rebuildWires = () => {
      const { connectedWires: wires, jockeyCm: jCm } = propsRef.current;
      // Update jockey & its terminal position
      const jx = wireStartX + (jCm / 100) * wireSpan;
      jockeyGroup.position.x = jx;
      const jPost = terminalMeshes.get('jockey_c');
      const jRing = terminalRings.get('jockey_c');
      if (jPost && jRing) {
        jPost.position.set(jx, 0.96, 0.22);
        jRing.position.set(jx, 1.08, 0.22);
        terminalPositions.set('jockey_c', new THREE.Vector3(jx, 1.04, 0.22));
      }

      const hash = wires.map((w) => `${w.from}-${w.to}`).join('|') + `|${jCm.toFixed(1)}`;
      if (hash === lastWireHash) return;
      lastWireHash = hash;

      while (wireGroup.children.length) wireGroup.remove(wireGroup.children[0]);
      while (flowGroup.children.length) flowGroup.remove(flowGroup.children[0]);
      flowCurves.length = 0;

      wires.forEach((w, idx) => {
        const p1 = terminalPositions.get(w.from);
        const p2 = terminalPositions.get(w.to);
        if (!p1 || !p2) return;
        const mid = new THREE.Vector3().addVectors(p1, p2).multiplyScalar(0.5);
        mid.y += 0.35 + (idx % 3) * 0.14;
        const curve = new THREE.CatmullRomCurve3([p1, mid, p2]);
        const tube = new THREE.Mesh(
          new THREE.TubeGeometry(curve, 24, 0.032, 10, false),
          new THREE.MeshStandardMaterial({ color: w.color, roughness: 0.4 })
        );
        tube.castShadow = true;
        wireGroup.add(tube);

        const dot = new THREE.Mesh(
          new THREE.SphereGeometry(0.065, 12, 12),
          new THREE.MeshBasicMaterial({ color: '#fde047' })
        );
        flowGroup.add(dot);
        flowCurves.push({ curve, dot });
      });
    };

    // Raycasting for clicking/hovering terminals & plug key
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    const getHitTerminal = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const targets = Array.from(terminalMeshes.values());
      const hits = raycaster.intersectObjects(targets, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData?.terminalId) obj = obj.parent;
        if (obj?.userData?.terminalId) return obj.userData.terminalId as string;
      }
      return null;
    };

    const onPointerMove = (e: PointerEvent) => {
      const id = getHitTerminal(e.clientX, e.clientY);
      if (id) {
        const rect = renderer.domElement.getBoundingClientRect();
        renderer.domElement.style.cursor = 'pointer';
        setHoveredTerminal({ id, x: e.clientX - rect.left, y: e.clientY - rect.top });
      } else {
        renderer.domElement.style.cursor = 'grab';
        setHoveredTerminal(null);
      }
    };

    let downPos = { x: 0, y: 0 };
    const onPointerDown = (e: PointerEvent) => {
      downPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
      if (dist > 6) return; // dragged camera, not a click
      const id = getHitTerminal(e.clientX, e.clientY);
      if (id) {
        propsRef.current.onTerminalClick(id);
        return;
      }
      // Check plug key click
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const keyHits = raycaster.intersectObject(plugGroup, true);
      if (keyHits.length > 0) {
        propsRef.current.onKeyToggle?.();
      }
    };

    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize handling
    const onResize = () => {
      if (!container) return;
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', onResize);

    // Animation loop
    let animId = 0;
    let smoothedV = 0.05;
    let smoothedI = 0.0;
    const clock = new THREE.Clock();

    const animate = () => {
      animId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();
      const { vObs: targetV, iObs: targetI, keyClosed: kClosed, selectedTerminal: sel, highlightedStepIndex: stepIdx, showFlow: sFlow, connectedWires: wires } =
        propsRef.current;

      // Smooth needle physics
      smoothedV += (targetV - smoothedV) * 0.14;
      smoothedI += (targetI - smoothedI) * 0.14;
      drawMeterFace(voltCtx, 'V', 5.0, 1.0, smoothedV, '#2563eb');
      voltTex.needsUpdate = true;
      drawMeterFace(ammCtx, 'A', 3.0, 0.5, smoothedI, '#dc2626');
      ammTex.needsUpdate = true;

      // Smooth plug key lift/drop
      const targetPlugY = kClosed ? 0.36 : 0.78;
      plugGroup.position.y += (targetPlugY - plugGroup.position.y) * 0.18;

      // Rebuild wires if needed
      rebuildWires();

      // Highlight selected & recommended terminals
      const nextStep = stepIdx !== null && stepIdx >= 0 && stepIdx < WIRE_STEPS.length ? WIRE_STEPS[stepIdx] : null;
      terminalRings.forEach((ring, id) => {
        const matRing = ring.material as THREE.MeshBasicMaterial;
        if (id === sel) {
          matRing.color.set('#facc15');
          matRing.opacity = 0.9;
          ring.scale.setScalar(1.15);
        } else if (nextStep && (id === nextStep.from || id === nextStep.to)) {
          matRing.color.set('#38bdf8');
          matRing.opacity = 0.45 + 0.45 * Math.sin(t * 5);
          ring.scale.setScalar(1.0 + 0.18 * Math.sin(t * 5));
        } else {
          matRing.opacity = 0;
        }
      });

      // Current flow dots
      const allConnected = wires.length >= 7;
      flowGroup.visible = sFlow && allConnected && kClosed;
      if (flowGroup.visible) {
        const prog = (t * 0.55) % 1;
        flowCurves.forEach(({ curve, dot }) => {
          curve.getPointAt(prog, dot.position);
        });
      }

      // Smooth camera preset transition
      if (cameraGoalRef.current) {
        camera.position.lerp(cameraGoalRef.current.pos, 0.09);
        controls.target.lerp(cameraGoalRef.current.target, 0.09);
        if (camera.position.distanceTo(cameraGoalRef.current.pos) < 0.03) {
          cameraGoalRef.current = null;
        }
      }

      controls.update();
      renderer.render(scene, camera);
    };

    animate();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      if (container.contains(renderer.domElement)) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  const hoveredInfo = hoveredTerminal ? TERMINALS[hoveredTerminal.id] : null;

  return (
    <div ref={containerRef} className="relative w-full h-full overflow-hidden">
      {hoveredTerminal && hoveredInfo && (
        <div
          className="pointer-events-none absolute z-30 max-w-xs rounded-lg border border-sky-400/50 bg-slate-900/95 px-3 py-2 text-xs shadow-xl backdrop-blur"
          style={{
            left: Math.min(hoveredTerminal.x + 14, window.innerWidth - 270),
            top: Math.max(hoveredTerminal.y - 68, 60),
          }}
        >
          <div className="flex items-center gap-2 font-semibold text-white">
            <span
              className={`inline-block h-2.5 w-2.5 rounded-full ${
                hoveredInfo.polarity === '+'
                  ? 'bg-red-500'
                  : hoveredInfo.polarity === '−'
                    ? 'bg-slate-400'
                    : 'bg-amber-400'
              }`}
            />
            {hoveredInfo.label}
          </div>
          <div className="mt-0.5 text-[11px] text-sky-300">{hoveredInfo.device}</div>
          <div className="mt-1 text-[11px] text-slate-300">{hoveredInfo.hint}</div>
        </div>
      )}
    </div>
  );
};
