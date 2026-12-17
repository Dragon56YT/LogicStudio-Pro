import type { TruthTableResult } from '../engine/booleanSynth';
import type { ChallengeValidationResult } from '../engine/challenges';
import type {
  AppSettings,
  CustomICDef,
  LogicComponent,
  ThemeId,
  TouchTool,
  Wire,
  WireStyle,
  WireVisibilityMode
} from '../engine/types';
import type { EditingIcSummary } from './customIcManager';
import type { LanguageCode } from './i18n';
import type { ProjectMeta } from './projectManager';

export type ModalId =
  | 'bool-synth-modal'
  | 'custom-ic-modal'
  | 'truth-table-modal'
  | 'cmd-palette-modal'
  | 'script-modal'
  | 'mem-modal'
  | 'settings-modal'
  | 'shortcuts-modal'
  | 'learn-modal'
  | 'challenges-modal'
  | 'credits-modal'
  | 'confirm-clear-modal'
  | 'export-modal'
  | 'projects-modal'
  | 'confirm-unsaved-modal'
  | null;

export type ExportKind = 'lspro' | 'png' | 'circ';

export interface ExportRequest {
  kind: ExportKind;
  defaultName: string;
}

export interface ConflictTarget {
  id: string;
  kind: 'comp' | 'wire';
  x: number;
  y: number;
  label: string;
  reason: 'osc' | 'err';
}

export interface CommandPaletteEntry {
  id: string;
  tag: string;
  label: string;
  run: () => void;
}

export interface ContextMenuItem {
  label: string;
  danger?: boolean;
  action: () => void;
}

export interface ContextMenuState {
  open: boolean;
  x: number;
  y: number;
  items: ContextMenuItem[];
}

export interface ToastItem {
  id: string;
  msg: string;
  type: 'info' | 'warn';
}

export interface ProbeHudSnapshot {
  active: boolean;
  targetName: string;
  stateVal: string;
  freqVal: string;
  dutyVal: string;
  edgesVal: string;
  history: number[];
}

export interface PendingUnsavedConfirm {
  projectName: string;
}

export interface StudioUIState {
  language: LanguageCode;
  workerActive: boolean;
  theme: ThemeId;
  presetId: string;
  simRunning: boolean;
  globalClockHz: number;
  clockMultiplier: number;
  wireStyle: WireStyle;
  wireVisibility: WireVisibilityMode;
  probeMode: boolean;
  soundEnabled: boolean;
  touchTool: TouchTool;
  isTouchViewport: boolean;
  isCompactViewport: boolean;
  isWiringPending: boolean;

  canUndo: boolean;
  canRedo: boolean;
  hasGroupInSelection: boolean;
  selectedIds: string[];
  selectedWireId: string | null;

  componentCount: number;
  wireCount: number;
  autosaveText: string;
  autosaveFlashKey: number;
  hasUnexportedChanges: boolean;
  conflicts: ConflictTarget[];
  conflictCursor: number;

  projects: ProjectMeta[];
  activeProjectId: string | null;
  activeProjectName: string;
  hasUnsavedProjectChanges: boolean;
  storageRecoveryNotice: string | null;
  editingIC: EditingIcSummary | null;
  pendingUnsavedConfirm: PendingUnsavedConfirm | null;

  analyzerOpen: boolean;
  analyzerPaused: boolean;
  analyzerChannelCount: number;

  libHidden: boolean;
  libCatFilter: string;
  libFavsOnly: boolean;
  libSearch: string;
  defaultBitWidth: number;
  collapsedCats: string[];
  favoriteTypes: string[];
  recentTypes: string[];
  customICs: CustomICDef[];

  zoomPercent: number;
  coordsText: string;
  fpsText: string;

  activeModal: ModalId;
  exportRequest: ExportRequest | null;
  truthTable: TruthTableResult | null;
  memCompId: string | null;
  scriptInitialText: string;
  scriptInitialTab: 'ls' | 'circ';

  settings: AppSettings;
  probeHud: ProbeHudSnapshot;

  challengeActiveId: string | null;
  challengeDone: Record<string, boolean>;
  challengeResult: ChallengeValidationResult | null;

  learnActiveId: string;
  learnDone: Record<string, boolean>;
  learnResult: { ok: boolean; feedback: string } | null;

  onboardingStep: number | null;
  contextMenu: ContextMenuState;
  toasts: ToastItem[];
  liveTick: number;
  components: LogicComponent[];
  wires: Wire[];
}

export interface StudioActions {
  setLanguage: (lang: LanguageCode) => void;
  toggleLanguage: () => void;

  loadPreset: (key: string) => void;
  toggleSim: () => void;
  stepSim: () => void;
  setGlobalClockHz: (hz: number) => void;
  setClockMultiplier: (mult: number) => void;
  toggleWireStyle: () => void;
  cycleWireVisibility: () => void;
  toggleProbeMode: () => void;
  setTheme: (theme: ThemeId) => void;
  cycleTheme: () => void;
  toggleSound: () => void;

  openModal: (id: Exclude<ModalId, null>) => void;
  closeModal: () => void;
  openExportModal: (kind: ExportKind) => void;
  confirmExport: (filename: string) => void;
  openTruthTable: () => void;
  exportTruthTableCsv: () => void;
  injectTruthTableRow: (usedInputIds: string[], inBits: number[]) => void;

  // Projects & Safe Persistence
  saveActiveProject: (customName?: string) => void;
  createProjectFromCurrent: (name: string) => void;
  createBlankProject: (name: string) => void;
  openProject: (id: string) => void;
  renameProject: (id: string, newName: string) => void;
  duplicateProject: (id: string) => void;
  deleteProject: (id: string) => void;
  exportProjectLsPro: (id: string) => void;
  dismissRecoveryNotice: () => void;
  resolveUnsavedConfirm: (choice: 'save' | 'discard' | 'cancel') => void;

  // Custom IC Global Library & Internal Editor
  createCustomIC: (name: string) => void;
  enterCustomICEditor: (targetId: string, isIcDefId?: boolean) => void;
  saveAndExitCustomICEditor: () => void;
  discardAndExitCustomICEditor: () => void;
  deleteCustomIC: (icDefId: string) => void;

  toggleAnalyzer: () => void;
  toggleAnalyzerPause: () => void;
  clearAnalyzer: () => void;

  undo: () => void;
  redo: () => void;
  toggleGroupFromTopbar: () => void;
  openFileImport: (file: File) => void;
  requestClearCanvas: () => void;
  confirmClearCanvas: () => void;

  setLibraryHidden: (hidden: boolean) => void;
  expandAllCategories: () => void;
  collapseAllCategories: () => void;
  toggleCategoryCollapsed: (cat: string) => void;
  setLibSearch: (q: string) => void;
  setLibCatFilter: (cat: string) => void;
  toggleFavsOnly: () => void;
  toggleFavoriteType: (type: string) => void;
  setDefaultBitWidth: (bits: number) => void;
  addComponentFromLibrary: (type: string, icDefId?: string) => void;

  zoomIn: () => void;
  zoomOut: () => void;
  zoomFit: () => void;
  zoomSelection: () => void;
  jumpToNextConflict: () => void;

  synthesizeBoolean: (expr: string) => void;
  getCommandPaletteEntries: () => CommandPaletteEntry[];

  // Challenges
  selectChallenge: (id: string) => void;
  prepareChallenge: () => void;
  validateActiveChallenge: () => void;
  clearActiveChallenge: () => void;

  // Academy
  selectLesson: (id: string) => void;
  loadActiveLessonStarter: () => void;
  checkActiveLesson: () => void;

  // Script & Logisim
  buildLogicScript: (code: string, replace: boolean) => ReturnType<typeof import('../engine/logicscript').compileLogicScript>;
  transcribeCircuitToScript: () => string;
  transcribeCircuitToLogisim: () => ReturnType<typeof import('../engine/logisimExport').exportCircuitToLogisimCirc>;

  // Settings
  applyPerfProfile: (prof: import('../engine/types').PerfProfile) => void;
  updateSettings: (patch: Partial<AppSettings>) => void;
  resetSettings: () => void;
  autoTidy: () => void;

  // Inspector & Selection edits
  clearSelection: () => void;
  copyText: (text: string, okMsg: string) => void;
  mutateCircuit: (fn: () => void, opts?: { saveHistory?: boolean; evaluate?: boolean; updatePinsForCompId?: string }) => void;
  disconnectPinWires: (compId: string, pinId: string) => void;
  convertWireToTunnel: (wireId: string) => void;
  convertLongWiresToTunnels: (minDist?: number, onlySelection?: boolean) => void;
  rotateSelection: (dir?: number) => void;
  flipSelection: () => void;
  alignSelection: (mode: string) => void;
  groupSelection: (customName?: string) => void;
  ungroupSelection: () => void;
  selectWholeGroup: (groupId: string) => void;
  duplicateSelection: () => void;
  deleteSelection: () => void;
  resetChipState: (compId: string) => void;
  swapComponentType: (compId: string, newType: string) => void;
  openMemoryEditor: (compId: string) => void;
  exportChipSnippet: (compId: string) => void;
  showToast: (msg: string, type?: 'info' | 'warn') => void;

  // Context menu & Onboarding & Mobile Touch UX
  setTouchTool: (tool: TouchTool) => void;
  cancelWiring: () => void;
  wireSwitchesToBusPacker: (compId: string) => void;
  hideContextMenu: () => void;
  setOnboardingStep: (step: number | null) => void;
  dismissOnboarding: () => void;
  reopenOnboarding: () => void;
  getLibThumb: (type: string) => string | null;
}

export interface StudioControllerHandle {
  getState: () => StudioUIState;
  subscribe: (listener: () => void) => () => void;
  actions: StudioActions;
  dispose: () => void;
}
