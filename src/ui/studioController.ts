import {
  computeTruthTable,
  synthesizeBooleanCircuit,
  TruthTableResult
} from '../engine/booleanSynth';
import {
  CATEGORIES,
  COMPONENT_CATALOG,
  cloneCleanSubNetlist,
  createComponent,
  getWorldPins,
  pinWX,
  pinWY,
  sanitizeCircuitGraph,
  syncComponentPins
} from '../engine/catalog';
import {
  compileLogicScript,
  exportCircuitToLogicScript,
  lsLayout
} from '../engine/logicscript';
import { exportCircuitToLogisimCirc } from '../engine/logisimExport';
import {
  advanceClocks,
  evaluateCircuitDeterministic,
  evaluateSequentialEdges,
  solveNetwork
} from '../engine/simulator';
import {
  AppSettings,
  CustomICDef,
  LogicComponent,
  PerfProfile,
  ThemeId,
  Wire,
  WireStyle,
  WireVisibilityMode,
  WorldPin,
  bit,
  deserializeCircuitData,
  exportLsProData,
  formatSignalHex,
  genId,
  isSignalNonZero,
  parseCircuitImport,
  serializeCircuitData,
  toUintN
} from '../engine/types';
import { buildPresetCircuit } from '../presets/circuits';
import { initCanvasInteraction } from './canvasInteraction';
import {
  CANVAS_THEMES,
  CHANNEL_COLORS,
  RenderStateView,
  RippleFX,
  SparkFX,
  drawComponent,
  drawComponentGroups,
  drawPinTooltip,
  drawWires,
  evalPointOnWire,
  geomBounds,
  getWireControlHandle,
  getWireGeometry,
  wireLane
} from './canvasRenderer';
import { ChallengesManager } from './challengesManager';
import { HistoryManager } from './historyManager';
import { LearnManager } from './learnManager';
import { soundFX } from './sound';
import {
  AUTOSAVE_KEY,
  DEFAULT_SETTINGS,
  FAVS_KEY,
  GROUP_COLORS,
  LEGACY_AUTOSAVE_KEY,
  LEGACY_FAVS_KEY,
  LEGACY_PREFS_KEY,
  LEGACY_RECENT_KEY,
  ONBOARDING_KEY,
  PREFS_KEY,
  RECENT_KEY,
  SCRIPT_KEY,
  detectCircuitConflicts,
  getDefaultExportName,
  nextTheme,
  readStorageWithFallback,
  sanitizeExportFilename,
  shouldShowOnboarding
} from './studioHelpers';
import type {
  CommandPaletteEntry,
  ConflictTarget,
  ContextMenuItem,
  ContextMenuState,
  ExportKind,
  ExportRequest,
  ModalId,
  ProbeHudSnapshot,
  StudioActions,
  StudioControllerHandle,
  StudioUIState,
  ToastItem
} from './studioTypes';

export interface StudioRefs {
  mainCanvas: HTMLCanvasElement;
  minimapCanvas: HTMLCanvasElement;
  analyzerCanvas: HTMLCanvasElement;
  probeMiniCanvas: HTMLCanvasElement | null;
  canvasWrap: HTMLElement;
  inlineInput: HTMLInputElement | null;
}

interface ProbeStat {
  edges: number;
  lastVal: number;
  highTime: number;
  totalTime: number;
  windowTime: number;
  windowEdges: number;
  freqHz: number;
  history: number[];
}

export function createStudioController(refs: StudioRefs): StudioControllerHandle {
  const { mainCanvas, minimapCanvas, analyzerCanvas, canvasWrap } = refs;
  const mainCtx = mainCanvas.getContext('2d')!;
  const minimapCtx = minimapCanvas.getContext('2d')!;
  const analyzerCtx = analyzerCanvas.getContext('2d')!;

  const SETTINGS: AppSettings = { ...DEFAULT_SETTINGS };
  const prefersReducedMotion =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false;

  const isEcoMode = () =>
    Boolean(
      SETTINGS.ecoMode ||
        SETTINGS.quality === 'eco' ||
        SETTINGS.perfProfile === 'eco' ||
        SETTINGS.perfProfile === 'potato'
    );

  const FX = {
    degraded: false,
    ema: 16.7,
    lastInteract: 0,
    halfRate: false,
    checkAt: 0,
    retest: Infinity
  };

  let initFavs: string[] = [];
  let initRecents: string[] = [];
  try {
    initFavs = JSON.parse(readStorageWithFallback(FAVS_KEY, LEGACY_FAVS_KEY) || '[]') || [];
    initRecents = JSON.parse(readStorageWithFallback(RECENT_KEY, LEGACY_RECENT_KEY) || '[]') || [];
  } catch {
    initFavs = [];
    initRecents = [];
  }

  let initialOnboarding: number | null = null;
  try {
    const doneRaw = localStorage.getItem(ONBOARDING_KEY);
    if (shouldShowOnboarding(doneRaw, window.location.search)) {
      initialOnboarding = 0;
    }
  } catch {
    initialOnboarding = null;
  }

  const state = {
    theme: 'cyber' as ThemeId,
    presetId: 'demo',
    components: [] as LogicComponent[],
    wires: [] as Wire[],
    customICs: [] as CustomICDef[],

    libHidden: false,
    libCatFilter: 'ALL',
    libFavsOnly: false,
    libSearch: '',
    collapsedCats: new Set<string>(),
    favoriteTypes: new Set<string>(Array.isArray(initFavs) ? initFavs : []),
    recentTypes: Array.isArray(initRecents) ? initRecents.slice(0, 6) : ([] as string[]),

    selectedIds: new Set<string>(),
    selectedWireId: null as string | null,
    clipboard: null as { comps: LogicComponent[]; wires: Wire[] } | null,
    pasteOffsetCount: 0,

    view: {
      x: 0,
      y: 0,
      zoom: 1,
      targetX: null as number | null,
      targetY: null as number | null,
      targetZoom: null as number | null
    },

    simRunning: true,
    globalClockHz: 2.0,
    clockMultiplier: 1,
    simTime: 0,
    oscillationTickTimer: 0,

    wireStyle: 'bezier' as WireStyle,
    wireVisibility: 'all' as WireVisibilityMode,
    probeMode: false,

    ripples: [] as RippleFX[],
    sparks: [] as SparkFX[],
    snapGuides: [] as Array<{ axis: 'x' | 'y'; pos: number }>,
    newlyAddedHighlights: new Map<string, number>(),

    mode: 'IDLE' as 'IDLE' | 'PANNING' | 'DRAGGING_COMP' | 'MARQUEE' | 'WIRING' | 'DRAGGING_WIRE_HANDLE',
    spacePressed: false,
    spaceDidPan: false,
    dragMoved: false,
    wireDragMoved: false,
    dragWireHandle: null as { wireId: string; axis: 'x' | 'y'; startOffset: number } | null,
    dragStartWorld: { x: 0, y: 0 },
    dragStartScreen: { x: 0, y: 0 },
    dragInitialPositions: new Map<string, { x: number; y: number }>(),
    marqueeRect: null as { x: number; y: number; w: number; h: number } | null,
    activePressId: null as string | null,
    activeGamepadId: null as string | null,
    activeSliderId: null as string | null,
    inlineEditCompId: null as string | null,

    wiringFrom: null as { compId: string; pinId: string; dir: 'in' | 'out' } | null,
    mouseWorld: { x: 0, y: 0 },
    mouseScreen: { x: 0, y: 0 },
    snapPin: null as WorldPin | null,
    hoveredPin: null as WorldPin | null,
    hoveredWire: null as Wire | null,

    probeStats: new Map<string, ProbeStat>(),
    probeHud: {
      active: false,
      targetName: 'Pasa sobre cable/pin',
      stateVal: '--',
      freqVal: '0.0 Hz',
      dutyVal: '0%',
      edgesVal: '0',
      history: []
    } as ProbeHudSnapshot,

    nudgeTimer: 0 as unknown as ReturnType<typeof setTimeout>,

    analyzerOpen: true,
    analyzerPaused: false,
    analyzerDirty: true,
    analyzerChannelCount: 0,
    analyzerSamples: [] as Array<Record<string, number>>,
    maxAnalyzerSamples: 200,
    analyzerTimer: 0,

    activeModal: null as ModalId,
    exportRequest: null as ExportRequest | null,
    truthTable: null as TruthTableResult | null,
    memCompId: null as string | null,
    scriptInitialText: '',
    scriptInitialTab: 'ls' as 'ls' | 'circ',

    conflicts: [] as ConflictTarget[],
    conflictSig: '',
    conflictCursor: 0,

    coordsText: 'X: 0, Y: 0',
    fpsText: '60 FPS',
    onboardingStep: initialOnboarding,
    contextMenu: { open: false, x: 0, y: 0, items: [] } as ContextMenuState,
    toasts: [] as ToastItem[],
    liveTick: 0
  };

  // Subscription management for React
  const listeners = new Set<() => void>();
  let snapshotCache: StudioUIState | null = null;

  function buildSnapshot(): StudioUIState {
    const auto = historyMgr.getAutosaveInfo();
    const chal = challengesMgr.getSnapshot();
    const learn = learnMgr.getSnapshot();
    const hasGroupInSelection = [...state.selectedIds].some(
      id => state.components.find(c => c.id === id)?.groupId
    );
    return {
      theme: state.theme,
      presetId: state.presetId,
      simRunning: state.simRunning,
      globalClockHz: state.globalClockHz,
      clockMultiplier: state.clockMultiplier,
      wireStyle: state.wireStyle,
      wireVisibility: state.wireVisibility,
      probeMode: state.probeMode,
      soundEnabled: soundFX.enabled,

      canUndo: historyMgr.canUndo(),
      canRedo: historyMgr.canRedo(),
      hasGroupInSelection,
      selectedIds: [...state.selectedIds],
      selectedWireId: state.selectedWireId,

      componentCount: state.components.length,
      wireCount: state.wires.length,
      autosaveText: auto.text,
      autosaveFlashKey: auto.flashKey,
      hasUnexportedChanges: historyMgr.hasUnexportedChanges(),
      conflicts: state.conflicts,
      conflictCursor: state.conflictCursor,

      analyzerOpen: state.analyzerOpen,
      analyzerPaused: state.analyzerPaused,
      analyzerChannelCount: state.analyzerChannelCount,

      libHidden: state.libHidden,
      libCatFilter: state.libCatFilter,
      libFavsOnly: state.libFavsOnly,
      libSearch: state.libSearch,
      defaultBitWidth: SETTINGS.defaultBitWidth,
      collapsedCats: [...state.collapsedCats],
      favoriteTypes: [...state.favoriteTypes],
      recentTypes: [...state.recentTypes],
      customICs: [...state.customICs],

      zoomPercent: Math.round(state.view.zoom * 100),
      coordsText: state.coordsText,
      fpsText: state.fpsText,

      activeModal: state.activeModal,
      exportRequest: state.exportRequest,
      truthTable: state.truthTable,
      memCompId: state.memCompId,
      scriptInitialText: state.scriptInitialText,
      scriptInitialTab: state.scriptInitialTab,

      settings: { ...SETTINGS },
      probeHud: { ...state.probeHud },

      challengeActiveId: chal.activeId,
      challengeDone: chal.done,
      challengeResult: chal.result,

      learnActiveId: learn.activeId,
      learnDone: learn.done,
      learnResult: learn.result,

      onboardingStep: state.onboardingStep,
      contextMenu: state.contextMenu,
      toasts: [...state.toasts],
      liveTick: state.liveTick,
      components: state.components,
      wires: state.wires
    };
  }

  function notify(): void {
    if (
      typeof window !== 'undefined' &&
      window.innerWidth <= 720 &&
      !state.libHidden &&
      (state.selectedIds.size > 0 || state.selectedWireId !== null)
    ) {
      state.libHidden = true;
    }
    snapshotCache = buildSnapshot();
    listeners.forEach(fn => fn());
  }

  function refreshConflicts(forceNotify = false): void {
    const next = detectCircuitConflicts(state.components, state.wires);
    const sig = next.map(c => `${c.kind}:${c.id}:${c.reason}`).join('|');
    if (sig !== state.conflictSig) {
      state.conflicts = next;
      state.conflictSig = sig;
      if (state.conflictCursor >= next.length) state.conflictCursor = 0;
      notify();
    } else if (forceNotify) {
      notify();
    }
  }

  // Toast queue
  function showToast(msg: string, type: 'info' | 'warn' = 'info'): void {
    const id = genId('toast');
    state.toasts = [...state.toasts.slice(-2), { id, msg, type }];
    notify();
    setTimeout(() => {
      state.toasts = state.toasts.filter(t => t.id !== id);
      notify();
    }, 2400);
  }

  async function copyText(text: string, okMsg: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(text);
      showToast(okMsg);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try {
        ok = document.execCommand('copy');
      } catch {
        ok = false;
      }
      ta.remove();
      showToast(ok ? okMsg : 'No se pudo copiar automáticamente', ok ? 'info' : 'warn');
    }
  }

  // Visual render scheduling
  const RS = { dirty: true, until: 0, miniAt: 0, w: 0, h: 0, ro: null as ResizeObserver | boolean | null };
  function markDirty(ms = 0): void {
    RS.dirty = true;
    if (ms) RS.until = Math.max(RS.until, performance.now() + ms);
  }

  function screenToWorld(sx: number, sy: number) {
    return {
      x: (sx - state.view.x) / state.view.zoom,
      y: (sy - state.view.y) / state.view.zoom
    };
  }

  function worldToScreen(wx: number, wy: number) {
    return {
      x: wx * state.view.zoom + state.view.x,
      y: wy * state.view.zoom + state.view.y
    };
  }

  function spawnRipple(x: number, y: number, color: string | null = null, maxR = 42): void {
    if (isEcoMode() || SETTINGS.reduceAnimations || prefersReducedMotion) return;
    state.ripples.push({
      x,
      y,
      r: 4,
      maxR,
      alpha: 0.85,
      color: color || CANVAS_THEMES[state.theme].sig1
    });
  }

  function spawnSparks(x: number, y: number, count = 14): void {
    if (isEcoMode() || SETTINGS.reduceAnimations || prefersReducedMotion) return;
    const col = CANVAS_THEMES[state.theme].sigErr;
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
      const spd = 45 + Math.random() * 90;
      state.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.42,
        maxLife: 0.42,
        color: col
      });
    }
  }

  function highlightNewlyAdded(compId: string): void {
    if (isEcoMode() || SETTINGS.reduceAnimations || prefersReducedMotion) return;
    state.newlyAddedHighlights.set(compId, 1.0);
    markDirty(1600);
  }

  // Extracted managers
  const historyMgr = new HistoryManager({
    getCircuit: () => ({
      components: state.components,
      wires: state.wires,
      customICs: state.customICs
    }),
    applyRestoredCircuit: data => {
      const clean = sanitizeCircuitGraph(data);
      state.components = clean.components;
      state.wires = clean.wires;
      state.customICs = clean.customICs;
      if (state.memCompId && !state.components.some(c => c.id === state.memCompId)) {
        state.memCompId = null;
        if (state.activeModal === 'mem-modal') state.activeModal = null;
      }
      state.selectedIds.clear();
      state.selectedWireId = null;
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      markDirty(300);
    },
    isEcoMode,
    onStatusChanged: () => notify()
  });

  const learnMgr = new LearnManager({
    getCircuit: () => ({
      components: state.components,
      wires: state.wires,
      customICs: state.customICs
    }),
    loadLessonCircuit: (built, lessonNum) => {
      state.components = built.components;
      state.wires = built.wires;
      state.analyzerSamples = [];
      state.selectedIds.clear();
      state.selectedWireId = null;
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      historyMgr.saveSnapshot();
      centerAndFitView();
      refreshConflicts();
      state.activeModal = null;
      soundFX.playPop(780);
      showToast(`Plantilla cargada: Lección ${lessonNum}`);
      markDirty(300);
      notify();
    },
    evaluateDeterministic: () => {
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
    },
    playResultSound: ok => {
      if (ok) soundFX.playPop(980);
      else soundFX.playClick(false);
    },
    onChange: () => notify()
  });

  const challengesMgr = new ChallengesManager({
    getCircuit: () => ({
      components: state.components,
      wires: state.wires,
      customICs: state.customICs
    }),
    getCanvasCenterWorld: () => {
      const wrap = canvasWrap.getBoundingClientRect();
      return {
        x: (wrap.width / 2 - state.view.x) / state.view.zoom,
        y: (wrap.height / 2 - state.view.y) / state.view.zoom
      };
    },
    evaluateAndSave: () => {
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      historyMgr.saveSnapshot();
      refreshConflicts();
      markDirty(250);
    },
    onCelebrate: () => {
      soundFX.playPop(988);
      const wrap = canvasWrap.getBoundingClientRect();
      const c = screenToWorld(wrap.width / 2, wrap.height / 2);
      spawnSparks(c.x, c.y, 28);
      spawnRipple(c.x, c.y, null, 90);
      markDirty(400);
    },
    onFailSound: () => soundFX.playClick(false),
    showToast,
    onChange: () => {
      const chal = challengesMgr.getSnapshot();
      document.body.classList.toggle('challenge-active', Boolean(chal.activeId));
      notify();
    }
  });

  function savePrefs(): void {
    try {
      SETTINGS.defaultWireStyle = state.wireStyle;
      SETTINGS.wireVisibility = state.wireVisibility;
      SETTINGS.clockMultiplier = state.clockMultiplier;
      localStorage.setItem(
        PREFS_KEY,
        JSON.stringify({
          theme: state.theme,
          wireStyle: state.wireStyle,
          wireVisibility: state.wireVisibility,
          sound: soundFX.enabled,
          hz: state.globalClockHz,
          clockMultiplier: state.clockMultiplier,
          settings: SETTINGS,
          libHidden: state.libHidden
        })
      );
    } catch {
      // Ignore quota errors
    }
  }

  function applyVisualSettings(): void {
    document.body.classList.toggle(
      'reduce-anim',
      Boolean(SETTINGS.reduceAnimations || SETTINGS.perfProfile === 'potato')
    );
  }

  function saveFavorites(): void {
    try {
      localStorage.setItem(FAVS_KEY, JSON.stringify([...state.favoriteTypes]));
    } catch {
      // ignore
    }
  }

  function pushRecentType(type: string): void {
    if (type === 'CUSTOM_IC') return;
    state.recentTypes = [type, ...state.recentTypes.filter(t => t !== type)].slice(0, 6);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(state.recentTypes));
    } catch {
      // ignore
    }
  }

  // Hit testing
  function hitTestPin(worldPos: { x: number; y: number }, radius = 12): WorldPin | null {
    let best: WorldPin | null = null;
    let minD = radius;
    for (const c of state.components) {
      const m = Math.max(c.w, c.h) / 2 + radius + 8;
      if (Math.abs(worldPos.x - c.x) > m || Math.abs(worldPos.y - c.y) > m) continue;
      for (const wp of getWorldPins(c)) {
        const d = Math.hypot(wp.x - worldPos.x, wp.y - worldPos.y);
        if (d < minD) {
          minD = d;
          best = wp;
        }
      }
    }
    return best;
  }

  function findCompatibleSnapPin(worldPos: { x: number; y: number }, radius = 16): WorldPin | null {
    if (!state.wiringFrom) return null;
    let best: WorldPin | null = null;
    let minD = radius;
    for (const c of state.components) {
      if (c.id === state.wiringFrom.compId) continue;
      const m = Math.max(c.w, c.h) / 2 + radius + 8;
      if (Math.abs(worldPos.x - c.x) > m || Math.abs(worldPos.y - c.y) > m) continue;
      for (const wp of getWorldPins(c)) {
        if (wp.dir === state.wiringFrom.dir) continue;
        const d = Math.hypot(wp.x - worldPos.x, wp.y - worldPos.y);
        if (d < minD) {
          minD = d;
          best = wp;
        }
      }
    }
    return best;
  }

  function hitTestComponent(worldPos: { x: number; y: number }): LogicComponent | null {
    for (let i = state.components.length - 1; i >= 0; i--) {
      const c = state.components[i];
      const odd = (c.rot || 0) % 2 === 1;
      const hw = (odd ? c.h : c.w) / 2;
      const hh = (odd ? c.w : c.h) / 2;
      if (Math.abs(worldPos.x - c.x) <= hw && Math.abs(worldPos.y - c.y) <= hh) {
        return c;
      }
    }
    return null;
  }

  function hitTestWire(worldPos: { x: number; y: number }, tol = 8): Wire | null {
    const compMap = new Map<string, LogicComponent>();
    const compIdx = new Map<string, number>();
    state.components.forEach((c, i) => {
      compMap.set(c.id, c);
      compIdx.set(c.id, i);
    });
    for (let i = state.wires.length - 1; i >= 0; i--) {
      const w = state.wires[i];
      const cFrom = compMap.get(w.fromCompId);
      const cTo = compMap.get(w.toCompId);
      if (!cFrom || !cTo) continue;
      const pFrom = cFrom.pins.find(p => p.id === w.fromPinId);
      const pTo = cTo.pins.find(p => p.id === w.toPinId);
      if (!pFrom || !pTo) continue;
      const geom = getWireGeometry(
        pinWX(cFrom, pFrom),
        pinWY(cFrom, pFrom),
        pinWX(cTo, pTo),
        pinWY(cTo, pTo),
        state.wireStyle,
        wireLane(cFrom, pFrom.id, compIdx.get(cFrom.id) || 0, state.wireStyle),
        w.curveOffset || 0,
        w.waypoints
      );
      const b = geomBounds(geom);
      if (worldPos.x < b.x0 - tol || worldPos.x > b.x1 + tol || worldPos.y < b.y0 - tol || worldPos.y > b.y1 + tol) {
        continue;
      }
      for (let s = 0; s <= 24; s++) {
        const pt = evalPointOnWire(geom, s / 24);
        if (Math.hypot(pt.x - worldPos.x, pt.y - worldPos.y) <= tol) return w;
      }
    }
    return null;
  }

  function hitTestWireHandle(worldPos: { x: number; y: number }, tol = 10): { wire: Wire; axis: 'x' | 'y' } | null {
    const compMap = new Map(state.components.map(c => [c.id, c]));
    const compIdx = new Map(state.components.map((c, i) => [c.id, i]));
    const candidateIds = new Set<string>();
    if (state.selectedWireId) candidateIds.add(state.selectedWireId);
    if (state.hoveredWire) candidateIds.add(state.hoveredWire.id);
    for (const wid of candidateIds) {
      const w = state.wires.find(x => x.id === wid);
      if (!w) continue;
      const cFrom = compMap.get(w.fromCompId);
      const cTo = compMap.get(w.toCompId);
      if (!cFrom || !cTo) continue;
      const pFrom = cFrom.pins.find(p => p.id === w.fromPinId);
      const pTo = cTo.pins.find(p => p.id === w.toPinId);
      if (!pFrom || !pTo) continue;
      const geom = getWireGeometry(
        pinWX(cFrom, pFrom),
        pinWY(cFrom, pFrom),
        pinWX(cTo, pTo),
        pinWY(cTo, pTo),
        state.wireStyle,
        wireLane(cFrom, pFrom.id, compIdx.get(cFrom.id) || 0, state.wireStyle),
        w.curveOffset || 0,
        w.waypoints
      );
      const handle = getWireControlHandle(geom);
      if (Math.hypot(handle.x - worldPos.x, handle.y - worldPos.y) <= tol) {
        return { wire: w, axis: handle.axis };
      }
    }
    return null;
  }

  // Analyzer & Probe HUD
  function getMonitoredChannels() {
    const channels: Array<{ id: string; name: string; val: number }> = [];
    for (const c of state.components) {
      const autoWatch = ['CLOCK', 'PROBE', 'SWITCH', 'BUTTON', 'LED', 'COUNTER_4', 'COUNTER_N'].includes(c.type);
      if (!c.probe && !autoWatch) continue;
      if (channels.length >= 6) break;
      let val = 0;
      if (c.pinValues.out !== undefined) val = bit(c.pinValues.out);
      else if (c.pinValues.in0 !== undefined) val = bit(c.pinValues.in0);
      else if (c.pinValues.q !== undefined) val = bit(c.pinValues.q);
      else if (c.pinValues.q0 !== undefined) val = bit(c.pinValues.q0);
      const name = c.label || `${c.type}_${c.id.slice(-2)}`;
      channels.push({ id: c.id, name, val });
    }
    return channels;
  }

  function recordAnalyzerSample(): void {
    state.analyzerDirty = true;
    const channels = getMonitoredChannels();
    const sample: Record<string, number> = {};
    for (const ch of channels) sample[ch.id] = ch.val;
    state.analyzerSamples.push(sample);
    if (state.analyzerSamples.length > state.maxAnalyzerSamples) {
      state.analyzerSamples.shift();
    }
  }

  function updateProbeStats(dt: number): void {
    for (const w of state.wires) {
      let stat = state.probeStats.get(w.id);
      if (!stat) {
        stat = { edges: 0, lastVal: bit(w.signal), highTime: 0, totalTime: 0, windowTime: 0, windowEdges: 0, freqHz: 0, history: [] };
        state.probeStats.set(w.id, stat);
      }
      const cur = bit(w.signal);
      if (cur !== stat.lastVal) {
        stat.edges++;
        stat.windowEdges++;
        stat.lastVal = cur;
      }
      stat.totalTime += dt;
      if (cur === 1) stat.highTime += dt;
      stat.windowTime += dt;
      if (stat.windowTime >= 1.0) {
        stat.freqHz = stat.windowEdges / 2 / stat.windowTime;
        stat.windowTime = 0;
        stat.windowEdges = 0;
      }
      if (state.analyzerTimer === 0) {
        stat.history.push(cur);
        if (stat.history.length > 48) stat.history.shift();
      }
    }
  }

  function updateProbeHUD(): void {
    if (!state.probeMode) {
      if (state.probeHud.active) {
        state.probeHud = { ...state.probeHud, active: false };
        notify();
      }
      return;
    }

    const targetWire = state.hoveredWire;
    const targetPin = state.hoveredPin;

    if (!targetWire && !targetPin) {
      state.probeHud = {
        active: true,
        targetName: 'Pasa sobre cable/pin',
        stateVal: '--',
        freqVal: '0.0 Hz',
        dutyVal: '0%',
        edgesVal: '0',
        history: []
      };
      return;
    }

    if (targetWire) {
      const stat = state.probeStats.get(targetWire.id);
      const pw = targetWire.width || 1;
      const sig = targetWire.unstable ? 'OSC' : pw > 1 ? formatSignalHex(targetWire.signal, pw) : String(targetWire.signal ?? 0);
      const duty = stat && stat.totalTime > 0 ? Math.round((stat.highTime / stat.totalTime) * 100) : isSignalNonZero(targetWire.signal) ? 100 : 0;
      state.probeHud = {
        active: true,
        targetName: pw > 1 ? `Bus ${pw}b` : `Cable #${targetWire.id.slice(-3)}`,
        stateVal: sig,
        freqVal: `${(stat ? stat.freqHz : 0).toFixed(1)} Hz`,
        dutyVal: `${duty}%`,
        edgesVal: String(stat ? stat.edges : 0),
        history: stat ? [...stat.history] : []
      };

      const mc = (refs.probeMiniCanvas || document.getElementById('probe-mini-canvas')) as HTMLCanvasElement | null;
      const mctx = mc?.getContext('2d');
      if (mc && mctx) {
        mctx.clearRect(0, 0, mc.width, mc.height);
        if (stat && stat.history.length > 1) {
          mctx.strokeStyle = CANVAS_THEMES[state.theme].sig1;
          mctx.lineWidth = 2;
          mctx.beginPath();
          stat.history.forEach((v, i) => {
            const x = (i / (stat.history.length - 1)) * mc.width;
            const y = v === 1 ? 10 : mc.height - 10;
            if (i === 0) mctx.moveTo(x, y);
            else {
              const prevY = stat.history[i - 1] === 1 ? 10 : mc.height - 10;
              mctx.lineTo(x, prevY);
              mctx.lineTo(x, y);
            }
          });
          mctx.stroke();
        }
      }
    } else if (targetPin) {
      const sig = targetPin.comp.pinValues[targetPin.pinId] ?? 0;
      const pw = targetPin.width || 1;
      state.probeHud = {
        active: true,
        targetName: `${targetPin.label || targetPin.pinId} (${pw}b)`,
        stateVal: pw > 1 ? formatSignalHex(sig, pw) : String(sig),
        freqVal: '--',
        dutyVal: isSignalNonZero(sig) ? '100%' : '0%',
        edgesVal: '--',
        history: []
      };
    }
  }

  // Circuit operations
  function addComponentToCanvas(
    type: string,
    wx: number,
    wy: number,
    options: Parameters<typeof createComponent>[3] & { highlight?: boolean } = {}
  ): void {
    const meta = COMPONENT_CATALOG.find(m => m.type === type);
    const { highlight, ...restOpts } = options;
    const opts: Parameters<typeof createComponent>[3] = {
      ...restOpts,
      customICs: state.customICs,
      noAnim: restOpts.noAnim ?? isEcoMode()
    };
    if (meta?.scalableBits && opts.bits === undefined) {
      opts.bits = SETTINGS.defaultBitWidth || meta.defaultBits || 8;
    }
    const comp = createComponent(type, wx, wy, opts);
    state.components.push(comp);
    state.selectedIds = new Set([comp.id]);
    state.selectedWireId = null;
    pushRecentType(type);
    spawnRipple(comp.x, comp.y);
    if (highlight) highlightNewlyAdded(comp.id);
    soundFX.playPop(780);
    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    historyMgr.saveSnapshot();
    markDirty(300);
    notify();
  }

  function addComponentFromLibrary(type: string, icDefId?: string): void {
    const wrap = canvasWrap.getBoundingClientRect();
    const cw = screenToWorld(wrap.width / 2 + (Math.random() - 0.5) * 40, wrap.height / 2 + (Math.random() - 0.5) * 40);
    addComponentToCanvas(type, cw.x, cw.y, { icDefId: icDefId || null, highlight: true });
  }

  function deleteSelection(): void {
    if (state.selectedWireId) {
      state.wires = state.wires.filter(w => w.id !== state.selectedWireId);
      state.selectedWireId = null;
      soundFX.playClick(false);
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      historyMgr.saveSnapshot();
      markDirty(250);
      notify();
      return;
    }
    if (state.selectedIds.size > 0) {
      for (const id of state.selectedIds) {
        const c = state.components.find(x => x.id === id);
        if (c) spawnSparks(c.x, c.y);
      }
      state.components = state.components.filter(c => !state.selectedIds.has(c.id));
      state.wires = state.wires.filter(w => !state.selectedIds.has(w.fromCompId) && !state.selectedIds.has(w.toCompId));
      state.selectedIds.clear();
      soundFX.playClick(false);
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      historyMgr.saveSnapshot();
      markDirty(250);
      notify();
    }
  }

  function spawnClones(srcComps: LogicComponent[], srcWires: Wire[], offset: number): void {
    const idMap = new Map<string, string>();
    const groupIdMap = new Map<string, string>();
    const newComps: LogicComponent[] = [];
    for (const orig of srcComps) {
      const clone = deserializeCircuitData<LogicComponent>(serializeCircuitData(orig, false));
      clone.id = genId('c');
      if (orig.groupId) {
        let mappedGrp = groupIdMap.get(orig.groupId);
        if (!mappedGrp) {
          mappedGrp = genId('grp');
          groupIdMap.set(orig.groupId, mappedGrp);
        }
        clone.groupId = mappedGrp;
      }
      clone.x += offset;
      clone.y += offset;
      const noAnim = isEcoMode() || SETTINGS.reduceAnimations || prefersReducedMotion;
      clone.spawnScale = noAnim ? 1 : 0.2;
      clone.spawnVel = noAnim ? 0 : 8.5;
      if (clone.type === 'CUSTOM_IC') {
        const def = state.customICs.find(d => d.id === clone.icDefId) || clone.icSnapshot;
        if (def) clone.internalState.subState = cloneCleanSubNetlist(def.netlist);
      }
      idMap.set(orig.id, clone.id);
      newComps.push(clone);
    }
    const newWires: Wire[] = srcWires
      .filter(w => idMap.has(w.fromCompId) && idMap.has(w.toCompId))
      .map(w => ({
        id: genId('w'),
        fromCompId: idMap.get(w.fromCompId)!,
        fromPinId: w.fromPinId,
        toCompId: idMap.get(w.toCompId)!,
        toPinId: w.toPinId,
        signal: 0,
        width: w.width,
        curveOffset: w.curveOffset,
        waypoints: w.waypoints ? w.waypoints.map(pt => ({ ...pt })) : undefined,
        customColor: w.customColor
      }));
    state.components.push(...newComps);
    state.wires.push(...newWires);
    state.selectedIds = new Set(newComps.map(c => c.id));
    state.selectedWireId = null;
    soundFX.playPop(720);
    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    historyMgr.saveSnapshot();
    markDirty(300);
    notify();
  }

  function duplicateSelection(): void {
    if (state.selectedIds.size === 0) return;
    const comps = state.components.filter(c => state.selectedIds.has(c.id));
    spawnClones(comps, state.wires, 24);
  }

  function groupSelection(customName?: string): void {
    const comps = state.components.filter(c => state.selectedIds.has(c.id));
    if (comps.length < 2) {
      showToast('Selecciona 2 o más componentes para agruparlos', 'warn');
      return;
    }
    const existingGroups = new Set(state.components.map(c => c.groupId).filter(Boolean));
    const gid = genId('grp');
    const gname = (customName || `Módulo ${existingGroups.size + 1}`).trim();
    const gcolor = GROUP_COLORS[existingGroups.size % GROUP_COLORS.length];
    comps.forEach(c => {
      c.groupId = gid;
      c.groupName = gname;
      c.groupColor = gcolor;
    });
    soundFX.playPop(820);
    historyMgr.saveSnapshot();
    markDirty(250);
    showToast(`Grupo "${gname}" creado (${comps.length} elementos)`);
    notify();
  }

  function ungroupSelection(): void {
    const comps = state.components.filter(c => state.selectedIds.has(c.id) && c.groupId);
    if (comps.length === 0) {
      showToast('Los elementos seleccionados no pertenecen a ningún grupo', 'warn');
      return;
    }
    comps.forEach(c => {
      delete c.groupId;
      delete c.groupName;
      delete c.groupColor;
    });
    soundFX.playClick(false);
    historyMgr.saveSnapshot();
    markDirty(250);
    showToast(`Desagrupados ${comps.length} componente(s)`);
    notify();
  }

  function copySelection(cut = false): void {
    if (state.selectedIds.size === 0) return;
    const comps = state.components.filter(c => state.selectedIds.has(c.id));
    const wires = state.wires.filter(w => state.selectedIds.has(w.fromCompId) && state.selectedIds.has(w.toCompId));
    state.clipboard = deserializeCircuitData(serializeCircuitData({ comps, wires }, false));
    state.pasteOffsetCount = 0;
    showToast(cut ? 'Cortado' : `Copiado (${comps.length})`);
    if (cut) deleteSelection();
  }

  function pasteClipboard(): void {
    if (!state.clipboard || !state.clipboard.comps.length) {
      showToast('Portapapeles vacío', 'warn');
      return;
    }
    state.pasteOffsetCount++;
    spawnClones(state.clipboard.comps, state.clipboard.wires, 24 * state.pasteOffsetCount);
  }

  function rotateSelection(dir = 1): void {
    const cs = state.components.filter(c => state.selectedIds.has(c.id) && c.type !== 'LABEL');
    if (!cs.length) return;
    cs.forEach(c => {
      c.rot = (((c.rot || 0) + dir) % 4 + 4) % 4;
    });
    soundFX.playClick(true);
    historyMgr.saveSnapshot();
    markDirty(250);
  }

  function flipSelection(): void {
    const cs = state.components.filter(c => state.selectedIds.has(c.id) && c.type !== 'LABEL');
    if (!cs.length) return;
    cs.forEach(c => {
      c.flip = !c.flip;
    });
    soundFX.playClick(true);
    historyMgr.saveSnapshot();
    markDirty(250);
  }

  function alignSelection(mode: string): void {
    const cs = state.components.filter(c => state.selectedIds.has(c.id));
    if (cs.length < 2) return;
    const ext = (c: LogicComponent) => {
      const o = (c.rot || 0) % 2 === 1;
      return { hw: (o ? c.h : c.w) / 2, hh: (o ? c.w : c.h) / 2 };
    };
    const minL = Math.min(...cs.map(c => c.x - ext(c).hw));
    const maxR = Math.max(...cs.map(c => c.x + ext(c).hw));
    const minT = Math.min(...cs.map(c => c.y - ext(c).hh));
    const maxB = Math.max(...cs.map(c => c.y + ext(c).hh));
    const g = (v: number) => Math.round(v / 10) * 10;

    if (mode === 'dist-h' || mode === 'dist-v') {
      if (cs.length < 3) {
        showToast('Distribuir necesita 3 o más componentes', 'warn');
        return;
      }
      const key = mode === 'dist-h' ? 'x' : 'y';
      cs.sort((a, b) => a[key] - b[key]);
      const first = cs[0][key];
      const step = (cs[cs.length - 1][key] - first) / (cs.length - 1);
      cs.forEach((c, i) => {
        c[key] = g(first + i * step);
      });
    } else {
      cs.forEach(c => {
        const e = ext(c);
        if (mode === 'left') c.x = g(minL + e.hw);
        else if (mode === 'right') c.x = g(maxR - e.hw);
        else if (mode === 'hcenter') c.x = g((minL + maxR) / 2);
        else if (mode === 'top') c.y = g(minT + e.hh);
        else if (mode === 'bottom') c.y = g(maxB - e.hh);
        else if (mode === 'vcenter') c.y = g((minT + maxB) / 2);
      });
    }
    soundFX.playPop(640);
    historyMgr.saveSnapshot();
    markDirty(250);
  }

  function nudgeSelection(dx: number, dy: number): void {
    if (state.selectedIds.size === 0) return;
    for (const c of state.components) {
      if (state.selectedIds.has(c.id)) {
        c.x += dx;
        c.y += dy;
      }
    }
    markDirty(200);
    clearTimeout(state.nudgeTimer);
    state.nudgeTimer = setTimeout(() => historyMgr.saveSnapshot(), 350);
  }

  function centerAndFitView(): void {
    const wrap = canvasWrap.getBoundingClientRect();
    if (!wrap.width || !wrap.height) return;
    if (state.components.length === 0) {
      state.view.targetX = wrap.width / 2;
      state.view.targetY = wrap.height / 2;
      state.view.targetZoom = 1;
      markDirty(400);
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of state.components) {
      minX = Math.min(minX, c.x - c.w / 2 - 40);
      minY = Math.min(minY, c.y - c.h / 2 - 40);
      maxX = Math.max(maxX, c.x + c.w / 2 + 40);
      maxY = Math.max(maxY, c.y + c.h / 2 + 40);
    }
    const cw = Math.max(200, maxX - minX);
    const ch = Math.max(160, maxY - minY);
    const targetZoom = Math.max(0.35, Math.min(1.25, Math.min((wrap.width - 80) / cw, (wrap.height - 80) / ch)));
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    state.view.targetZoom = targetZoom;
    state.view.targetX = wrap.width / 2 - cx * targetZoom;
    state.view.targetY = wrap.height / 2 - cy * targetZoom;
    markDirty(400);
  }

  function zoomToSelection(): void {
    const wrap = canvasWrap.getBoundingClientRect();
    if (!wrap.width || !wrap.height) return;
    let targetComps = state.components.filter(c => state.selectedIds.has(c.id));
    if (targetComps.length === 0 && state.selectedWireId) {
      const w = state.wires.find(x => x.id === state.selectedWireId);
      if (w) targetComps = state.components.filter(c => c.id === w.fromCompId || c.id === w.toCompId);
    }
    if (targetComps.length === 0) {
      centerAndFitView();
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of targetComps) {
      minX = Math.min(minX, c.x - c.w / 2 - 50);
      minY = Math.min(minY, c.y - c.h / 2 - 50);
      maxX = Math.max(maxX, c.x + c.w / 2 + 50);
      maxY = Math.max(maxY, c.y + c.h / 2 + 50);
    }
    const cw = Math.max(160, maxX - minX);
    const ch = Math.max(120, maxY - minY);
    const targetZoom = Math.max(0.45, Math.min(1.65, Math.min((wrap.width - 80) / cw, (wrap.height - 80) / ch)));
    state.view.targetZoom = targetZoom;
    state.view.targetX = wrap.width / 2 - ((minX + maxX) / 2) * targetZoom;
    state.view.targetY = wrap.height / 2 - ((minY + maxY) / 2) * targetZoom;
    markDirty(350);
  }

  function jumpToNextConflict(): void {
    refreshConflicts();
    if (state.conflicts.length === 0) return;
    const idx = state.conflictCursor % state.conflicts.length;
    const target = state.conflicts[idx];
    state.conflictCursor = (idx + 1) % state.conflicts.length;

    if (target.kind === 'comp') {
      state.selectedIds = new Set([target.id]);
      state.selectedWireId = null;
      highlightNewlyAdded(target.id);
    } else {
      state.selectedIds.clear();
      state.selectedWireId = target.id;
    }

    const wrap = canvasWrap.getBoundingClientRect();
    const targetZoom = Math.max(0.9, state.view.zoom);
    state.view.targetZoom = targetZoom;
    state.view.targetX = wrap.width / 2 - target.x * targetZoom;
    state.view.targetY = wrap.height / 2 - target.y * targetZoom;
    markDirty(450);
    showToast(
      `Centrado en conflicto (${idx + 1}/${state.conflicts.length}): ${target.label}`,
      'warn'
    );
    notify();
  }

  function disconnectPinWires(compId: string, pinId: string): void {
    const before = state.wires.length;
    state.wires = state.wires.filter(
      w => !((w.fromCompId === compId && w.fromPinId === pinId) || (w.toCompId === compId && w.toPinId === pinId))
    );
    if (state.wires.length !== before) {
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      historyMgr.saveSnapshot();
      markDirty(250);
      showToast('Pin desconectado');
      notify();
    }
  }

  function cleanOrphanWires(): void {
    const compMap = new Map(state.components.map(c => [c.id, c]));
    const before = state.wires.length;
    state.wires = state.wires.filter(w => {
      const cf = compMap.get(w.fromCompId);
      const ct = compMap.get(w.toCompId);
      if (!cf || !ct) return false;
      return cf.pins.some(p => p.id === w.fromPinId) && ct.pins.some(p => p.id === w.toPinId);
    });
    const removed = before - state.wires.length;
    if (removed > 0) {
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      historyMgr.saveSnapshot();
      markDirty(250);
      showToast(`Limpiados ${removed} cable(s) huérfano(s)`);
      notify();
    } else {
      showToast('No hay cables huérfanos o rotos');
    }
  }

  function convertWireToTunnel(wireId: string): void {
    const w = state.wires.find(x => x.id === wireId);
    if (!w) return;
    const cFrom = state.components.find(c => c.id === w.fromCompId);
    const cTo = state.components.find(c => c.id === w.toCompId);
    const pFrom = cFrom?.pins.find(p => p.id === w.fromPinId);
    const pTo = cTo?.pins.find(p => p.id === w.toPinId);
    if (!cFrom || !cTo || !pFrom || !pTo) return;
    const bits = Math.max(1, Math.min(64, pFrom.width || pTo.width || w.width || 1));
    const baseTag = (cFrom.label || pFrom.label || 'NET').replace(/[^A-Za-z0-9_]/g, '_').toUpperCase().slice(0, 10) || 'NET';
    let tag = baseTag;
    let seq = 1;
    while (state.components.some(c => c.type === 'TUNNEL' && c.tunnelTag === tag)) {
      tag = `${baseTag}_${seq++}`;
    }

    const sx = pinWX(cFrom, pFrom);
    const sy = pinWY(cFrom, pFrom);
    const tx = createComponent('TUNNEL', sx + 70, sy, { bits, tunnelDir: 'out', tunnelTag: tag });
    state.components.push(tx);

    const dx = pinWX(cTo, pTo);
    const dy = pinWY(cTo, pTo);
    const rx = createComponent('TUNNEL', dx - 70, dy, { bits, tunnelDir: 'in', tunnelTag: tag });
    state.components.push(rx);

    state.wires = state.wires.filter(x => x.id !== w.id);
    state.wires.push(
      { id: genId('w'), fromCompId: cFrom.id, fromPinId: pFrom.id, toCompId: tx.id, toPinId: 'in0', signal: 0, width: bits },
      { id: genId('w'), fromCompId: rx.id, fromPinId: 'out', toCompId: cTo.id, toPinId: pTo.id, signal: 0, width: bits }
    );
    state.selectedWireId = null;
    state.selectedIds = new Set([tx.id, rx.id]);
    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    historyMgr.saveSnapshot();
    soundFX.playPop(760);
    showToast(`Cable convertido en túnel inalámbrico "${tag}"`);
    markDirty(250);
    notify();
  }

  function convertLongWiresToTunnels(minDist = 380, onlySelection = false): void {
    const longWires = state.wires.filter(w => {
      if (onlySelection && !state.selectedIds.has(w.fromCompId) && !state.selectedIds.has(w.toCompId)) return false;
      const cFrom = state.components.find(c => c.id === w.fromCompId);
      const cTo = state.components.find(c => c.id === w.toCompId);
      const pFrom = cFrom?.pins.find(p => p.id === w.fromPinId);
      const pTo = cTo?.pins.find(p => p.id === w.toPinId);
      if (!cFrom || !cTo || !pFrom || !pTo) return false;
      if (cFrom.type === 'TUNNEL' || cTo.type === 'TUNNEL') return false;
      if (onlySelection) return true;
      return Math.hypot(pinWX(cTo, pTo) - pinWX(cFrom, pFrom), pinWY(cTo, pTo) - pinWY(cFrom, pFrom)) >= minDist;
    });
    if (longWires.length === 0) {
      showToast(onlySelection ? 'La selección no tiene cables para convertir' : 'No hay cables largos (>380px) para convertir', 'warn');
      return;
    }
    const txByNet = new Map<string, LogicComponent>();
    let converted = 0;
    for (const w of longWires) {
      const cFrom = state.components.find(c => c.id === w.fromCompId);
      const cTo = state.components.find(c => c.id === w.toCompId);
      const pFrom = cFrom?.pins.find(p => p.id === w.fromPinId);
      const pTo = cTo?.pins.find(p => p.id === w.toPinId);
      if (!cFrom || !cTo || !pFrom || !pTo) continue;
      const netKey = `${cFrom.id}|${pFrom.id}`;
      const bits = Math.max(1, Math.min(64, pFrom.width || pTo.width || w.width || 1));
      let tx = txByNet.get(netKey);
      if (!tx) {
        const baseTag = (cFrom.label || pFrom.label || 'BUS').replace(/[^A-Za-z0-9_]/g, '_').toUpperCase().slice(0, 8) || 'BUS';
        let tag = baseTag;
        let seq = 1;
        while (state.components.some(c => c.type === 'TUNNEL' && c.tunnelTag === tag)) {
          tag = `${baseTag}_${seq++}`;
        }
        tx = createComponent('TUNNEL', pinWX(cFrom, pFrom) + 70, pinWY(cFrom, pFrom), { bits, tunnelDir: 'out', tunnelTag: tag });
        state.components.push(tx);
        state.wires.push({ id: genId('w'), fromCompId: cFrom.id, fromPinId: pFrom.id, toCompId: tx.id, toPinId: 'in0', signal: 0, width: bits });
        txByNet.set(netKey, tx);
      }
      const rx = createComponent('TUNNEL', pinWX(cTo, pTo) - 70, pinWY(cTo, pTo), { bits, tunnelDir: 'in', tunnelTag: tx.tunnelTag });
      state.components.push(rx);
      state.wires = state.wires.filter(x => x.id !== w.id);
      state.wires.push({ id: genId('w'), fromCompId: rx.id, fromPinId: 'out', toCompId: cTo.id, toPinId: pTo.id, signal: 0, width: bits });
      converted++;
    }
    state.selectedIds.clear();
    state.selectedWireId = null;
    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    historyMgr.saveSnapshot();
    soundFX.playPop(820);
    showToast(`${converted} cable(s) convertidos en túneles inalámbricos`);
    markDirty(300);
    notify();
  }

  function autoTidy(): void {
    const comps = state.components.filter(c => c.type !== 'LABEL');
    if (!comps.length) {
      showToast('No hay nada que ordenar', 'warn');
      return;
    }
    lsLayout(comps, state.wires, 0, 0);
    historyMgr.saveSnapshot();
    centerAndFitView();
    soundFX.playPop(700);
    showToast('Circuito ordenado automáticamente');
  }

  function openModal(id: Exclude<ModalId, null>, tab: 'ls' | 'circ' = 'ls'): void {
    if (id === 'script-modal') {
      state.scriptInitialText = exportCircuitToLogicScript(state.components, state.wires);
      state.scriptInitialTab = tab;
    }
    state.activeModal = id;
    state.contextMenu = { open: false, x: 0, y: 0, items: [] };
    notify();
  }

  function closeModal(): void {
    if (state.activeModal === null) return;
    state.activeModal = null;
    state.exportRequest = null;
    notify();
  }

  function openExportModal(kind: ExportKind): void {
    state.exportRequest = {
      kind,
      defaultName: getDefaultExportName(kind)
    };
    state.activeModal = 'export-modal';
    notify();
  }

  function confirmExport(filename: string): void {
    const kind = state.exportRequest?.kind || 'lspro';
    const finalName = sanitizeExportFilename(filename, kind);

    if (kind === 'lspro') {
      const payload = exportLsProData({
        author: 'Alejandro Arbós Gómez',
        components: state.components,
        wires: state.wires,
        customICs: state.customICs
      });
      const blob = new Blob([payload], { type: 'application/json' });
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = finalName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      historyMgr.markExported();
      showToast(`Proyecto guardado (${finalName})`);
    } else if (kind === 'png') {
      const a = document.createElement('a');
      a.href = mainCanvas.toDataURL('image/png');
      a.download = finalName;
      a.click();
      showToast(`Captura PNG exportada (${finalName})`);
    } else {
      const res = exportCircuitToLogisimCirc(state.components, state.wires, 'main');
      const blob = new Blob([res.xml], { type: 'application/xml;charset=utf-8' });
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = finalName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(`Archivo .circ descargado (${finalName})`);
    }

    state.activeModal = null;
    state.exportRequest = null;
    notify();
  }

  function openTruthTable(): void {
    state.truthTable = computeTruthTable(state.components, state.wires, state.customICs);
    state.activeModal = 'truth-table-modal';
    notify();
  }

  function loadPresetCircuit(key: string): void {
    state.presetId = key;
    const built = buildPresetCircuit(key);
    state.components = built.components;
    state.wires = built.wires;
    state.analyzerSamples = [];
    state.selectedIds.clear();
    state.selectedWireId = null;

    if (built.recommendedMultiplier) {
      state.clockMultiplier = built.recommendedMultiplier;
      const clocks = state.components.filter(c => c.type === 'CLOCK');
      for (let i = 0; i < 4100; i++) {
        for (const clk of clocks) clk.internalState.clockOut = 0;
        solveNetwork(state.components, state.wires, false, state.customICs);
        evaluateSequentialEdges(state.components);
        for (const clk of clocks) clk.internalState.clockOut = 1;
        solveNetwork(state.components, state.wires, false, state.customICs);
        if (evaluateSequentialEdges(state.components)) {
          solveNetwork(state.components, state.wires, false, state.customICs);
        }
      }
    } else if (state.clockMultiplier >= 1000) {
      state.clockMultiplier = 1;
    }

    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    historyMgr.saveSnapshot(true);
    centerAndFitView();
    markDirty(400);
    notify();
  }

  function loadJsonFile(file: File): void {
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const text = String(ev.target?.result || '');
        const parsed = parseCircuitImport(text);
        const clean = sanitizeCircuitGraph(parsed);
        if (parsed.components.length > 0 && clean.components.length === 0) {
          throw new Error('Circuito inválido o componentes desconocidos');
        }
        state.components = clean.components;
        state.wires = clean.wires;
        state.customICs = clean.customICs;
        state.analyzerSamples = [];
        state.memCompId = null;
        if (state.activeModal === 'mem-modal') state.activeModal = null;
        state.selectedIds.clear();
        state.selectedWireId = null;
        evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
        refreshConflicts();
        historyMgr.saveSnapshot(true);
        centerAndFitView();
        showToast(parsed.format === 'lspro' ? `Proyecto .lspro (v${parsed.version}) cargado` : 'Circuito JSON cargado');
        notify();
      } catch {
        showToast('No se pudo leer el archivo (.lspro / .json)', 'warn');
      }
    };
    reader.onerror = () => showToast('Error leyendo el archivo', 'warn');
    reader.readAsText(file);
  }

  // Inline editor & context menu
  function openInlineEditor(comp: LogicComponent): void {
    const input = (refs.inlineInput || document.getElementById('inline-edit-input')) as HTMLInputElement | null;
    if (!input) return;
    const rect = mainCanvas.getBoundingClientRect();
    const scr = worldToScreen(comp.x, comp.y);
    state.inlineEditCompId = comp.id;
    input.value = comp.type === 'LABEL' ? comp.noteText || '' : comp.label || '';
    input.style.left = `${Math.max(10, Math.min(window.innerWidth - 180, rect.left + scr.x - 75))}px`;
    input.style.top = `${Math.max(54, Math.min(window.innerHeight - 44, rect.top + scr.y - 16))}px`;
    input.classList.remove('hidden');
    input.focus();
    input.select();
  }

  function commitInlineEditor(save = true): void {
    const input = (refs.inlineInput || document.getElementById('inline-edit-input')) as HTMLInputElement | null;
    if (!input || input.classList.contains('hidden')) return;
    if (save && state.inlineEditCompId) {
      const comp = state.components.find(c => c.id === state.inlineEditCompId);
      if (comp) {
        if (comp.type === 'LABEL') comp.noteText = input.value.trim() || 'Nota';
        else comp.label = input.value.trim();
        historyMgr.saveSnapshot();
        markDirty(200);
        notify();
      }
    }
    state.inlineEditCompId = null;
    input.classList.add('hidden');
  }

  function hideContextMenu(): void {
    if (!state.contextMenu.open) return;
    state.contextMenu = { open: false, x: 0, y: 0, items: [] };
    notify();
  }

  function showContextMenu(sx: number, sy: number, wPos: { x: number; y: number }): void {
    const compHit = hitTestComponent(wPos);
    const wireHit = compHit ? null : hitTestWire(wPos, 9 / state.view.zoom);
    const items: ContextMenuItem[] = [];

    if (compHit) {
      if (!state.selectedIds.has(compHit.id)) {
        state.selectedIds = new Set([compHit.id]);
        state.selectedWireId = null;
      }
      items.push({ label: 'Editar etiqueta / texto (F2)', action: () => openInlineEditor(compHit) });
      if (compHit.type === 'RAM_N' || compHit.type === 'ROM_N' || compHit.type === 'DUAL_RAM_N') {
        items.push({
          label: 'Abrir Editor Hexadecimal',
          action: () => {
            state.memCompId = compHit.id;
            openModal('mem-modal');
          }
        });
      }
      items.push({ label: 'Duplicar selección (Ctrl+D)', action: duplicateSelection });
      if (state.selectedIds.size >= 2) {
        items.push({ label: '⊞ Agrupar selección (Ctrl+G)', action: () => groupSelection() });
      }
      if (compHit.groupId) {
        items.push({
          label: 'Seleccionar grupo entero',
          action: () => {
            state.selectedIds = new Set(state.components.filter(x => x.groupId === compHit.groupId).map(x => x.id));
            markDirty(200);
            notify();
          }
        });
        items.push({ label: '⊟ Sacar del grupo (Ctrl+Shift+G)', action: ungroupSelection });
      }
      if (compHit.type !== 'LABEL') {
        items.push({ label: 'Rotar 90° (R)', action: () => rotateSelection(1) });
        items.push({ label: 'Voltear (H)', action: flipSelection });
        items.push({
          label: compHit.probe ? 'Quitar del Osciloscopio' : 'Enviar al Osciloscopio',
          action: () => {
            compHit.probe = !compHit.probe;
            historyMgr.saveSnapshot();
            markDirty(200);
            notify();
          }
        });
      }
      items.push({ label: 'Eliminar (Supr)', danger: true, action: deleteSelection });
    } else if (wireHit) {
      state.selectedIds.clear();
      state.selectedWireId = wireHit.id;
      items.push({
        label: '↺ Resetear curvatura del cable',
        action: () => {
          wireHit.curveOffset = 0;
          wireHit.waypoints = undefined;
          historyMgr.saveSnapshot();
          markDirty(200);
          showToast('Trazado del cable reiniciado');
          notify();
        }
      });
      items.push({ label: 'Convertir cable en Túnel inalámbrico', action: () => convertWireToTunnel(wireHit.id) });
      items.push({ label: 'Cambiar estilo Bézier / Ortogonal', action: actions.toggleWireStyle });
      items.push({ label: 'Eliminar conductor (Supr)', danger: true, action: deleteSelection });
    } else {
      items.push({ label: 'Centrar y ajustar vista (F)', action: centerAndFitView });
      items.push({ label: 'Ordenar circuito automáticamente (O)', action: autoTidy });
      items.push({ label: 'Despejar cables largos → Túneles', action: () => convertLongWiresToTunnels(380) });
      items.push({ label: 'Limpiar cables huérfanos', action: cleanOrphanWires });
      items.push({ label: 'Sintetizador Booleano ƒ(x)', action: () => openModal('bool-synth-modal') });
      items.push({ label: 'Generar Tabla de Verdad', action: openTruthTable });
    }

    state.contextMenu = { open: true, x: sx, y: sy, items };
    notify();
  }

  // Library thumbnails cache
  const thumbCache = new Map<string, string | null>();
  function getLibThumb(type: string): string | null {
    if (type === 'CUSTOM_IC') return null;
    const key = `${state.theme}|${type}`;
    if (thumbCache.has(key)) return thumbCache.get(key) || null;
    let url: string | null = null;
    try {
      const c = createComponent(type, 0, 0, { noAnim: true });
      const cw = 84;
      const ch = 56;
      const cv = document.createElement('canvas');
      cv.width = cw;
      cv.height = ch;
      const cx = cv.getContext('2d');
      if (cx) {
        cx.translate(cw / 2, ch / 2);
        const k = Math.min(1, (cw - 6) / (c.w + 16), (ch - 4) / (c.h + 14));
        cx.scale(k, k);
        drawComponent(cx, c, state.theme, new Set(), null, null, 1, isEcoMode());
        url = cv.toDataURL();
      }
    } catch {
      url = null;
    }
    thumbCache.set(key, url);
    return url;
  }

  // Actions exposed to React
  const actions: StudioActions = {
    loadPreset: key => loadPresetCircuit(key),
    toggleSim: () => {
      state.simRunning = !state.simRunning;
      markDirty(200);
      notify();
    },
    stepSim: () => {
      state.simRunning = false;
      stepSimulation(0.05, true);
      soundFX.playClick(true);
      notify();
    },
    setGlobalClockHz: hz => {
      state.globalClockHz = hz;
      savePrefs();
      notify();
    },
    setClockMultiplier: mult => {
      state.clockMultiplier = mult || 1;
      savePrefs();
      markDirty(200);
      notify();
    },
    toggleWireStyle: () => {
      state.wireStyle = state.wireStyle === 'bezier' ? 'orthogonal' : 'bezier';
      savePrefs();
      markDirty(250);
      notify();
    },
    cycleWireVisibility: () => {
      const order: WireVisibilityMode[] = ['all', 'dim_inactive', 'selected_only'];
      state.wireVisibility = order[(order.indexOf(state.wireVisibility) + 1) % order.length];
      savePrefs();
      markDirty(250);
      notify();
    },
    toggleProbeMode: () => {
      state.probeMode = !state.probeMode;
      updateProbeHUD();
      notify();
    },
    setTheme: theme => {
      state.theme = theme;
      document.documentElement.setAttribute('data-theme', theme);
      savePrefs();
      markDirty(300);
      notify();
    },
    cycleTheme: () => {
      const nxt = nextTheme(state.theme);
      actions.setTheme(nxt);
      showToast(`Tema: ${nxt === 'cyber' ? 'Cyber Dark' : nxt === 'blueprint' ? 'Blueprint' : 'Clean Lab'}`);
    },
    toggleSound: () => {
      soundFX.enabled = !soundFX.enabled;
      showToast(soundFX.enabled ? 'Sonido WebAudio activado' : 'Sonido silenciado');
      savePrefs();
      notify();
    },

    openModal: id => openModal(id),
    closeModal,
    openExportModal,
    confirmExport,
    openTruthTable,
    exportTruthTableCsv: () => {
      if (!state.truthTable?.csv) return;
      const blob = new Blob([state.truthTable.csv], { type: 'text/csv;charset=utf-8;' });
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = 'tabla_verdad_logicstudio.csv';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    },
    injectTruthTableRow: (usedInputIds, inBits) => {
      usedInputIds.forEach((id, idx) => {
        const inp = state.components.find(c => c.id === id);
        if (inp) inp.internalState.value = inBits[idx];
      });
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      historyMgr.saveSnapshot();
      soundFX.playClick(true);
      showToast('Combinación inyectada en el circuito');
      markDirty(200);
      notify();
    },

    toggleAnalyzer: () => {
      state.analyzerOpen = !state.analyzerOpen;
      state.analyzerDirty = true;
      markDirty(250);
      notify();
    },
    toggleAnalyzerPause: () => {
      state.analyzerPaused = !state.analyzerPaused;
      notify();
    },
    clearAnalyzer: () => {
      state.analyzerSamples = [];
      state.analyzerDirty = true;
      notify();
    },

    undo: () => {
      if (historyMgr.undo()) showToast('Deshecho');
    },
    redo: () => {
      if (historyMgr.redo()) showToast('Rehecho');
    },
    toggleGroupFromTopbar: () => {
      if (state.selectedIds.size >= 2) {
        groupSelection();
      } else if ([...state.selectedIds].some(id => state.components.find(c => c.id === id)?.groupId)) {
        ungroupSelection();
      } else {
        showToast('Selecciona 2 o más componentes para agruparlos (Ctrl+G)', 'warn');
      }
    },
    openFileImport: loadJsonFile,
    requestClearCanvas: () => {
      if (state.components.length === 0 && state.wires.length === 0) {
        showToast('El lienzo ya está vacío', 'warn');
        return;
      }
      openModal('confirm-clear-modal');
    },
    confirmClearCanvas: () => {
      state.components = [];
      state.wires = [];
      state.analyzerSamples = [];
      state.selectedIds.clear();
      state.selectedWireId = null;
      refreshConflicts();
      historyMgr.saveSnapshot();
      state.activeModal = null;
      markDirty(250);
      showToast('Lienzo limpiado');
      notify();
    },

    setLibraryHidden: hidden => {
      state.libHidden = hidden;
      if (!hidden && typeof window !== 'undefined' && window.innerWidth <= 720) {
        state.selectedIds.clear();
        state.selectedWireId = null;
      }
      savePrefs();
      notify();
    },
    expandAllCategories: () => {
      state.collapsedCats.clear();
      notify();
    },
    collapseAllCategories: () => {
      CATEGORIES.forEach(c => state.collapsedCats.add(c));
      notify();
    },
    toggleCategoryCollapsed: cat => {
      if (state.collapsedCats.has(cat)) state.collapsedCats.delete(cat);
      else state.collapsedCats.add(cat);
      notify();
    },
    setLibSearch: q => {
      state.libSearch = q;
      notify();
    },
    setLibCatFilter: cat => {
      state.libCatFilter = cat || 'ALL';
      notify();
    },
    toggleFavsOnly: () => {
      state.libFavsOnly = !state.libFavsOnly;
      notify();
    },
    toggleFavoriteType: type => {
      if (state.favoriteTypes.has(type)) state.favoriteTypes.delete(type);
      else state.favoriteTypes.add(type);
      saveFavorites();
      notify();
    },
    setDefaultBitWidth: bits => {
      SETTINGS.defaultBitWidth = bits;
      savePrefs();
      showToast(`Ancho predeterminado: ${bits} bits`);
      notify();
    },
    addComponentFromLibrary,

    zoomIn: () => {
      const wrap = canvasWrap.getBoundingClientRect();
      interaction.applyZoomAtScreen(wrap.width / 2, wrap.height / 2, 1.2);
    },
    zoomOut: () => {
      const wrap = canvasWrap.getBoundingClientRect();
      interaction.applyZoomAtScreen(wrap.width / 2, wrap.height / 2, 1 / 1.2);
    },
    zoomFit: centerAndFitView,
    zoomSelection: zoomToSelection,
    jumpToNextConflict,

    synthesizeBoolean: expr => {
      const built = synthesizeBooleanCircuit(expr);
      state.components = built.components;
      state.wires = built.wires;
      state.analyzerSamples = [];
      state.selectedIds.clear();
      state.selectedWireId = null;
      refreshConflicts();
      historyMgr.saveSnapshot();
      centerAndFitView();
      state.activeModal = null;
      markDirty(300);
      showToast('Circuito sintetizado automáticamente');
      notify();
    },
    createCustomIC: rawName => {
      const name = (rawName || 'CHIP_IC').trim().toUpperCase().slice(0, 14) || 'CHIP_IC';
      const inputs = state.components.filter(c => ['SWITCH', 'BUTTON', 'HIGH', 'LOW', 'CONST_N'].includes(c.type));
      const outputs = state.components.filter(c => ['LED', 'PROBE', 'HEX_DISPLAY_N'].includes(c.type));
      if (inputs.length === 0 || outputs.length === 0) {
        showToast('El IC necesita al menos 1 entrada y 1 salida LED/Sonda/Display', 'warn');
        return;
      }
      const netCopy = deserializeCircuitData<{ components: LogicComponent[]; wires: Wire[] }>(
        serializeCircuitData({ components: state.components, wires: state.wires }, false)
      );
      const def: CustomICDef = {
        id: genId('ic'),
        name,
        inputs: inputs.map((c, i) => ({ compId: c.id, name: c.label || `I${i}`, width: c.bits || 1 })),
        outputs: outputs.map((c, i) => ({
          compId: c.id,
          pinId: c.type === 'HEX_DISPLAY_N' ? 'd' : 'in0',
          name: c.label || `O${i}`,
          width: c.bits || 1
        })),
        netlist: netCopy
      };
      state.customICs.push(def);
      state.activeModal = null;
      soundFX.playPop(880);
      showToast(`Chip "${name}" guardado en Mis Chips (IC)`);
      notify();
    },
    getCommandPaletteEntries: (): CommandPaletteEntry[] => [
      { id: 'act-learn', tag: 'ACCIÓN', label: 'Abrir Modo Aprendizaje desde 0', run: () => openModal('learn-modal') },
      { id: 'act-group', tag: 'ACCIÓN', label: 'Agrupar componentes seleccionados (Ctrl+G)', run: () => groupSelection() },
      { id: 'act-ungroup', tag: 'ACCIÓN', label: 'Desagrupar componentes seleccionados (Ctrl+Shift+G)', run: ungroupSelection },
      { id: 'act-bool', tag: 'ACCIÓN', label: 'Sintetizador Booleano ƒ(x)', run: () => openModal('bool-synth-modal') },
      { id: 'act-tt', tag: 'ACCIÓN', label: 'Generar Tabla de Verdad Automática', run: openTruthTable },
      { id: 'act-ic', tag: 'ACCIÓN', label: 'Empaquetar Circuito como Chip IC', run: () => openModal('custom-ic-modal') },
      { id: 'act-fit', tag: 'ACCIÓN', label: 'Centrar y Ajustar Vista (F)', run: centerAndFitView },
      { id: 'act-wirevis', tag: 'ACCIÓN', label: 'Alternar Visibilidad de Cables (Todos / Activos / Foco)', run: actions.cycleWireVisibility },
      { id: 'act-tunnels', tag: 'ACCIÓN', label: 'Despejar cables largos → Túneles inalámbricos (>380px)', run: () => convertLongWiresToTunnels(380) },
      { id: 'act-circ', tag: 'ACCIÓN', label: 'Exportar circuito actual a Logisim-evolution (.circ)', run: () => openModal('script-modal', 'circ') },
      { id: 'act-png', tag: 'ACCIÓN', label: 'Exportar Captura PNG', run: () => openExportModal('png') },
      { id: 'act-script', tag: 'ACCIÓN', label: 'Abrir editor LogicScript (circuito actual + Logisim)', run: () => openModal('script-modal', 'ls') },
      { id: 'act-chal', tag: 'ACCIÓN', label: 'Abrir Modo Ejercicios (Retos)', run: () => openModal('challenges-modal') },
      { id: 'act-tidy', tag: 'ACCIÓN', label: 'Ordenar circuito automáticamente (O)', run: autoTidy },
      { id: 'act-settings', tag: 'ACCIÓN', label: 'Ajustes (trackpad, doble clic, osciloscopio, cables…)', run: () => openModal('settings-modal') },
      { id: 'act-shortcuts', tag: 'ACCIÓN', label: 'Atajos de teclado (?)', run: () => openModal('shortcuts-modal') },
      ...state.components
        .filter(c => c.label)
        .map(c => ({
          id: `comp-${c.id}`,
          tag: 'EN LIENZO',
          label: `Ir a "${c.label}" (${c.type})`,
          run: () => {
            const wrap = canvasWrap.getBoundingClientRect();
            state.selectedIds = new Set([c.id]);
            state.selectedWireId = null;
            state.view.targetZoom = Math.max(0.85, state.view.zoom);
            state.view.targetX = wrap.width / 2 - c.x * state.view.targetZoom;
            state.view.targetY = wrap.height / 2 - c.y * state.view.targetZoom;
            highlightNewlyAdded(c.id);
            markDirty(300);
            notify();
          }
        })),
      ...COMPONENT_CATALOG.map(c => ({
        id: `cat-${c.type}`,
        tag: 'COMPONENTE',
        label: `Añadir ${c.name} [${c.type}] (${c.badge})`,
        run: () => {
          const wrap = canvasWrap.getBoundingClientRect();
          const cw = screenToWorld(wrap.width / 2, wrap.height / 2);
          addComponentToCanvas(c.type, cw.x, cw.y, { highlight: true });
        }
      }))
    ],

    selectChallenge: id => challengesMgr.selectChallenge(id),
    prepareChallenge: () => challengesMgr.prepareCanvas(),
    validateActiveChallenge: () => challengesMgr.runValidation(),
    clearActiveChallenge: () => challengesMgr.clearActive(),

    selectLesson: id => learnMgr.selectLesson(id),
    loadActiveLessonStarter: () => learnMgr.loadStarter(),
    checkActiveLesson: () => learnMgr.checkActive(),

    buildLogicScript: (code, replace) => {
      const res = compileLogicScript(code, state.components, replace, state.customICs);
      if (res.errors.length === 0) {
        if (replace) {
          state.components = res.components || [];
          state.wires = res.wireList || [];
          state.analyzerSamples = [];
        } else {
          state.components.push(...(res.components || []));
          state.wires.push(...(res.wireList || []));
        }
        state.selectedIds.clear();
        state.selectedWireId = null;
        refreshConflicts();
        historyMgr.saveSnapshot();
        centerAndFitView();
        soundFX.playPop(820);
        markDirty(350);
        showToast(`Construido: ${res.comps} componentes`);
        try {
          localStorage.setItem(SCRIPT_KEY, code);
        } catch {
          // ignore
        }
        notify();
      }
      return res;
    },
    transcribeCircuitToScript: () => exportCircuitToLogicScript(state.components, state.wires),
    transcribeCircuitToLogisim: () => exportCircuitToLogisimCirc(state.components, state.wires, 'main'),

    applyPerfProfile: prof => {
      SETTINGS.perfProfile = prof;
      if (prof === 'high') {
        SETTINGS.quality = 'high';
        SETTINGS.ecoMode = false;
        SETTINGS.fpsCap = 60;
        SETTINGS.particles = true;
        SETTINGS.showGrid = true;
        SETTINGS.showWireLabels = true;
        SETTINGS.reduceAnimations = false;
        SETTINGS.turboMaxCycles = 2048;
      } else if (prof === 'balanced') {
        SETTINGS.quality = 'auto';
        SETTINGS.ecoMode = false;
        SETTINGS.fpsCap = 60;
        SETTINGS.particles = true;
        SETTINGS.showGrid = true;
        SETTINGS.showWireLabels = true;
        SETTINGS.reduceAnimations = false;
        SETTINGS.turboMaxCycles = 512;
      } else if (prof === 'eco') {
        SETTINGS.quality = 'eco';
        SETTINGS.ecoMode = true;
        SETTINGS.fpsCap = 30;
        SETTINGS.particles = false;
        SETTINGS.showGrid = true;
        SETTINGS.showWireLabels = false;
        SETTINGS.reduceAnimations = true;
        SETTINGS.turboMaxCycles = 256;
      } else {
        SETTINGS.quality = 'eco';
        SETTINGS.ecoMode = true;
        SETTINGS.fpsCap = 15;
        SETTINGS.particles = false;
        SETTINGS.showGrid = false;
        SETTINGS.showWireLabels = false;
        SETTINGS.reduceAnimations = true;
        SETTINGS.turboMaxCycles = 128;
      }
      FX.degraded = false;
      applyVisualSettings();
      savePrefs();
      state.analyzerDirty = true;
      markDirty(300);
      const labels: Record<PerfProfile, string> = {
        high: 'Alta Calidad',
        balanced: 'Balanceado',
        eco: 'Portátil Eco',
        potato: 'Ultra Ligero (Máx. ahorro)'
      };
      showToast(`Perfil aplicado: ${labels[prof]}`);
      notify();
    },
    updateSettings: patch => {
      Object.assign(SETTINGS, patch);
      if (patch.quality === 'eco') SETTINGS.ecoMode = true;
      else if (patch.ecoMode === false && SETTINGS.quality === 'eco') SETTINGS.quality = 'auto';
      if (patch.defaultWireStyle) state.wireStyle = patch.defaultWireStyle;
      if (patch.wireVisibility) state.wireVisibility = patch.wireVisibility;
      FX.degraded = false;
      applyVisualSettings();
      savePrefs();
      state.analyzerDirty = true;
      markDirty(300);
      notify();
    },
    resetSettings: () => {
      Object.assign(SETTINGS, DEFAULT_SETTINGS);
      state.wireStyle = DEFAULT_SETTINGS.defaultWireStyle;
      state.wireVisibility = DEFAULT_SETTINGS.wireVisibility;
      state.clockMultiplier = DEFAULT_SETTINGS.clockMultiplier;
      FX.degraded = false;
      applyVisualSettings();
      savePrefs();
      markDirty(300);
      showToast('Ajustes restablecidos');
      notify();
    },
    autoTidy,

    clearSelection: () => {
      state.selectedIds.clear();
      state.selectedWireId = null;
      markDirty(200);
      notify();
    },
    copyText: (text, okMsg) => void copyText(text, okMsg),
    mutateCircuit: (fn, opts) => {
      fn();
      if (opts?.updatePinsForCompId) {
        const comp = state.components.find(c => c.id === opts.updatePinsForCompId);
        if (comp) {
          const validIds = new Set(comp.pins.map(p => p.id));
          state.wires = state.wires.filter(
            w => !((w.toCompId === comp.id && !validIds.has(w.toPinId)) || (w.fromCompId === comp.id && !validIds.has(w.fromPinId)))
          );
        }
      }
      if (opts?.evaluate) {
        evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
        refreshConflicts();
      }
      if (opts?.saveHistory) historyMgr.saveSnapshot();
      markDirty(250);
      notify();
    },
    disconnectPinWires,
    convertWireToTunnel,
    convertLongWiresToTunnels,
    rotateSelection,
    flipSelection,
    alignSelection,
    groupSelection,
    ungroupSelection,
    selectWholeGroup: gid => {
      state.selectedIds = new Set(state.components.filter(x => x.groupId === gid).map(x => x.id));
      markDirty(200);
      notify();
    },
    duplicateSelection,
    deleteSelection,
    resetChipState: compId => {
      const comp = state.components.find(c => c.id === compId);
      if (!comp) return;
      const fresh = createComponent(comp.type, comp.x, comp.y, {
        bits: comp.bits,
        addrBits: comp.addrBits,
        label: comp.label,
        color: comp.color,
        modBase: comp.modBase,
        noAnim: true,
        customICs: state.customICs
      });
      comp.internalState = fresh.internalState;
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      historyMgr.saveSnapshot();
      markDirty(250);
      showToast('Estado interno reiniciado');
      notify();
    },
    openMemoryEditor: compId => {
      state.memCompId = compId;
      openModal('mem-modal');
    },
    exportChipSnippet: compId => {
      const comp = state.components.find(c => c.id === compId);
      if (!comp) return;
      const snippet = exportCircuitToLogicScript([comp], []);
      void copyText(snippet, 'Snippet LogicScript del chip copiado');
    },
    showToast,

    hideContextMenu,
    setOnboardingStep: step => {
      state.onboardingStep = step;
      notify();
    },
    dismissOnboarding: () => {
      state.onboardingStep = null;
      try {
        localStorage.setItem(ONBOARDING_KEY, '1');
      } catch {
        // ignore
      }
      notify();
    },
    reopenOnboarding: () => {
      state.activeModal = null;
      state.onboardingStep = 0;
      notify();
    },
    getLibThumb
  };

  // Simulation loop
  function stepSimulation(dt: number, forceManualPulse = false): boolean {
    if (!state.simRunning && !forceManualPulse) return false;

    if (forceManualPulse) {
      for (const c of state.components) {
        if (c.type === 'CLOCK') {
          c.internalState.clockOut = c.internalState.clockOut === 1 ? 0 : 1;
        }
      }
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      recordAnalyzerSample();
      markDirty(250);
      return true;
    }

    const eco = isEcoMode();
    const mult = state.clockMultiplier || 1;
    state.simTime += dt;
    let simChanged = false;

    if (mult >= 1000) {
      const clocks = state.components.filter(c => c.type === 'CLOCK');
      const hasRaster = state.components.some(
        c => c.type === 'RAYCAST_CORE' || c.type === 'VGA_SCREEN' || c.type === 'ANIM32_GPU'
      );
      const maxCyc = Math.max(64, SETTINGS.turboMaxCycles ?? (hasRaster ? 512 : 256));
      const targetCycles = eco ? Math.min(maxCyc, hasRaster ? 256 : 128) : maxCyc;
      const budgetMs = SETTINGS.perfProfile === 'potato' ? 3 : eco ? 4 : 8;
      const t0 = performance.now();
      for (let i = 0; i < targetCycles; i++) {
        for (const clk of clocks) clk.internalState.clockOut = 0;
        solveNetwork(state.components, state.wires, false, state.customICs);
        evaluateSequentialEdges(state.components);

        for (const clk of clocks) clk.internalState.clockOut = 1;
        solveNetwork(state.components, state.wires, false, state.customICs);
        if (evaluateSequentialEdges(state.components)) {
          solveNetwork(state.components, state.wires, false, state.customICs);
        }
        if ((i & 31) === 31 && performance.now() - t0 > budgetMs) break;
      }
      simChanged = clocks.length > 0;
      if (simChanged) markDirty(120);
    } else if (mult > 1) {
      const subDt = dt / mult;
      for (let i = 0; i < mult; i++) {
        if (advanceClocks(state.components, subDt, state.globalClockHz)) simChanged = true;
        solveNetwork(state.components, state.wires, false, state.customICs);
        if (evaluateSequentialEdges(state.components)) {
          simChanged = true;
          solveNetwork(state.components, state.wires, false, state.customICs);
        }
      }
      if (simChanged) markDirty(120);
    } else {
      simChanged = evaluateCircuitDeterministic(state.components, state.wires, dt, state.globalClockHz, state.customICs);
    }

    for (const c of state.components) {
      if (c.type === 'BUZZER' && c.pinValues.in0 === 1) {
        soundFX.playBuzzer(c.buzzerHz || 440);
      } else if (c.type === 'TONE_GEN' && bit(c.pinValues.gate) === 1) {
        const hz = Number(toUintN(c.pinValues.freq, 12));
        if (hz >= 20) {
          const waves: OscillatorType[] = ['square', 'sawtooth', 'triangle', 'sine'];
          const wIdx = Number(toUintN(c.pinValues.wave, 2)) & 3;
          soundFX.playBuzzer(hz, waves[wIdx]);
        }
      }
    }

    state.oscillationTickTimer += dt;
    if (state.oscillationTickTimer >= 0.08) {
      state.oscillationTickTimer = 0;
      const hasOsc = state.components.some(c => c.unstable);
      if (hasOsc) {
        for (const c of state.components) {
          if (c.unstable && c.type === 'NOT') {
            c.pinValues.out = c.pinValues.out === 1 ? 0 : 1;
          }
        }
        solveNetwork(state.components, state.wires, false, state.customICs);
        simChanged = true;
      }
    }

    updateProbeStats(dt);
    state.analyzerTimer += dt;
    const analyzerInterval = eco ? 0.12 : 0.045;
    if (state.analyzerTimer >= analyzerInterval) {
      state.analyzerTimer = 0;
      if (!state.analyzerPaused && state.analyzerOpen) recordAnalyzerSample();
    }
    if (state.probeMode) updateProbeHUD();
    return simChanged;
  }

  // Canvas rendering
  function setShadows(ctx: CanvasRenderingContext2D, on: boolean): void {
    const c = ctx as CanvasRenderingContext2D & { __noShadow?: boolean };
    if (on) {
      if (c.__noShadow) {
        delete (ctx as unknown as { shadowBlur?: number }).shadowBlur;
        c.__noShadow = false;
      }
    } else if (!c.__noShadow) {
      const desc = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'shadowBlur');
      desc?.set?.call(ctx, 0);
      Object.defineProperty(ctx, 'shadowBlur', {
        configurable: true,
        get() {
          return 0;
        },
        set() {}
      });
      c.__noShadow = true;
    }
  }

  function renderMinimap(viewW: number, viewH: number): void {
    if (!SETTINGS.showMinimap) return;
    const ctx = minimapCtx;
    const mw = minimapCanvas.width;
    const mh = minimapCanvas.height;
    const th = CANVAS_THEMES[state.theme];

    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, mw, mh);
    if (state.components.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const c of state.components) {
      minX = Math.min(minX, c.x - 80);
      minY = Math.min(minY, c.y - 80);
      maxX = Math.max(maxX, c.x + 80);
      maxY = Math.max(maxY, c.y + 80);
    }
    const cw = Math.max(400, maxX - minX);
    const ch = Math.max(300, maxY - minY);
    const scale = Math.min((mw - 12) / cw, (mh - 12) / ch);
    const ox = (mw - cw * scale) / 2 - minX * scale;
    const oy = (mh - ch * scale) / 2 - minY * scale;

    for (const c of state.components) {
      ctx.fillStyle = state.selectedIds.has(c.id) ? th.sig1 : th.compStroke;
      ctx.fillRect(
        ox + (c.x - c.w / 2) * scale,
        oy + (c.y - c.h / 2) * scale,
        Math.max(3, c.w * scale),
        Math.max(2, c.h * scale)
      );
    }

    const topLeft = screenToWorld(0, 0);
    const botRight = screenToWorld(viewW, viewH);
    ctx.strokeStyle = th.sig1;
    ctx.lineWidth = 1.2;
    ctx.strokeRect(
      ox + topLeft.x * scale,
      oy + topLeft.y * scale,
      (botRight.x - topLeft.x) * scale,
      (botRight.y - topLeft.y) * scale
    );
  }

  function syncCanvasBounds(): void {
    const rect = canvasWrap.getBoundingClientRect();
    const cw = Math.round(canvasWrap.clientWidth || rect.width);
    const ch = Math.round(canvasWrap.clientHeight || rect.height);
    if (cw > 0 && ch > 0 && (cw !== RS.w || ch !== RS.h)) {
      RS.w = cw;
      RS.h = ch;
    }
  }

  function renderMainCanvas(): void {
    if (!RS.ro) {
      syncCanvasBounds();
      if (window.ResizeObserver) {
        RS.ro = new ResizeObserver(() => {
          syncCanvasBounds();
          markDirty(250);
        });
        RS.ro.observe(canvasWrap);
      } else {
        RS.ro = true;
      }
    } else {
      syncCanvasBounds();
    }
    const W = RS.w;
    const H = RS.h;
    if (W <= 0 || H <= 0) return;

    const now = performance.now();
    const eco = isEcoMode();
    const q = SETTINGS.quality;
    const fast = eco || q === 'low' || now - FX.lastInteract < 140 || state.mode === 'PANNING' || state.view.targetX !== null;
    const glow = eco ? false : q === 'high' ? true : q === 'low' ? false : !(FX.degraded || fast);
    const lowRes = eco || q === 'low' || (q === 'auto' && FX.degraded && FX.ema > 40);
    const dpr = Math.min(window.devicePixelRatio || 1, eco ? 1 : lowRes ? 1.25 : 2);
    const bw = Math.floor(W * dpr);
    const bh = Math.floor(H * dpr);
    if (mainCanvas.width !== bw || mainCanvas.height !== bh) {
      mainCanvas.width = bw;
      mainCanvas.height = bh;
    }

    const ctx = mainCtx;
    const th = CANVAS_THEMES[state.theme];
    setShadows(ctx, glow);

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);

    if (SETTINGS.showGrid !== false) {
      let step = 20 * state.view.zoom;
      while (step < (eco ? 36 : 12) || (W / step) * (H / step) > (eco ? 900 : 2600)) step *= 2;
      const offsetX = ((state.view.x % step) + step) % step;
      const offsetY = ((state.view.y % step) + step) % step;
      ctx.fillStyle = th.gridDot;
      ctx.beginPath();
      for (let gx = offsetX; gx < W; gx += step) {
        for (let gy = offsetY; gy < H; gy += step) {
          ctx.rect(gx - 1, gy - 1, 2, 2);
        }
      }
      ctx.fill();
    }

    ctx.translate(state.view.x, state.view.y);
    ctx.scale(state.view.zoom, state.view.zoom);
    const z = state.view.zoom;
    const vis = {
      x0: -state.view.x / z - 80,
      y0: -state.view.y / z - 80,
      x1: (W - state.view.x) / z + 80,
      y1: (H - state.view.y) / z + 80
    };

    ctx.strokeStyle = th.gridAxis;
    ctx.lineWidth = 1 / z;
    ctx.beginPath();
    ctx.moveTo(-40, 0);
    ctx.lineTo(40, 0);
    ctx.moveTo(0, -40);
    ctx.lineTo(0, 40);
    ctx.stroke();

    if (state.snapGuides.length > 0) {
      ctx.save();
      ctx.strokeStyle = th.sig1;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1 / z;
      ctx.setLineDash([4 / z, 4 / z]);
      ctx.beginPath();
      for (const g of state.snapGuides) {
        if (g.axis === 'x') {
          ctx.moveTo(g.pos, vis.y0);
          ctx.lineTo(g.pos, vis.y1);
        } else {
          ctx.moveTo(vis.x0, g.pos);
          ctx.lineTo(vis.x1, g.pos);
        }
      }
      ctx.stroke();
      ctx.restore();
    }

    const rView: RenderStateView = {
      theme: state.theme,
      components: state.components,
      wires: state.wires,
      selectedIds: state.selectedIds,
      selectedWireId: state.selectedWireId,
      view: state.view,
      simRunning: state.simRunning,
      simTime: state.simTime,
      wireStyle: state.wireStyle,
      wireVisibility: state.wireVisibility,
      mode: state.mode,
      wiringFrom: state.wiringFrom,
      mouseWorld: state.mouseWorld,
      snapPin: state.snapPin,
      hoveredPin: state.hoveredPin,
      hoveredWire: state.hoveredWire,
      marqueeRect: state.marqueeRect,
      ripples: state.ripples,
      sparks: state.sparks,
      snapGuides: state.snapGuides
    };

    drawComponentGroups(ctx, rView);
    drawWires(ctx, rView, SETTINGS, vis, fast);

    for (const comp of state.components) {
      const m = Math.max(comp.w, comp.h) / 2 + 40;
      if (comp.x + m < vis.x0 || comp.x - m > vis.x1 || comp.y + m < vis.y0 || comp.y - m > vis.y1) continue;
      const hl = state.newlyAddedHighlights.get(comp.id) || 0;
      drawComponent(ctx, comp, state.theme, state.selectedIds, state.snapPin, state.hoveredPin, z, lowRes, hl);
    }

    for (const r of state.ripples) {
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = Math.max(0, r.alpha);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    for (const s of state.sparks) {
      ctx.save();
      ctx.fillStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    drawPinTooltip(ctx, rView);

    if (state.mode === 'MARQUEE' && state.marqueeRect) {
      const r = state.marqueeRect;
      ctx.fillStyle = 'rgba(0, 245, 212, 0.1)';
      ctx.strokeStyle = th.sig1;
      ctx.lineWidth = 1.2 / z;
      ctx.fillRect(r.x, r.y, r.w, r.h);
      ctx.strokeRect(r.x, r.y, r.w, r.h);
    }

    ctx.restore();
    if (state.components.length === 0) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = th.subText;
      ctx.globalAlpha = 0.72;
      ctx.font = '700 13px system-ui, -apple-system, sans-serif';
      ctx.fillText('Lienzo vacío', W / 2, H / 2 - 12);
      ctx.globalAlpha = 0.56;
      ctx.font = '500 11.5px system-ui, -apple-system, sans-serif';
      ctx.fillText('Arrastra componentes desde la izquierda, pulsa Ctrl+K o abre </> Script', W / 2, H / 2 + 10);
      ctx.restore();
    }
    if (now - RS.miniAt > (eco ? 450 : 110)) {
      RS.miniAt = now;
      renderMinimap(W, H);
    }
  }

  function renderAnalyzerCanvas(): void {
    if (!state.analyzerOpen) return;
    const wrap = analyzerCanvas.parentElement;
    if (!wrap) return;
    const rect = wrap.getBoundingClientRect();
    const dpr = isEcoMode() ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    if (
      analyzerCanvas.width !== Math.floor(rect.width * dpr) ||
      analyzerCanvas.height !== Math.floor(rect.height * dpr)
    ) {
      analyzerCanvas.width = Math.floor(rect.width * dpr);
      analyzerCanvas.height = Math.floor(rect.height * dpr);
    }

    const ctx = analyzerCtx;
    ctx.save();
    ctx.scale(dpr, dpr);
    const W = rect.width;
    const H = rect.height;
    const th = CANVAS_THEMES[state.theme];

    ctx.fillStyle = th.bg;
    ctx.fillRect(0, 0, W, H);

    const channels = getMonitoredChannels();
    if (channels.length !== state.analyzerChannelCount) {
      state.analyzerChannelCount = channels.length;
      notify();
    }

    if (channels.length === 0) {
      ctx.fillStyle = th.subText;
      ctx.font = '600 12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(
        'Añade un Reloj, Interruptor, LED o Nodo Sonda para visualizar las ondas digitales en tiempo real',
        W / 2,
        H / 2
      );
      ctx.restore();
      return;
    }

    const labelColW = 128;
    const rowH = H / channels.length;

    channels.forEach((ch, idx) => {
      const yTop = idx * rowH;
      const color = CHANNEL_COLORS[idx % CHANNEL_COLORS.length];

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, yTop + rowH);
      ctx.lineTo(W, yTop + rowH);
      ctx.stroke();

      ctx.fillStyle = th.compText;
      ctx.font = '700 11px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(ch.name.slice(0, 12), 10, yTop + rowH / 2);

      ctx.fillStyle = ch.val === 1 ? color : th.subText;
      ctx.fillText(String(ch.val), labelColW - 22, yTop + rowH / 2);

      const samples = state.analyzerSamples;
      if (samples.length > 1) {
        const plotW = W - labelColW - 12;
        const highY = yTop + 6;
        const lowY = yTop + rowH - 6;

        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        samples.forEach((s, si) => {
          const v = s[ch.id] === 1 ? 1 : 0;
          const x = labelColW + (si / (state.maxAnalyzerSamples - 1)) * plotW;
          const y = v === 1 ? highY : lowY;
          if (si === 0) ctx.moveTo(x, y);
          else {
            const prevV = samples[si - 1][ch.id] === 1 ? 1 : 0;
            const prevY = prevV === 1 ? highY : lowY;
            ctx.lineTo(x, prevY);
            ctx.lineTo(x, y);
          }
        });
        ctx.stroke();
      }
    });

    ctx.restore();
  }

  // Canvas interaction wiring
  const interaction = initCanvasInteraction({
    state,
    settings: SETTINGS,
    mainCanvas,
    canvasWrap,
    minimapCanvas,
    inlineInput: refs.inlineInput,
    hasOpenModal: () => state.activeModal !== null,
    closeAllModals: closeModal,
    screenToWorld,
    hitTestPin,
    findCompatibleSnapPin,
    hitTestWireHandle,
    hitTestComponent,
    hitTestWire,
    addComponentToCanvas,
    evaluateDeterministic: () => {
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
    },
    saveHistorySnapshot: () => historyMgr.saveSnapshot(),
    syncSelectionUI: () => notify(),
    markDirty,
    markInteraction: () => {
      FX.lastInteract = performance.now();
    },
    spawnRipple,
    showToast,
    updateProbeHUD,
    updateCoordsUI: (wx, wy) => {
      state.coordsText = `X: ${Math.round(wx)}, Y: ${Math.round(wy)}`;
    },
    updateZoomUI: () => notify(),
    openInlineEditor,
    commitInlineEditor,
    showContextMenu,
    hideContextMenu,
    openCommandPalette: () => openModal('cmd-palette-modal'),
    openExportModal,
    openShortcutsModal: () => openModal('shortcuts-modal'),
    toggleSim: actions.toggleSim,
    toggleProbeMode: actions.toggleProbeMode,
    toggleLibraryHidden: () => actions.setLibraryHidden(!state.libHidden),
    copySelection,
    pasteClipboard,
    nudgeSelection,
    autoTidy,
    rotateSelection,
    flipSelection,
    undo: actions.undo,
    redo: actions.redo,
    duplicateSelection,
    groupSelection: () => groupSelection(),
    ungroupSelection,
    deleteSelection,
    centerAndFitView,
    zoomToSelection,
    onWiresChanged: () => {
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      historyMgr.saveSnapshot();
      notify();
    }
  });

  // Load persisted preferences
  let loadedPrefs = false;
  try {
    const prefs = JSON.parse(readStorageWithFallback(PREFS_KEY, LEGACY_PREFS_KEY) || 'null');
    if (prefs) {
      loadedPrefs = true;
      if (['cyber', 'blueprint', 'clean'].includes(prefs.theme)) {
        state.theme = prefs.theme;
        document.documentElement.setAttribute('data-theme', prefs.theme);
      }
      if (prefs.wireStyle === 'orthogonal') state.wireStyle = 'orthogonal';
      if (prefs.wireVisibility && ['all', 'dim_inactive', 'selected_only'].includes(prefs.wireVisibility)) {
        state.wireVisibility = prefs.wireVisibility;
      }
      if (prefs.sound === false) soundFX.enabled = false;
      if (prefs.libHidden) state.libHidden = true;
      if (prefs.settings) Object.assign(SETTINGS, prefs.settings);
      if (prefs.hz) state.globalClockHz = Number(prefs.hz) || 2.0;
      if (prefs.clockMultiplier) state.clockMultiplier = Number(prefs.clockMultiplier) || 1;
    }
  } catch {
    // ignore corrupt prefs
  }
  if (!loadedPrefs) {
    const devMem = (navigator as { deviceMemory?: number }).deviceMemory;
    if (typeof devMem === 'number' && devMem <= 2) {
      SETTINGS.ecoMode = true;
    }
  }

  state.analyzerOpen = SETTINGS.openAnalyzerOnStart;
  applyVisualSettings();
  loadPresetCircuit('demo');

  try {
    const saved = readStorageWithFallback(AUTOSAVE_KEY, LEGACY_AUTOSAVE_KEY);
    if (saved) {
      const parsed = deserializeCircuitData<{
        components?: unknown[];
        wires?: unknown[];
        customICs?: unknown[];
      }>(saved);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && Array.isArray(parsed.components) && parsed.components.length > 0) {
        const clean = sanitizeCircuitGraph(parsed);
        if (clean.components.length > 0) {
          const cleanSnap = serializeCircuitData(clean);
          historyMgr.reset(cleanSnap);
          historyMgr.restoreSnapshot(cleanSnap);
          centerAndFitView();
          showToast('Sesión anterior restaurada');
        }
      }
    }
  } catch {
    // ignore corrupt autosave
  }

  // Global dirty & lifecycle listeners
  const dirtyEvs = [
    'pointerdown',
    'pointermove',
    'pointerup',
    'wheel',
    'keydown',
    'keyup',
    'click',
    'dblclick',
    'change',
    'input',
    'contextmenu',
    'drop',
    'dragover',
    'touchstart'
  ];
  const onAnyDirty = () => markDirty(300);
  dirtyEvs.forEach(ev => document.addEventListener(ev, onAnyDirty, { capture: true, passive: true }));

  const onResize = () => {
    syncCanvasBounds();
    markDirty(350);
  };
  window.addEventListener('resize', onResize);
  document.addEventListener('fullscreenchange', onResize);
  document.addEventListener('webkitfullscreenchange', onResize);

  const onBlur = () => {
    state.spacePressed = false;
    state.spaceDidPan = false;
    window.dispatchEvent(new Event('pointerup'));
  };
  const onBeforeUnload = () => historyMgr.flushNow();
  window.addEventListener('blur', onBlur);
  window.addEventListener('beforeunload', onBeforeUnload);

  let lastFrameTime = performance.now();
  let lastRenderAt = 0;
  let lastInspAt = 0;
  let lastFpsHudAt = performance.now();
  let fpsCounterFrames = 0;
  let frameN = 0;
  let rafId = 0;

  const onVisibilityChange = () => {
    if (!document.hidden) {
      lastFrameTime = performance.now();
      markDirty(200);
    }
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  function updateVisualAnimations(dt: number): void {
    for (const c of state.components) {
      if (c.spawnScale !== undefined && (c.spawnScale !== 1 || Math.abs(c.spawnVel || 0) > 0.01)) {
        const force = (1 - c.spawnScale) * 200;
        c.spawnVel = ((c.spawnVel || 0) + force * dt) * Math.exp(-15 * dt);
        c.spawnScale += c.spawnVel * dt;
        if (Math.abs(1 - c.spawnScale) < 0.004 && Math.abs(c.spawnVel) < 0.02) {
          c.spawnScale = 1;
          c.spawnVel = 0;
        }
      }
    }

    for (const [id, intensity] of state.newlyAddedHighlights.entries()) {
      const nextVal = intensity - dt * 0.62;
      if (nextVal <= 0) state.newlyAddedHighlights.delete(id);
      else state.newlyAddedHighlights.set(id, nextVal);
    }

    if (state.view.targetX !== null && state.view.targetY !== null && state.view.targetZoom !== null) {
      const ease = 1 - Math.exp(-12 * dt);
      state.view.x += (state.view.targetX - state.view.x) * ease;
      state.view.y += (state.view.targetY - state.view.y) * ease;
      state.view.zoom += (state.view.targetZoom - state.view.zoom) * ease;
      if (Math.hypot(state.view.targetX - state.view.x, state.view.targetY - state.view.y) < 0.6) {
        state.view.x = state.view.targetX;
        state.view.y = state.view.targetY;
        state.view.zoom = state.view.targetZoom;
        state.view.targetX = null;
        notify();
      }
    }

    for (let i = state.ripples.length - 1; i >= 0; i--) {
      const r = state.ripples[i];
      r.r += (r.maxR - r.r) * Math.min(1, dt * 8);
      r.alpha -= dt * 1.9;
      if (r.alpha <= 0) state.ripples.splice(i, 1);
    }

    for (let i = state.sparks.length - 1; i >= 0; i--) {
      const s = state.sparks[i];
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
      if (s.life <= 0) state.sparks.splice(i, 1);
    }
  }

  function mainLoop(now: number): void {
    if (document.hidden) {
      lastFrameTime = now;
      rafId = requestAnimationFrame(mainLoop);
      return;
    }
    const rawDt = now - lastFrameTime;
    const dt = Math.min(0.05, Math.max(0.001, rawDt / 1000));
    lastFrameTime = now;
    frameN++;
    FX.ema += (Math.min(rawDt, 120) - FX.ema) * 0.08;
    if (SETTINGS.quality === 'auto' && !SETTINGS.ecoMode && now > FX.checkAt) {
      FX.checkAt = now + 1000;
      if (!FX.degraded && FX.ema > 26 && state.components.length > 0) {
        FX.degraded = true;
        FX.retest = now + 25000;
      } else if (FX.degraded && now > FX.retest) {
        FX.degraded = false;
        FX.retest = Infinity;
      }
    }
    const eco = isEcoMode();
    FX.halfRate =
      eco || (SETTINGS.quality !== 'high' && (SETTINGS.quality === 'low' ? FX.ema > 30 : FX.degraded && FX.ema > 30));

    const simChanged = stepSimulation(dt, false);
    const hasActiveParticles =
      state.simRunning && SETTINGS.particles && !eco && state.wires.some(w => isSignalNonZero(w.signal));
    const animating =
      hasActiveParticles ||
      state.ripples.length > 0 ||
      state.sparks.length > 0 ||
      state.newlyAddedHighlights.size > 0 ||
      state.view.targetX !== null ||
      now < RS.until ||
      state.components.some(c => c.spawnScale !== undefined && c.spawnScale !== 1);
    updateVisualAnimations(dt);

    const fpsCap = SETTINGS.fpsCap || 60;
    const minFrameMs = fpsCap < 60 ? 1000 / fpsCap - 1 : 0;
    const capThrottled = minFrameMs > 0 && state.mode === 'IDLE' && now - lastRenderAt < minFrameMs;
    const ecoThrottled = eco && !RS.dirty && now - lastRenderAt < 33;
    const wasDirty = RS.dirty;

    if (
      (RS.dirty || simChanged || animating) &&
      !capThrottled &&
      !ecoThrottled &&
      !(FX.halfRate && !RS.dirty && !simChanged && (frameN & 1))
    ) {
      renderMainCanvas();
      RS.dirty = false;
      lastRenderAt = now;
      fpsCounterFrames++;
    }
    if ((state.analyzerDirty || wasDirty) && !capThrottled && !(eco && now - lastRenderAt < 33)) {
      renderAnalyzerCanvas();
      state.analyzerDirty = false;
    }

    if (now - lastInspAt >= (eco ? 360 : 140)) {
      lastInspAt = now;
      if (simChanged) refreshConflicts();
      const needsLiveTick =
        state.selectedIds.size > 0 ||
        state.selectedWireId !== null ||
        state.activeModal === 'mem-modal' ||
        state.probeMode;
      if (needsLiveTick) {
        state.liveTick += 1;
        notify();
      }
    }

    if (SETTINGS.showFpsCounter && now - lastFpsHudAt >= 500) {
      const measured = Math.round((fpsCounterFrames * 1000) / Math.max(1, now - lastFpsHudAt));
      state.fpsText = `${measured} FPS`;
      fpsCounterFrames = 0;
      lastFpsHudAt = now;
      notify();
    }

    rafId = requestAnimationFrame(mainLoop);
  }

  notify();
  rafId = requestAnimationFrame(mainLoop);

  return {
    getState: () => {
      if (!snapshotCache) snapshotCache = buildSnapshot();
      return snapshotCache;
    },
    subscribe: listener => {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    actions,
    dispose: () => {
      cancelAnimationFrame(rafId);
      clearTimeout(state.nudgeTimer);
      historyMgr.dispose();
      if (RS.ro instanceof ResizeObserver) RS.ro.disconnect();
      interaction.dispose();
      dirtyEvs.forEach(ev => document.removeEventListener(ev, onAnyDirty, { capture: true }));
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onResize);
      document.removeEventListener('webkitfullscreenchange', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('beforeunload', onBeforeUnload);
    }
  };
}
