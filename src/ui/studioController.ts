import {
  computeTruthTable,
  synthesizeBooleanCircuit,
  TruthTableResult
} from '../engine/booleanSynth';
import {
  CATEGORIES,
  COMPONENT_CATALOG,
  createComponent,
  getWorldPins,
  pinWX,
  pinWY,
  sanitizeCircuitGraph,
  syncComponentPins
} from '../engine/catalog';
import { getComponentDoc } from '../engine/componentDocs';
import {
  compileLogicScript,
  exportCircuitToLogicScript,
  lsLayout
} from '../engine/logicscript';
import { exportCircuitToLogisimCirc } from '../engine/logisimExport';
import { evaluateCircuitDeterministic } from '../engine/simulator';
import {
  AppSettings,
  CustomICDef,
  LogicComponent,
  PerfProfile,
  ThemeId,
  TouchTool,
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
  serializeCircuitData
} from '../engine/types';
import { buildPresetCircuit } from '../presets/circuits';
import {
  CanvasCommandContext,
  alignSelectionCmd,
  cleanOrphanWiresCmd,
  convertLongWiresToTunnelsCmd,
  convertWireToTunnelCmd,
  deleteSelectionCmd,
  disconnectPinWiresCmd,
  flipSelectionCmd,
  groupSelectionCmd,
  rotateSelectionCmd,
  spawnClonesCmd,
  ungroupSelectionCmd
} from './canvasCommands';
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
import {
  SubcircuitEditFrame,
  buildCustomICDefinition,
  commitIcEditSession,
  enterIcEditSession,
  loadGlobalCustomICs,
  mergeCustomICs,
  saveGlobalCustomICs
} from './customIcManager';
import { HistoryManager } from './historyManager';
import { LANG_KEY, LanguageCode, detectInitialLanguage, t, translatePerfProfile } from './i18n';
import { LearnManager } from './learnManager';
import { ProjectManager } from './projectManager';
import { SimulationBridge } from './simulationBridge';
import { soundFX } from './sound';
import {
  AUTOSAVE_KEY,
  DEFAULT_SETTINGS,
  FAVS_KEY,
  LEGACY_AUTOSAVE_KEY,
  LEGACY_FAVS_KEY,
  LEGACY_PREFS_KEY,
  LEGACY_RECENT_KEY,
  ONBOARDING_KEY,
  PREFS_KEY,
  RECENT_KEY,
  SCRIPT_KEY,
  computeCanvasDpr,
  detectCircuitConflicts,
  getDefaultExportName,
  isCompactViewport,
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
  PendingUnsavedConfirm,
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
  const isCoarsePointer = () =>
    typeof window !== 'undefined' &&
    ((typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches) ||
      'ontouchstart' in window);
  const isNowCompact = () =>
    typeof window !== 'undefined'
      ? isCompactViewport(window.innerWidth, window.innerHeight, isCoarsePointer())
      : false;
  let lastCompactFlag = isNowCompact();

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
  let initialStorageNotice: string | null = null;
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

  let initialLang: LanguageCode = 'es';
  try {
    initialLang = detectInitialLanguage(localStorage.getItem(LANG_KEY));
  } catch {
    initialLang = 'es';
  }
  if (typeof document !== 'undefined') {
    document.documentElement.lang = initialLang;
  }

  const projectMgr = new ProjectManager();
  const globalIcLoad = loadGlobalCustomICs();
  if (projectMgr.corruptionRecovered || globalIcLoad.corruptionRecovered) {
    initialStorageNotice =
      initialLang === 'en'
        ? 'Corrupted local storage entries were safely recovered without affecting the simulator.'
        : 'Se recuperaron datos dañados en almacenamiento local de forma segura sin afectar el simulador.';
  }

  const state = {
    language: initialLang as LanguageCode,
    workerActive: false,
    theme: 'cyber' as ThemeId,
    presetId: 'demo',
    components: [] as LogicComponent[],
    wires: [] as Wire[],
    customICs: [...globalIcLoad.customICs] as CustomICDef[],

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

    wireStyle: 'bezier' as WireStyle,
    wireVisibility: 'all' as WireVisibilityMode,
    probeMode: false,

    ripples: [] as RippleFX[],
    sparks: [] as SparkFX[],
    snapGuides: [] as Array<{ axis: 'x' | 'y'; pos: number }>,
    newlyAddedHighlights: new Map<string, number>(),

    mode: 'IDLE' as 'IDLE' | 'PANNING' | 'DRAGGING_COMP' | 'MARQUEE' | 'WIRING' | 'DRAGGING_WIRE_HANDLE',
    touchTool: 'select' as TouchTool,
    wireLocked: false,
    spacePressed: false,
    spaceDidPan: false,
    dragMoved: false,
    dragCommitted: true,
    wireDragMoved: false,
    dragWireHandle: null as { wireId: string; axis: 'x' | 'y'; startOffset: number } | null,
    dragStartWorld: { x: 0, y: 0 },
    dragStartScreen: { x: 0, y: 0 },
    dragInitialPositions: new Map<string, { x: number; y: number }>(),
    marqueeRect: null as { x: number; y: number; w: number; h: number } | null,
    activePressId: null as string | null,
    activeGamepadId: null as string | null,
    activeKeypadId: null as string | null,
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
      targetName: t(initialLang, 'status.probeIdle'),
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

    editStack: [] as SubcircuitEditFrame[],
    storageRecoveryNotice: initialStorageNotice as string | null,
    pendingUnsavedConfirm: null as PendingUnsavedConfirm | null,
    pendingActionAfterConfirm: null as (() => void) | null,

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

  const listeners = new Set<() => void>();
  let snapshotCache: StudioUIState | null = null;

  function tr(key: Parameters<typeof t>[1], vars?: Record<string, string | number>): string {
    return t(state.language, key, vars);
  }

  function msg(esText: string, enText: string): string {
    return state.language === 'en' ? enText : esText;
  }

  function buildSnapshot(): StudioUIState {
    const auto = historyMgr.getAutosaveInfo();
    const chal = challengesMgr.getSnapshot();
    const learn = learnMgr.getSnapshot();
    const hasGroupInSelection = [...state.selectedIds].some(
      id => state.components.find(c => c.id === id)?.groupId
    );
    const activeProj = projectMgr.getActiveProjectMeta();
    const unsavedProj = Boolean(
      activeProj &&
        projectMgr.hasUnsavedChanges({
          components: state.components,
          wires: state.wires,
          customICs: state.customICs
        })
    );
    const topEdit = state.editStack[state.editStack.length - 1];

    return {
      language: state.language,
      workerActive: state.workerActive,
      theme: state.theme,
      presetId: state.presetId,
      simRunning: state.simRunning,
      globalClockHz: state.globalClockHz,
      clockMultiplier: state.clockMultiplier,
      wireStyle: state.wireStyle,
      wireVisibility: state.wireVisibility,
      probeMode: state.probeMode,
      soundEnabled: soundFX.enabled,
      touchTool: state.touchTool,
      isTouchViewport: isCoarsePointer(),
      isCompactViewport: isNowCompact(),
      isWiringPending: state.mode === 'WIRING' && state.wireLocked && Boolean(state.wiringFrom),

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

      projects: projectMgr.listProjects(),
      activeProjectId: activeProj ? activeProj.id : null,
      activeProjectName: activeProj ? activeProj.name : '',
      hasUnsavedProjectChanges: unsavedProj,
      storageRecoveryNotice: state.storageRecoveryNotice,
      editingIC: topEdit
        ? { icId: topEdit.icId, name: topEdit.icName, depth: state.editStack.length }
        : null,
      pendingUnsavedConfirm: state.pendingUnsavedConfirm,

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
      isNowCompact() &&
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

  function showToast(textMsg: string, type: 'info' | 'warn' = 'info'): void {
    const id = genId('toast');
    state.toasts = [...state.toasts.slice(-2), { id, msg: textMsg, type }];
    notify();
    setTimeout(() => {
      state.toasts = state.toasts.filter(x => x.id !== id);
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
      showToast(
        ok ? okMsg : msg('No se pudo copiar automáticamente', 'Could not copy to clipboard automatically'),
        ok ? 'info' : 'warn'
      );
    }
  }

  const RS = {
    dirty: true,
    until: 0,
    miniAt: 0,
    left: 0,
    top: 0,
    w: 0,
    h: 0,
    aw: 0,
    ah: 0,
    lastMiniSig: '',
    ro: null as ResizeObserver | boolean | null,
    aro: null as ResizeObserver | boolean | null
  };
  function syncCanvasBounds(): void {
    const rect = canvasWrap.getBoundingClientRect();
    const cw = Math.round(rect.width || canvasWrap.clientWidth);
    const ch = Math.round(rect.height || canvasWrap.clientHeight);
    RS.left = rect.left;
    RS.top = rect.top;
    if (cw > 0 && ch > 0 && (cw !== RS.w || ch !== RS.h)) {
      RS.w = cw;
      RS.h = ch;
    }
    const awrap = analyzerCanvas.parentElement;
    if (awrap) {
      const arect = awrap.getBoundingClientRect();
      const aw = Math.round(arect.width || awrap.clientWidth);
      const ah = Math.round(arect.height || awrap.clientHeight);
      if (aw > 0 && ah > 0) {
        RS.aw = aw;
        RS.ah = ah;
      }
    }
  }
  function getWrapDims(): { left: number; top: number; width: number; height: number } {
    if (RS.w <= 0 || RS.h <= 0) syncCanvasBounds();
    return {
      left: RS.left,
      top: RS.top,
      width: RS.w || 800,
      height: RS.h || 600
    };
  }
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

  // Web Worker simulation bridge
  const simBridge = new SimulationBridge({
    onAudio: triggers => {
      for (const trEvt of triggers) {
        if (trEvt.kind === 'BUZZER') soundFX.playBuzzer(trEvt.hz);
        else soundFX.playBuzzer(trEvt.hz, trEvt.wave);
      }
    },
    onStatusChange: active => {
      state.workerActive = active;
      if (active) syncWorker();
      notify();
    }
  });

  function syncWorker(): void {
    simBridge.syncGraph(state.components, state.wires, state.customICs, state.globalClockHz);
  }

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
      state.customICs = mergeCustomICs(state.customICs, clean.customICs);
      if (state.memCompId && !state.components.some(c => c.id === state.memCompId)) {
        state.memCompId = null;
        if (state.activeModal === 'mem-modal') state.activeModal = null;
      }
      state.selectedIds.clear();
      state.selectedWireId = null;
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      syncWorker();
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
      state.editStack = [];
      state.components = built.components;
      state.wires = built.wires;
      state.analyzerSamples = [];
      state.selectedIds.clear();
      state.selectedWireId = null;
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      historyMgr.saveSnapshot();
      syncWorker();
      centerAndFitView();
      refreshConflicts();
      state.activeModal = null;
      soundFX.playPop(780);
      showToast(msg(`Plantilla cargada: Lección ${lessonNum}`, `Starter loaded: Lesson ${lessonNum}`));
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
      const wrap = getWrapDims();
      return {
        x: (wrap.width / 2 - state.view.x) / state.view.zoom,
        y: (wrap.height / 2 - state.view.y) / state.view.zoom
      };
    },
    evaluateAndSave: () => {
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      historyMgr.saveSnapshot();
      syncWorker();
      refreshConflicts();
      markDirty(250);
    },
    onCelebrate: () => {
      soundFX.playPop(988);
      const wrap = getWrapDims();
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

  function guardUnsavedSwitch(actionFn: () => void): void {
    const activeProj = projectMgr.getActiveProjectMeta();
    if (
      activeProj &&
      state.editStack.length === 0 &&
      projectMgr.hasUnsavedChanges({
        components: state.components,
        wires: state.wires,
        customICs: state.customICs
      })
    ) {
      state.pendingUnsavedConfirm = { projectName: activeProj.name };
      state.pendingActionAfterConfirm = actionFn;
      state.activeModal = 'confirm-unsaved-modal';
      notify();
      return;
    }
    actionFn();
  }

  function savePrefs(): void {
    try {
      SETTINGS.defaultWireStyle = state.wireStyle;
      SETTINGS.wireVisibility = state.wireVisibility;
      SETTINGS.clockMultiplier = state.clockMultiplier;
      localStorage.setItem(LANG_KEY, state.language);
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
          libHidden: state.libHidden,
          language: state.language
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
    state.recentTypes = [type, ...state.recentTypes.filter(x => x !== type)].slice(0, 6);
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
        targetName: tr('status.probeIdle'),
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
        targetName: pw > 1 ? `Bus ${pw}b` : `${msg('Cable', 'Wire')} #${targetWire.id.slice(-3)}`,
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

  // Canvas commands context
  const cmdCtx: CanvasCommandContext = {
    getComponents: () => state.components,
    setComponents: c => {
      state.components = c;
    },
    getWires: () => state.wires,
    setWires: w => {
      state.wires = w;
    },
    getCustomICs: () => state.customICs,
    getSelectedIds: () => state.selectedIds,
    setSelectedIds: s => {
      state.selectedIds = s;
    },
    getSelectedWireId: () => state.selectedWireId,
    setSelectedWireId: id => {
      state.selectedWireId = id;
    },
    noSpawnAnim: () => isEcoMode() || SETTINGS.reduceAnimations || prefersReducedMotion,
    onCircuitMutated: opts => {
      if (opts?.evaluate) {
        evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
        refreshConflicts();
      }
      if (opts?.saveHistory) historyMgr.saveSnapshot();
      syncWorker();
      markDirty(opts?.dirtyMs ?? 250);
      notify();
    },
    onVisualChangeOnly: opts => {
      if (opts?.saveHistory) historyMgr.saveSnapshot();
      syncWorker();
      markDirty(opts?.dirtyMs ?? 250);
      notify();
    },
    playClick: high => soundFX.playClick(high),
    playPop: f => soundFX.playPop(f),
    spawnSparks,
    showToast
  };

  // Circuit manipulation operations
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
      noAnim: restOpts.noAnim ?? (isEcoMode() || SETTINGS.reduceAnimations || prefersReducedMotion)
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
    syncWorker();
    markDirty(300);
    notify();
  }

  function addComponentFromLibrary(type: string, icDefId?: string): void {
    const wrap = getWrapDims();
    const cw = screenToWorld(wrap.width / 2 + (Math.random() - 0.5) * 40, wrap.height / 2 + (Math.random() - 0.5) * 40);
    addComponentToCanvas(type, cw.x, cw.y, { icDefId: icDefId || null, highlight: true });
    if (isNowCompact() && !state.libHidden) {
      state.libHidden = true;
      notify();
    }
  }

  const deleteSelection = () => deleteSelectionCmd(cmdCtx);

  function duplicateSelection(): void {
    if (state.selectedIds.size === 0) return;
    const comps = state.components.filter(c => state.selectedIds.has(c.id));
    spawnClonesCmd(cmdCtx, comps, state.wires, 24);
  }

  function groupSelection(customName?: string): void {
    groupSelectionCmd(cmdCtx, customName, {
      modulePrefix: msg('Módulo', 'Module'),
      needTwo: msg('Selecciona 2 o más componentes para agruparlos', 'Select 2 or more components to group them'),
      created: (name, count) =>
        msg(`Grupo "${name}" creado (${count} elementos)`, `Group "${name}" created (${count} items)`)
    });
  }

  function ungroupSelection(): void {
    ungroupSelectionCmd(cmdCtx, {
      noneInGroup: msg('Los elementos seleccionados no pertenecen a ningún grupo', 'Selected items do not belong to any group'),
      removed: count => msg(`Desagrupados ${count} componente(s)`, `Ungrouped ${count} component(s)`)
    });
  }

  function copySelection(cut = false): void {
    if (state.selectedIds.size === 0) return;
    const comps = state.components.filter(c => state.selectedIds.has(c.id));
    const wires = state.wires.filter(w => state.selectedIds.has(w.fromCompId) && state.selectedIds.has(w.toCompId));
    state.clipboard = deserializeCircuitData(serializeCircuitData({ comps, wires }, false));
    state.pasteOffsetCount = 0;
    showToast(cut ? msg('Cortado', 'Cut') : msg(`Copiado (${comps.length})`, `Copied (${comps.length})`));
    if (cut) deleteSelection();
  }

  function pasteClipboard(): void {
    if (!state.clipboard || !state.clipboard.comps.length) {
      showToast(msg('Portapapeles vacío', 'Clipboard is empty'), 'warn');
      return;
    }
    state.pasteOffsetCount++;
    spawnClonesCmd(cmdCtx, state.clipboard.comps, state.clipboard.wires, 24 * state.pasteOffsetCount);
  }

  const rotateSelection = (dir = 1) => rotateSelectionCmd(cmdCtx, dir);
  const flipSelection = () => flipSelectionCmd(cmdCtx);
  const alignSelection = (mode: string) =>
    alignSelectionCmd(
      cmdCtx,
      mode,
      msg('Distribuir necesita 3 o más componentes', 'Distribute requires 3 or more components')
    );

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
    state.nudgeTimer = setTimeout(() => {
      historyMgr.saveSnapshot();
      syncWorker();
    }, 350);
  }

  function centerAndFitView(): void {
    const wrap = getWrapDims();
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
    const wrap = getWrapDims();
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

    const wrap = getWrapDims();
    const targetZoom = Math.max(0.9, state.view.zoom);
    state.view.targetZoom = targetZoom;
    state.view.targetX = wrap.width / 2 - target.x * targetZoom;
    state.view.targetY = wrap.height / 2 - target.y * targetZoom;
    markDirty(450);
    showToast(
      msg(
        `Centrado en conflicto (${idx + 1}/${state.conflicts.length}): ${target.label}`,
        `Focused conflict (${idx + 1}/${state.conflicts.length}): ${target.label}`
      ),
      'warn'
    );
    notify();
  }

  const disconnectPinWires = (compId: string, pinId: string) =>
    disconnectPinWiresCmd(cmdCtx, compId, pinId, msg('Pin desconectado', 'Pin disconnected'));

  const cleanOrphanWires = () =>
    cleanOrphanWiresCmd(cmdCtx, {
      removed: n => msg(`Limpiados ${n} cable(s) huérfano(s)`, `Removed ${n} orphan wire(s)`),
      none: msg('No hay cables huérfanos o rotos', 'No orphan or broken wires found')
    });

  const convertWireToTunnel = (wireId: string) =>
    convertWireToTunnelCmd(cmdCtx, wireId, tag =>
      msg(`Cable convertido en túnel inalámbrico "${tag}"`, `Converted wire to wireless tunnel "${tag}"`)
    );

  const convertLongWiresToTunnels = (minDist = 380, onlySelection = false) =>
    convertLongWiresToTunnelsCmd(cmdCtx, minDist, onlySelection, {
      none: onlySelection
        ? msg('La selección no tiene cables para convertir', 'Selection has no wires to convert')
        : msg('No hay cables largos (>380px) para convertir', 'No long wires (>380px) to convert'),
      converted: n => msg(`${n} cable(s) convertidos en túneles inalámbricos`, `${n} wire(s) converted to wireless tunnels`)
    });

  function autoTidy(): void {
    const comps = state.components.filter(c => c.type !== 'LABEL');
    if (!comps.length) {
      showToast(msg('No hay nada que ordenar', 'Nothing to arrange'), 'warn');
      return;
    }
    lsLayout(comps, state.wires, 0, 0);
    historyMgr.saveSnapshot();
    syncWorker();
    centerAndFitView();
    soundFX.playPop(700);
    showToast(msg('Circuito ordenado automáticamente', 'Circuit auto-arranged'));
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
    if (state.activeModal === 'confirm-unsaved-modal') {
      state.pendingUnsavedConfirm = null;
      state.pendingActionAfterConfirm = null;
    }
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
      const activeProj = projectMgr.getActiveProjectMeta();
      const payload = exportLsProData({
        author: 'Alejandro Arbós Gómez',
        projectName: activeProj?.name,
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
      showToast(msg(`Proyecto guardado (${finalName})`, `Project saved (${finalName})`));
    } else if (kind === 'png') {
      const a = document.createElement('a');
      a.href = mainCanvas.toDataURL('image/png');
      a.download = finalName;
      a.click();
      showToast(msg(`Captura PNG exportada (${finalName})`, `PNG snapshot exported (${finalName})`));
    } else {
      const res = exportCircuitToLogisimCirc(state.components, state.wires, 'main');
      const blob = new Blob([res.xml], { type: 'application/xml;charset=utf-8' });
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = finalName;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(msg(`Archivo .circ descargado (${finalName})`, `Logisim .circ downloaded (${finalName})`));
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

  function loadPresetCircuitInternal(key: string): void {
    state.editStack = [];
    state.presetId = key;
    const built = buildPresetCircuit(key);
    state.components = built.components;
    state.wires = built.wires;
    state.analyzerSamples = [];
    state.selectedIds.clear();
    state.selectedWireId = null;

    if (built.recommendedMultiplier) {
      state.clockMultiplier = built.recommendedMultiplier;
      simBridge.stepSync(state.components, state.wires, state.customICs, {
        dt: 0.016,
        globalClockHz: state.globalClockHz,
        clockMultiplier: 3000,
        turboMaxCycles: 4100,
        eco: false
      });
    } else if (state.clockMultiplier >= 1000) {
      state.clockMultiplier = 1;
    }

    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    historyMgr.saveSnapshot(true);
    syncWorker();
    centerAndFitView();
    markDirty(400);
    notify();
  }

  function loadPresetCircuit(key: string): void {
    guardUnsavedSwitch(() => {
      projectMgr.clearActiveProjectBinding();
      loadPresetCircuitInternal(key);
    });
  }

  function loadJsonFile(file: File): void {
    guardUnsavedSwitch(() => {
      const reader = new FileReader();
      reader.onload = ev => {
        try {
          const text = String(ev.target?.result || '');
          const parsed = parseCircuitImport(text);
          const clean = sanitizeCircuitGraph(parsed);
          if (parsed.components.length > 0 && clean.components.length === 0) {
            throw new Error('Circuito inválido o componentes desconocidos');
          }
          state.editStack = [];
          projectMgr.clearActiveProjectBinding();
          state.components = clean.components;
          state.wires = clean.wires;
          state.customICs = mergeCustomICs(state.customICs, clean.customICs);
          saveGlobalCustomICs(state.customICs);
          state.analyzerSamples = [];
          state.memCompId = null;
          if (state.activeModal === 'mem-modal') state.activeModal = null;
          state.selectedIds.clear();
          state.selectedWireId = null;
          evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
          refreshConflicts();
          historyMgr.saveSnapshot(true);
          syncWorker();
          centerAndFitView();
          showToast(
            parsed.format === 'lspro'
              ? msg(`Proyecto .lspro (v${parsed.version}) cargado`, `.lspro project (v${parsed.version}) loaded`)
              : msg('Circuito JSON cargado', 'JSON circuit loaded')
          );
          notify();
        } catch {
          showToast(
            msg('No se pudo leer el archivo (.lspro / .json)', 'Could not parse circuit file (.lspro / .json)'),
            'warn'
          );
        }
      };
      reader.onerror = () => showToast(msg('Error leyendo el archivo', 'Error reading file'), 'warn');
      reader.readAsText(file);
    });
  }

  // Custom IC Global + Internal Editor
  function enterCustomICEditor(targetId: string, isIcDefId = false): void {
    commitInlineEditor(true);
    let icDef: CustomICDef | undefined;
    let originCompId: string | undefined;

    if (isIcDefId) {
      icDef = state.customICs.find(d => d.id === targetId);
    } else {
      const comp = state.components.find(c => c.id === targetId && c.type === 'CUSTOM_IC');
      if (!comp) return;
      originCompId = comp.id;
      icDef = state.customICs.find(d => d.id === comp.icDefId) || comp.icSnapshot || undefined;
      if (icDef && !state.customICs.some(d => d.id === icDef!.id)) {
        state.customICs = [...state.customICs, icDef];
        saveGlobalCustomICs(state.customICs);
      }
    }

    if (!icDef) {
      showToast(msg('No se encontró la definición interna del IC', 'Could not find Custom IC netlist definition'), 'warn');
      return;
    }

    const entered = enterIcEditSession(state.editStack, icDef, {
      components: state.components,
      wires: state.wires,
      presetId: state.presetId,
      selectedIds: [...state.selectedIds],
      selectedWireId: state.selectedWireId,
      view: { x: state.view.x, y: state.view.y, zoom: state.view.zoom },
      originCompId
    });

    state.editStack = entered.nextStack;
    state.components = entered.childComponents;
    state.wires = entered.childWires;
    state.selectedIds.clear();
    state.selectedWireId = null;
    state.activeModal = null;
    state.contextMenu = { open: false, x: 0, y: 0, items: [] };
    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    historyMgr.saveSnapshot();
    syncWorker();
    centerAndFitView();
    soundFX.playPop(840);
    showToast(msg(`Editando IC interno: ${icDef.name}`, `Editing internal IC: ${icDef.name}`));
    notify();
  }

  function saveAndExitCustomICEditor(): void {
    commitInlineEditor(true);
    const res = commitIcEditSession(state.editStack, state.components, state.wires, state.customICs);
    if (!res.ok) {
      if (res.reason === 'missing_io') {
        showToast(
          msg(
            'El IC necesita al menos 1 entrada y 1 salida (LED / Sonda / Hex)',
            'Custom IC requires at least 1 input and 1 output (LED / Probe / Hex)'
          ),
          'warn'
        );
      }
      return;
    }

    state.editStack = res.nextStack;
    state.customICs = res.customICs;
    saveGlobalCustomICs(state.customICs);
    state.components = res.restoredComponents;
    state.wires = res.restoredWires;
    state.presetId = res.restoredFrame.parentPresetId;
    state.selectedIds = new Set(
      res.restoredFrame.originCompId ? [res.restoredFrame.originCompId] : res.restoredFrame.parentSelectedIds
    );
    state.selectedWireId = res.restoredFrame.parentSelectedWireId;
    state.view.x = res.restoredFrame.parentView.x;
    state.view.y = res.restoredFrame.parentView.y;
    state.view.zoom = res.restoredFrame.parentView.zoom;
    state.view.targetX = null;

    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    historyMgr.saveSnapshot();
    syncWorker();
    soundFX.playPop(920);
    showToast(
      msg(
        `IC "${res.updatedDef.name}" guardado (${res.updatedCount} instancia(s) actualizadas)`,
        `IC "${res.updatedDef.name}" saved (${res.updatedCount} instance(s) synced)`
      )
    );
    markDirty(300);
    notify();
  }

  function discardAndExitCustomICEditor(): void {
    if (state.editStack.length === 0) return;
    commitInlineEditor(false);
    const top = state.editStack[state.editStack.length - 1];
    state.editStack = state.editStack.slice(0, -1);
    state.components = top.parentComponents;
    state.wires = top.parentWires;
    state.presetId = top.parentPresetId;
    state.selectedIds = new Set(top.parentSelectedIds);
    state.selectedWireId = top.parentSelectedWireId;
    state.view.x = top.parentView.x;
    state.view.y = top.parentView.y;
    state.view.zoom = top.parentView.zoom;
    state.view.targetX = null;
    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    syncWorker();
    soundFX.playClick(false);
    showToast(msg(`Edición de "${top.icName}" descartada`, `Discarded changes to "${top.icName}"`));
    markDirty(300);
    notify();
  }

  // Inline editor & context menu
  function openInlineEditor(comp: LogicComponent): void {
    const input = (refs.inlineInput || document.getElementById('inline-edit-input')) as HTMLInputElement | null;
    if (!input) return;
    const rect = getWrapDims();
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
        if (comp.type === 'LABEL') comp.noteText = input.value.trim() || msg('Nota', 'Note');
        else comp.label = input.value.trim();
        historyMgr.saveSnapshot();
        syncWorker();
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

  function swapComponentType(compId: string, newType: string): void {
    const idx = state.components.findIndex(c => c.id === compId);
    if (idx < 0) return;
    const old = state.components[idx];
    if (old.type === 'LABEL' || old.type === 'CUSTOM_IC' || newType === 'CUSTOM_IC') return;
    const meta = COMPONENT_CATALOG.find(m => m.type === newType);
    if (!meta) return;

    const swapped = createComponent(newType, old.x, old.y, {
      bits: meta.scalableBits ? old.bits || meta.defaultBits || 8 : undefined,
      label: old.label,
      color: old.color,
      noAnim: true,
      customICs: state.customICs
    });
    swapped.id = old.id;
    swapped.rot = old.rot;
    swapped.flip = old.flip;
    swapped.probe = old.probe;
    swapped.groupId = old.groupId;
    swapped.groupName = old.groupName;
    syncComponentPins(swapped, state.customICs);
    state.components[idx] = swapped;

    const validPinIds = new Set(swapped.pins.map(p => p.id));
    state.wires = state.wires.filter(
      w =>
        !((w.toCompId === swapped.id && !validPinIds.has(w.toPinId)) ||
          (w.fromCompId === swapped.id && !validPinIds.has(w.fromPinId)))
    );

    evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
    refreshConflicts();
    historyMgr.saveSnapshot();
    syncWorker();
    markDirty(300);
    highlightNewlyAdded(swapped.id);
    soundFX.playPop(820);
    showToast(msg(`Cambiado a ${meta.name}`, `Swapped to ${meta.name}`));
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
      if (compHit.type !== 'LABEL' && compHit.type !== 'CUSTOM_IC') {
        const doc = getComponentDoc(compHit.type, state.language);
        doc.companions.slice(0, 2).forEach(compType => {
          const cm = COMPONENT_CATALOG.find(m => m.type === compType);
          if (cm) {
            items.push({
              label: msg(`⇄ Cambiar a ${cm.name}`, `⇄ Swap to ${cm.name}`),
              action: () => swapComponentType(compHit.id, compType)
            });
          }
        });
      }
      if (compHit.type === 'CUSTOM_IC') {
        items.push({
          label: msg('✎ Editar circuito interno del IC', '✎ Edit IC internal circuit'),
          action: () => enterCustomICEditor(compHit.id, false)
        });
      }
      items.push({
        label: msg('Editar etiqueta / texto (F2)', 'Edit label / text (F2)'),
        action: () => openInlineEditor(compHit)
      });
      if (compHit.type === 'RAM_N' || compHit.type === 'ROM_N' || compHit.type === 'DUAL_RAM_N') {
        items.push({
          label: msg('Abrir Editor Hexadecimal', 'Open Hex Memory Editor'),
          action: () => {
            state.memCompId = compHit.id;
            openModal('mem-modal');
          }
        });
      }
      items.push({ label: msg('Duplicar selección (Ctrl+D)', 'Duplicate selection (Ctrl+D)'), action: duplicateSelection });
      if (state.selectedIds.size >= 2) {
        items.push({ label: msg('⊞ Agrupar selección (Ctrl+G)', '⊞ Group selection (Ctrl+G)'), action: () => groupSelection() });
      }
      if (compHit.groupId) {
        items.push({
          label: msg('Seleccionar grupo entero', 'Select entire group'),
          action: () => {
            state.selectedIds = new Set(state.components.filter(x => x.groupId === compHit.groupId).map(x => x.id));
            markDirty(200);
            notify();
          }
        });
        items.push({ label: msg('⊟ Sacar del grupo (Ctrl+Shift+G)', '⊟ Ungroup (Ctrl+Shift+G)'), action: ungroupSelection });
      }
      if (compHit.type !== 'LABEL') {
        items.push({ label: msg('Rotar 90° (R)', 'Rotate 90° (R)'), action: () => rotateSelection(1) });
        items.push({ label: msg('Voltear (H)', 'Flip (H)'), action: flipSelection });
        items.push({
          label: compHit.probe
            ? msg('Quitar del Osciloscopio', 'Remove from Oscilloscope')
            : msg('Enviar al Osciloscopio', 'Send to Oscilloscope'),
          action: () => {
            compHit.probe = !compHit.probe;
            historyMgr.saveSnapshot();
            syncWorker();
            markDirty(200);
            notify();
          }
        });
      }
      items.push({ label: msg('Eliminar (Supr)', 'Delete (Del)'), danger: true, action: deleteSelection });
    } else if (wireHit) {
      state.selectedIds.clear();
      state.selectedWireId = wireHit.id;
      items.push({
        label: msg('↺ Resetear curvatura del cable', '↺ Reset wire curve'),
        action: () => {
          wireHit.curveOffset = 0;
          wireHit.waypoints = undefined;
          historyMgr.saveSnapshot();
          markDirty(200);
          showToast(msg('Trazado del cable reiniciado', 'Wire routing reset'));
          notify();
        }
      });
      items.push({
        label: msg('Convertir cable en Túnel inalámbrico', 'Convert wire to wireless tunnel'),
        action: () => convertWireToTunnel(wireHit.id)
      });
      items.push({
        label: msg('Cambiar estilo Bézier / Ortogonal', 'Toggle Bezier / Orthogonal style'),
        action: actions.toggleWireStyle
      });
      items.push({ label: msg('Eliminar conductor (Supr)', 'Delete wire (Del)'), danger: true, action: deleteSelection });
    } else {
      items.push({ label: msg('Centrar y ajustar vista (F)', 'Center and fit view (F)'), action: centerAndFitView });
      items.push({ label: msg('Ordenar circuito automáticamente (O)', 'Auto-arrange circuit (O)'), action: autoTidy });
      items.push({
        label: msg('Despejar cables largos → Túneles', 'Convert long wires → Tunnels'),
        action: () => convertLongWiresToTunnels(380)
      });
      items.push({ label: msg('Limpiar cables huérfanos', 'Clean orphan wires'), action: cleanOrphanWires });
      items.push({
        label: msg('Sintetizador Booleano ƒ(x)', 'Boolean Synthesizer ƒ(x)'),
        action: () => openModal('bool-synth-modal')
      });
      items.push({ label: msg('Generar Tabla de Verdad', 'Generate Truth Table'), action: openTruthTable });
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
    setLanguage: lang => {
      state.language = lang === 'en' ? 'en' : 'es';
      if (typeof document !== 'undefined') document.documentElement.lang = state.language;
      if (!state.probeHud.active || (!state.hoveredWire && !state.hoveredPin)) {
        state.probeHud = { ...state.probeHud, targetName: tr('status.probeIdle') };
      }
      savePrefs();
      markDirty(200);
      showToast(state.language === 'en' ? 'Language switched to English' : 'Idioma cambiado a Español');
      notify();
    },
    toggleLanguage: () => {
      actions.setLanguage(state.language === 'es' ? 'en' : 'es');
    },

    loadPreset: key => loadPresetCircuit(key),
    toggleSim: () => {
      state.simRunning = !state.simRunning;
      markDirty(200);
      notify();
    },
    stepSim: () => {
      state.simRunning = false;
      for (const c of state.components) {
        if (c.type === 'CLOCK') {
          c.internalState.clockOut = c.internalState.clockOut === 1 ? 0 : 1;
        }
      }
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      recordAnalyzerSample();
      syncWorker();
      markDirty(250);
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
      showToast(`${msg('Tema', 'Theme')}: ${nxt === 'cyber' ? 'Cyber Dark' : nxt === 'blueprint' ? 'Blueprint' : 'Clean Lab'}`);
    },
    toggleSound: () => {
      soundFX.enabled = !soundFX.enabled;
      showToast(
        soundFX.enabled
          ? msg('Sonido WebAudio activado', 'WebAudio sound enabled')
          : msg('Sonido silenciado', 'Sound muted')
      );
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
      a.download = 'truth_table_logicstudio.csv';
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
      syncWorker();
      soundFX.playClick(true);
      showToast(msg('Combinación inyectada en el circuito', 'Input combination injected into circuit'));
      markDirty(200);
      notify();
    },

    // Projects Manager actions
    saveActiveProject: customName => {
      const res = projectMgr.saveProject(
        projectMgr.getActiveProjectId(),
        {
          components: state.components,
          wires: state.wires,
          customICs: state.customICs
        },
        customName || msg('Proyecto Principal', 'Main Project')
      );
      if (!res.ok) {
        showToast(
          res.error === 'quota'
            ? msg('Espacio local lleno: exporta tu circuito a .lspro', 'Local storage full: export your circuit to .lspro')
            : msg('No se pudo guardar el proyecto', 'Failed to save project'),
          'warn'
        );
        return;
      }
      historyMgr.flushNow();
      soundFX.playPop(820);
      showToast(msg(`Proyecto "${res.project?.name}" guardado`, `Project "${res.project?.name}" saved`));
      notify();
    },
    createProjectFromCurrent: name => {
      const res = projectMgr.createProject(name || msg('Nuevo Proyecto', 'New Project'), {
        components: state.components,
        wires: state.wires,
        customICs: state.customICs
      });
      if (!res.ok) {
        showToast(
          msg('No se pudo crear el proyecto (límite de almacenamiento)', 'Could not create project (storage limit)'),
          'warn'
        );
        return;
      }
      soundFX.playPop(860);
      showToast(msg(`Proyecto "${res.project?.name}" creado`, `Project "${res.project?.name}" created`));
      notify();
    },
    createBlankProject: name => {
      guardUnsavedSwitch(() => {
        const cleanName = (name || '').trim() || msg('Nuevo Circuito', 'New Circuit');
        state.editStack = [];
        state.components = [];
        state.wires = [];
        state.analyzerSamples = [];
        state.selectedIds.clear();
        state.selectedWireId = null;
        const res = projectMgr.createProject(cleanName, {
          components: [],
          wires: [],
          customICs: state.customICs
        });
        if (!res.ok) {
          showToast(msg('No se pudo crear el proyecto', 'Could not create project'), 'warn');
          return;
        }
        historyMgr.reset(serializeCircuitData({ components: [], wires: [], customICs: state.customICs }));
        syncWorker();
        centerAndFitView();
        refreshConflicts();
        state.activeModal = null;
        soundFX.playPop(860);
        showToast(msg(`Proyecto en blanco "${res.project?.name}" abierto`, `Blank project "${res.project?.name}" created`));
        notify();
      });
    },
    openProject: id => {
      guardUnsavedSwitch(() => {
        const loaded = projectMgr.loadProject(id);
        if (!loaded.ok || !loaded.circuit) {
          showToast(
            msg('El proyecto no pudo cargarse o está corrupto', 'Project could not be loaded or is corrupted'),
            'warn'
          );
          return;
        }
        state.editStack = [];
        state.components = loaded.circuit.components;
        state.wires = loaded.circuit.wires;
        state.customICs = mergeCustomICs(state.customICs, loaded.circuit.customICs);
        saveGlobalCustomICs(state.customICs);
        state.analyzerSamples = [];
        state.memCompId = null;
        state.selectedIds.clear();
        state.selectedWireId = null;
        evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
        projectMgr.setSavedBaseline({
          components: state.components,
          wires: state.wires,
          customICs: state.customICs
        });
        refreshConflicts();
        historyMgr.saveSnapshot(true);
        syncWorker();
        centerAndFitView();
        state.activeModal = null;
        soundFX.playPop(780);
        showToast(msg(`Proyecto "${loaded.meta?.name}" cargado`, `Project "${loaded.meta?.name}" loaded`));
        notify();
      });
    },
    renameProject: (id, newName) => {
      const updated = projectMgr.renameProject(id, newName);
      if (updated) {
        showToast(msg(`Renombrado a "${updated.name}"`, `Renamed to "${updated.name}"`));
        notify();
      }
    },
    duplicateProject: id => {
      const res = projectMgr.duplicateProject(id, msg(' (Copia)', ' (Copy)'));
      if (res.ok) {
        showToast(msg(`Duplicado como "${res.project?.name}"`, `Duplicated as "${res.project?.name}"`));
        notify();
      }
    },
    deleteProject: id => {
      if (projectMgr.deleteProject(id)) {
        showToast(msg('Proyecto eliminado', 'Project deleted'));
        notify();
      }
    },
    exportProjectLsPro: id => {
      const exp = projectMgr.exportProjectLsPro(id);
      if (!exp) {
        showToast(msg('No se pudo exportar el proyecto', 'Failed to export project'), 'warn');
        return;
      }
      const blob = new Blob([exp.payload], { type: 'application/json' });
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = exp.filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast(msg(`Exportado ${exp.filename}`, `Exported ${exp.filename}`));
    },
    dismissRecoveryNotice: () => {
      state.storageRecoveryNotice = null;
      notify();
    },
    resolveUnsavedConfirm: choice => {
      const pendingFn = state.pendingActionAfterConfirm;
      state.pendingUnsavedConfirm = null;
      state.pendingActionAfterConfirm = null;
      state.activeModal = null;
      if (choice === 'save' && pendingFn) {
        actions.saveActiveProject();
        pendingFn();
      } else if (choice === 'discard' && pendingFn) {
        projectMgr.setSavedBaseline({
          components: state.components,
          wires: state.wires,
          customICs: state.customICs
        });
        pendingFn();
      }
      notify();
    },

    // Custom IC Global + Editor actions
    createCustomIC: rawName => {
      const built = buildCustomICDefinition(rawName, state.components, state.wires);
      if (!built.ok) {
        showToast(
          msg(
            'El IC necesita al menos 1 entrada y 1 salida LED/Sonda/Display',
            'Custom IC needs at least 1 input and 1 LED/Probe/Display output'
          ),
          'warn'
        );
        return;
      }
      state.customICs = [...state.customICs, built.def];
      saveGlobalCustomICs(state.customICs);
      historyMgr.saveSnapshot();
      syncWorker();
      state.activeModal = null;
      soundFX.playPop(880);
      showToast(
        msg(
          `Chip "${built.def.name}" guardado en Mis Chips (IC)`,
          `Chip "${built.def.name}" saved to My Chips (IC)`
        )
      );
      notify();
    },
    enterCustomICEditor,
    saveAndExitCustomICEditor,
    discardAndExitCustomICEditor,
    deleteCustomIC: icDefId => {
      const target = state.customICs.find(d => d.id === icDefId);
      state.customICs = state.customICs.filter(d => d.id !== icDefId);
      saveGlobalCustomICs(state.customICs);
      syncWorker();
      showToast(
        msg(
          `Chip "${target?.name || 'IC'}" eliminado de Mis Chips`,
          `Chip "${target?.name || 'IC'}" removed from My Chips`
        )
      );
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
      if (historyMgr.undo()) showToast(msg('Deshecho', 'Undone'));
    },
    redo: () => {
      if (historyMgr.redo()) showToast(msg('Rehecho', 'Redone'));
    },
    toggleGroupFromTopbar: () => {
      if (state.selectedIds.size >= 2) {
        groupSelection();
      } else if ([...state.selectedIds].some(id => state.components.find(c => c.id === id)?.groupId)) {
        ungroupSelection();
      } else {
        showToast(
          msg('Selecciona 2 o más componentes para agruparlos (Ctrl+G)', 'Select 2+ components to group (Ctrl+G)'),
          'warn'
        );
      }
    },
    openFileImport: loadJsonFile,
    requestClearCanvas: () => {
      if (state.components.length === 0 && state.wires.length === 0) {
        showToast(msg('El lienzo ya está vacío', 'Canvas is already empty'), 'warn');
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
      syncWorker();
      state.activeModal = null;
      markDirty(250);
      showToast(msg('Lienzo limpiado', 'Canvas cleared'));
      notify();
    },

    setLibraryHidden: hidden => {
      state.libHidden = hidden;
      if (!hidden && isNowCompact()) {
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
      showToast(msg(`Ancho predeterminado: ${bits} bits`, `Default width: ${bits} bits`));
      notify();
    },
    addComponentFromLibrary,

    zoomIn: () => {
      const wrap = getWrapDims();
      interaction.applyZoomAtScreen(wrap.width / 2, wrap.height / 2, 1.2);
    },
    zoomOut: () => {
      const wrap = getWrapDims();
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
      syncWorker();
      centerAndFitView();
      state.activeModal = null;
      markDirty(300);
      showToast(msg('Circuito sintetizado automáticamente', 'Circuit synthesized automatically'));
      notify();
    },
    getCommandPaletteEntries: (): CommandPaletteEntry[] => {
      const actTag = msg('ACCIÓN', 'ACTION');
      const canvasTag = msg('EN LIENZO', 'ON CANVAS');
      const compTag = msg('COMPONENTE', 'COMPONENT');
      return [
        { id: 'act-proj', tag: actTag, label: msg('Abrir Gestor de Proyectos locales', 'Open Local Project Manager'), run: () => openModal('projects-modal') },
        { id: 'act-learn', tag: actTag, label: msg('Abrir Modo Aprendizaje desde 0', 'Open Academy Mode from zero'), run: () => openModal('learn-modal') },
        { id: 'act-group', tag: actTag, label: msg('Agrupar componentes seleccionados (Ctrl+G)', 'Group selected components (Ctrl+G)'), run: () => groupSelection() },
        { id: 'act-ungroup', tag: actTag, label: msg('Desagrupar componentes seleccionados (Ctrl+Shift+G)', 'Ungroup selected components (Ctrl+Shift+G)'), run: ungroupSelection },
        { id: 'act-bool', tag: actTag, label: msg('Sintetizador Booleano ƒ(x)', 'Boolean Synthesizer ƒ(x)'), run: () => openModal('bool-synth-modal') },
        { id: 'act-tt', tag: actTag, label: msg('Generar Tabla de Verdad Automática', 'Generate Automatic Truth Table'), run: openTruthTable },
        { id: 'act-ic', tag: actTag, label: msg('Empaquetar Circuito como Chip IC', 'Package Circuit as Custom IC'), run: () => openModal('custom-ic-modal') },
        { id: 'act-fit', tag: actTag, label: msg('Centrar y Ajustar Vista (F)', 'Center & Fit View (F)'), run: centerAndFitView },
        { id: 'act-wirevis', tag: actTag, label: msg('Alternar Visibilidad de Cables (Todos / Activos / Foco)', 'Cycle Wire Visibility (All / Active / Focus)'), run: actions.cycleWireVisibility },
        { id: 'act-tunnels', tag: actTag, label: msg('Despejar cables largos → Túneles inalámbricos (>380px)', 'Convert long wires → Wireless Tunnels (>380px)'), run: () => convertLongWiresToTunnels(380) },
        { id: 'act-circ', tag: actTag, label: msg('Exportar circuito actual a Logisim-evolution (.circ)', 'Export circuit to Logisim-evolution (.circ)'), run: () => openModal('script-modal', 'circ') },
        { id: 'act-png', tag: actTag, label: msg('Exportar Captura PNG', 'Export PNG Snapshot'), run: () => openExportModal('png') },
        { id: 'act-script', tag: actTag, label: msg('Abrir editor LogicScript (circuito actual + Logisim)', 'Open LogicScript editor (circuit + Logisim)'), run: () => openModal('script-modal', 'ls') },
        { id: 'act-chal', tag: actTag, label: msg('Abrir Modo Ejercicios (Retos)', 'Open Challenges Mode'), run: () => openModal('challenges-modal') },
        { id: 'act-tidy', tag: actTag, label: msg('Ordenar circuito automáticamente (O)', 'Auto-arrange circuit (O)'), run: autoTidy },
        { id: 'act-lang', tag: actTag, label: msg('Cambiar idioma (Español / Inglés)', 'Switch Language (English / Spanish)'), run: actions.toggleLanguage },
        { id: 'act-settings', tag: actTag, label: msg('Ajustes (trackpad, doble clic, osciloscopio, cables…)', 'Settings (trackpad, double-click, oscilloscope, wires…)'), run: () => openModal('settings-modal') },
        { id: 'act-shortcuts', tag: actTag, label: msg('Atajos de teclado (?)', 'Keyboard shortcuts (?)'), run: () => openModal('shortcuts-modal') },
        ...state.components
          .filter(c => c.label)
          .map(c => ({
            id: `comp-${c.id}`,
            tag: canvasTag,
            label: `${msg('Ir a', 'Jump to')} "${c.label}" (${c.type})`,
            run: () => {
              const wrap = getWrapDims();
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
          tag: compTag,
          label: `${msg('Añadir', 'Add')} ${c.name} [${c.type}] (${c.badge})`,
          run: () => {
            const wrap = getWrapDims();
            const cw = screenToWorld(wrap.width / 2, wrap.height / 2);
            addComponentToCanvas(c.type, cw.x, cw.y, { highlight: true });
          }
        }))
      ];
    },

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
        syncWorker();
        centerAndFitView();
        soundFX.playPop(820);
        markDirty(350);
        showToast(msg(`Construido: ${res.comps} componentes`, `Built: ${res.comps} components`));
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

    applyPerfProfile: (prof: PerfProfile) => {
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
      showToast(`${msg('Perfil aplicado', 'Profile applied')}: ${translatePerfProfile(prof, state.language)}`);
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
      showToast(msg('Ajustes restablecidos', 'Settings reset to defaults'));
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
      if (opts?.evaluate || opts?.saveHistory || opts?.updatePinsForCompId) {
        syncWorker();
      }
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
      syncWorker();
      markDirty(250);
      showToast(msg('Estado interno reiniciado', 'Component state reset'));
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
      void copyText(snippet, msg('Snippet LogicScript del chip copiado', 'LogicScript chip snippet copied'));
    },
    showToast,

    setTouchTool: tool => {
      state.touchTool = tool;
      state.wiringFrom = null;
      state.wireLocked = false;
      if (state.mode === 'WIRING') state.mode = 'IDLE';
      mainCanvas.style.cursor = tool === 'pan' ? 'grab' : 'default';
      markDirty(150);
      notify();
    },
    cancelWiring: () => {
      state.mode = 'IDLE';
      state.wiringFrom = null;
      state.wireLocked = false;
      state.snapPin = null;
      markDirty(150);
      notify();
    },
    wireSwitchesToBusPacker: compId => {
      const comp = state.components.find(c => c.id === compId && c.type === 'BITS_TO_BUS');
      if (!comp) return;
      const n = Math.max(2, Math.min(64, comp.bits || 8));
      const baseX = comp.x - 160;
      for (let i = 0; i < n; i++) {
        const pinId = `in${i}`;
        const pin = comp.pins.find(p => p.id === pinId);
        if (!pin) continue;
        // Remove existing wire connected to this input pin before creating fresh switch wire
        state.wires = state.wires.filter(w => !(w.toCompId === comp.id && w.toPinId === pinId));
        const sw = createComponent('SWITCH', baseX, pinWY(comp, pin), {
          label: `B${i}`,
          noAnim: true,
          customICs: state.customICs
        });
        state.components.push(sw);
        state.wires.push({
          id: genId('w'),
          fromCompId: sw.id,
          fromPinId: 'out',
          toCompId: comp.id,
          toPinId: pinId,
          signal: 0,
          width: 1
        });
      }
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      refreshConflicts();
      historyMgr.saveSnapshot();
      syncWorker();
      soundFX.playPop(880);
      markDirty(350);
      showToast(
        msg(
          `${n} interruptores de 1b conectados a ${comp.label || 'BITS→BUS'}`,
          `${n} 1b switches wired to ${comp.label || 'BITS→BUS'}`
        )
      );
      notify();
    },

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
    swapComponentType,
    getLibThumb
  };

  // Simulation loop (delegates continuous/TURBO execution to Web Worker via SimulationBridge)
  function stepSimulation(dt: number): boolean {
    if (!state.simRunning) return false;
    state.simTime += dt;

    const simChanged = simBridge.tick(state.components, state.wires, state.customICs, {
      dt,
      globalClockHz: state.globalClockHz,
      clockMultiplier: state.clockMultiplier || 1,
      turboMaxCycles: SETTINGS.turboMaxCycles ?? 512,
      eco: isEcoMode()
    });

    if (simChanged && (state.clockMultiplier >= 10 || state.simRunning)) {
      markDirty(120);
    }

    updateProbeStats(dt);
    state.analyzerTimer += dt;
    const analyzerInterval = isEcoMode() ? 0.12 : 0.045;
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
    const sig = `${state.theme}|${state.components.length}|${state.selectedIds.size}|${Math.round(
      state.view.x
    )}|${Math.round(state.view.y)}|${Math.round(state.view.zoom * 100)}|${viewW}x${viewH}|${state.mode}`;
    if (sig === RS.lastMiniSig && state.mode === 'IDLE') return;
    RS.lastMiniSig = sig;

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

  function renderMainCanvas(): void {
    const dims = getWrapDims();
    const W = dims.width;
    const H = dims.height;
    if (W <= 0 || H <= 0) return;

    const now = performance.now();
    const eco = isEcoMode();
    const touchCompact = isNowCompact() || isCoarsePointer();
    const q = SETTINGS.quality;
    const fast =
      eco ||
      q === 'low' ||
      touchCompact ||
      now - FX.lastInteract < 140 ||
      state.mode === 'PANNING' ||
      state.view.targetX !== null;
    const glow = eco ? false : q === 'high' && !touchCompact ? true : q === 'low' || touchCompact ? false : !(FX.degraded || fast);
    const lowRes = eco || q === 'low' || touchCompact || (q === 'auto' && FX.degraded && FX.ema > 40);
    const dpr = computeCanvasDpr(window.devicePixelRatio || 1, eco, lowRes, touchCompact);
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
      ctx.fillText(msg('Lienzo vacío', 'Empty Canvas'), W / 2, H / 2 - 12);
      ctx.globalAlpha = 0.56;
      ctx.font = '500 11.5px system-ui, -apple-system, sans-serif';
      ctx.fillText(
        msg(
          'Arrastra componentes desde la izquierda, pulsa Ctrl+K o abre </> Script',
          'Drag components from the left library, press Ctrl+K or open </> Script'
        ),
        W / 2,
        H / 2 + 10
      );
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
    if (RS.aw <= 0 || RS.ah <= 0) syncCanvasBounds();
    const W = RS.aw || wrap.clientWidth || 600;
    const H = RS.ah || wrap.clientHeight || 110;
    if (W <= 0 || H <= 0) return;
    const dpr = isEcoMode() ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    if (
      analyzerCanvas.width !== Math.floor(W * dpr) ||
      analyzerCanvas.height !== Math.floor(H * dpr)
    ) {
      analyzerCanvas.width = Math.floor(W * dpr);
      analyzerCanvas.height = Math.floor(H * dpr);
    }

    const ctx = analyzerCtx;
    ctx.save();
    ctx.scale(dpr, dpr);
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
        msg(
          'Añade un Reloj, Interruptor, LED o Nodo Sonda para visualizar las ondas digitales en tiempo real',
          'Add a Clock, Switch, LED or Probe node to view digital waveforms in real time'
        ),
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
    getCanvasClientRect: getWrapDims,
    getWrapSize: getWrapDims,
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
    onInputChanged: comp => {
      simBridge.pushInputPatch(comp, state.globalClockHz);
    },
    onEnterCustomIC: comp => {
      enterCustomICEditor(comp.id, false);
    },
    onTouchToolChange: () => notify(),
    eraseTargetAt: (compHit, wireHit, pinHit) => {
      if (pinHit) {
        disconnectPinWires(pinHit.comp.id, pinHit.pinId);
        return;
      }
      if (wireHit) {
        state.wires = state.wires.filter(w => w.id !== wireHit.id);
        if (state.selectedWireId === wireHit.id) state.selectedWireId = null;
        evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
        refreshConflicts();
        historyMgr.saveSnapshot();
        syncWorker();
        soundFX.playClick(false);
        markDirty(250);
        notify();
        return;
      }
      if (compHit) {
        state.selectedIds = new Set([compHit.id]);
        state.selectedWireId = null;
        deleteSelection();
      }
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
      syncWorker();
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
      if ((prefs.language === 'es' || prefs.language === 'en') && !localStorage.getItem(LANG_KEY)) {
        state.language = prefs.language;
        document.documentElement.lang = state.language;
      }
    }
  } catch {
    // ignore corrupt prefs
  }
  if (!loadedPrefs) {
    const devMem = (navigator as { deviceMemory?: number }).deviceMemory;
    const hwCores = typeof navigator.hardwareConcurrency === 'number' ? navigator.hardwareConcurrency : 8;
    if ((typeof devMem === 'number' && devMem <= 4) || hwCores <= 2) {
      SETTINGS.perfProfile = 'eco';
      SETTINGS.ecoMode = true;
      SETTINGS.quality = 'eco';
      SETTINGS.fpsCap = 30;
      SETTINGS.particles = false;
      SETTINGS.showWireLabels = false;
    }
  }

  state.analyzerOpen = isNowCompact() ? false : SETTINGS.openAnalyzerOnStart;
  if (isNowCompact()) {
    state.libHidden = true;
  }
  applyVisualSettings();
  loadPresetCircuitInternal('demo');

  // Restore autosave OR active project with corruption recovery
  let restoredSession = false;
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
          clean.customICs = mergeCustomICs(state.customICs, clean.customICs);
          saveGlobalCustomICs(clean.customICs);
          const cleanSnap = serializeCircuitData(clean);
          historyMgr.reset(cleanSnap);
          historyMgr.restoreSnapshot(cleanSnap);
          if (projectMgr.getActiveProjectId()) {
            const loadedMeta = projectMgr.loadProject(projectMgr.getActiveProjectId()!);
            if (loadedMeta.ok && loadedMeta.circuit) {
              projectMgr.setSavedBaseline(loadedMeta.circuit);
            }
          }
          centerAndFitView();
          restoredSession = true;
          showToast(msg('Sesión anterior restaurada', 'Previous session restored'));
        }
      }
    }
  } catch {
    state.storageRecoveryNotice = msg(
      'El autoguardado anterior estaba dañado y fue omitido de forma segura.',
      'Previous local autosave was corrupted and safely skipped.'
    );
  }

  if (!restoredSession && projectMgr.getActiveProjectId()) {
    const activeLoaded = projectMgr.loadProject(projectMgr.getActiveProjectId()!);
    if (activeLoaded.ok && activeLoaded.circuit) {
      state.components = activeLoaded.circuit.components;
      state.wires = activeLoaded.circuit.wires;
      state.customICs = mergeCustomICs(state.customICs, activeLoaded.circuit.customICs);
      evaluateCircuitDeterministic(state.components, state.wires, 0, state.globalClockHz, state.customICs);
      projectMgr.setSavedBaseline({
        components: state.components,
        wires: state.wires,
        customICs: state.customICs
      });
      refreshConflicts();
      historyMgr.saveSnapshot(true);
      syncWorker();
      centerAndFitView();
      showToast(msg(`Proyecto "${activeLoaded.meta?.name}" restaurado`, `Project "${activeLoaded.meta?.name}" restored`));
    } else if (activeLoaded.corrupted) {
      projectMgr.clearActiveProjectBinding();
      state.storageRecoveryNotice = msg(
        'El último proyecto activo tenía datos inválidos y se restauró el circuito base.',
        'Last active project had invalid data; fell back safely to starter circuit.'
      );
    }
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

  syncCanvasBounds();
  if (typeof window !== 'undefined' && 'ResizeObserver' in window) {
    RS.ro = new ResizeObserver(() => {
      syncCanvasBounds();
      markDirty(250);
    });
    RS.ro.observe(canvasWrap);
    const awrap = analyzerCanvas.parentElement;
    if (awrap) {
      RS.aro = new ResizeObserver(() => {
        syncCanvasBounds();
        state.analyzerDirty = true;
      });
      RS.aro.observe(awrap);
    }
  }

  const onResize = () => {
    syncCanvasBounds();
    state.analyzerDirty = true;
    markDirty(350);
    const curCompact = isNowCompact();
    if (curCompact !== lastCompactFlag) {
      lastCompactFlag = curCompact;
      if (curCompact) {
        state.libHidden = true;
        state.analyzerOpen = false;
      }
      notify();
    }
  };
  window.addEventListener('resize', onResize);
  window.addEventListener('scroll', onResize, { capture: true, passive: true });
  document.addEventListener('fullscreenchange', onResize);
  document.addEventListener('webkitfullscreenchange', onResize);

  const onBlur = () => {
    state.spacePressed = false;
    state.spaceDidPan = false;
    window.dispatchEvent(new Event('pointerup'));
  };
  const onBeforeUnload = (e: BeforeUnloadEvent) => {
    historyMgr.flushNow();
    const activeProj = projectMgr.getActiveProjectMeta();
    const isDirtyProject =
      Boolean(
        activeProj &&
          projectMgr.hasUnsavedChanges({
            components: state.components,
            wires: state.wires,
            customICs: state.customICs
          })
      ) || state.editStack.length > 0;
    if (isDirtyProject) {
      e.preventDefault();
      e.returnValue = '';
    }
  };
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

    const simChanged = stepSimulation(dt);
    const hasActiveParticles =
      state.simRunning &&
      SETTINGS.particles &&
      !eco &&
      !prefersReducedMotion &&
      state.view.zoom >= 0.45 &&
      state.wires.some(w => isSignalNonZero(w.signal));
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
      simBridge.dispose();
      historyMgr.dispose();
      if (RS.ro instanceof ResizeObserver) RS.ro.disconnect();
      if (RS.aro instanceof ResizeObserver) RS.aro.disconnect();
      interaction.dispose();
      dirtyEvs.forEach(ev => document.removeEventListener(ev, onAnyDirty, { capture: true }));
      window.removeEventListener('resize', onResize);
      window.removeEventListener('scroll', onResize, { capture: true });
      document.removeEventListener('fullscreenchange', onResize);
      document.removeEventListener('webkitfullscreenchange', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('blur', onBlur);
      window.removeEventListener('beforeunload', onBeforeUnload);
    }
  };
}
