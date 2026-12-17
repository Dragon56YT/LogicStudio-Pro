import { pinWX, pinWY } from '../engine/catalog';
import { AppSettings, LogicComponent, TouchTool, Wire, WorldPin, maskBits, toUintN } from '../engine/types';
import { soundFX } from './sound';

export interface CanvasInteractionState {
  components: LogicComponent[];
  wires: Wire[];
  selectedIds: Set<string>;
  selectedWireId: string | null;
  view: { x: number; y: number; zoom: number; targetX: number | null; targetY: number | null; targetZoom: number | null };
  mode: 'IDLE' | 'PANNING' | 'DRAGGING_COMP' | 'MARQUEE' | 'WIRING' | 'DRAGGING_WIRE_HANDLE';
  touchTool: TouchTool;
  wireLocked: boolean;
  spacePressed: boolean;
  spaceDidPan: boolean;
  dragMoved: boolean;
  dragCommitted: boolean;
  wireDragMoved: boolean;
  dragWireHandle: { wireId: string; axis: 'x' | 'y'; startOffset: number } | null;
  dragStartWorld: { x: number; y: number };
  dragStartScreen: { x: number; y: number };
  dragInitialPositions: Map<string, { x: number; y: number }>;
  marqueeRect: { x: number; y: number; w: number; h: number } | null;
  activePressId: string | null;
  activeGamepadId: string | null;
  activeKeypadId: string | null;
  activeSliderId: string | null;
  wiringFrom: { compId: string; pinId: string; dir: 'in' | 'out' } | null;
  mouseWorld: { x: number; y: number };
  mouseScreen: { x: number; y: number };
  snapPin: WorldPin | null;
  hoveredPin: WorldPin | null;
  hoveredWire: Wire | null;
  snapGuides: Array<{ axis: 'x' | 'y'; pos: number }>;
  probeMode: boolean;
}

export interface CanvasInteractionHost {
  state: CanvasInteractionState;
  settings: AppSettings;
  mainCanvas: HTMLCanvasElement;
  canvasWrap: HTMLElement;
  minimapCanvas: HTMLCanvasElement;
  inlineInput: HTMLInputElement | null;
  getCanvasClientRect?: () => { left: number; top: number; width: number; height: number };
  getWrapSize?: () => { width: number; height: number };
  hasOpenModal: () => boolean;
  closeAllModals: () => void;
  screenToWorld: (sx: number, sy: number) => { x: number; y: number };
  hitTestPin: (wPos: { x: number; y: number }, r: number) => WorldPin | null;
  findCompatibleSnapPin: (wPos: { x: number; y: number }, r: number) => WorldPin | null;
  hitTestWireHandle: (wPos: { x: number; y: number }, tol: number) => { wire: Wire; axis: 'x' | 'y' } | null;
  hitTestComponent: (wPos: { x: number; y: number }) => LogicComponent | null;
  hitTestWire: (wPos: { x: number; y: number }, tol: number) => Wire | null;
  addComponentToCanvas: (type: string, wx: number, wy: number, opts?: Record<string, unknown>) => void;
  evaluateDeterministic: () => void;
  saveHistorySnapshot: () => void;
  syncSelectionUI: () => void;
  markDirty: (ms?: number) => void;
  markInteraction: () => void;
  spawnRipple: (x: number, y: number, col?: string | null, maxR?: number) => void;
  showToast: (msg: string, type?: 'info' | 'warn') => void;
  updateProbeHUD: () => void;
  updateCoordsUI: (wx: number, wy: number) => void;
  updateZoomUI: (zoom: number) => void;
  openInlineEditor: (comp: LogicComponent) => void;
  commitInlineEditor: (save: boolean) => void;
  showContextMenu: (sx: number, sy: number, wPos: { x: number; y: number }) => void;
  hideContextMenu: () => void;
  openCommandPalette: () => void;
  openExportModal: (kind: 'lspro' | 'png' | 'circ') => void;
  openShortcutsModal: () => void;
  toggleSim: () => void;
  toggleProbeMode: () => void;
  toggleLibraryHidden: () => void;
  copySelection: (cut: boolean) => void;
  pasteClipboard: () => void;
  nudgeSelection: (dx: number, dy: number) => void;
  autoTidy: () => void;
  rotateSelection: (dir: number) => void;
  flipSelection: () => void;
  undo: () => void;
  redo: () => void;
  duplicateSelection: () => void;
  groupSelection: () => void;
  ungroupSelection: () => void;
  deleteSelection: () => void;
  centerAndFitView: () => void;
  zoomToSelection: () => void;
  onWiresChanged: () => void;
  onInputChanged?: (comp: LogicComponent) => void;
  onEnterCustomIC?: (comp: LogicComponent) => void;
  onTouchToolChange?: () => void;
  eraseTargetAt?: (comp: LogicComponent | null, wire: Wire | null, pin: WorldPin | null) => void;
}

const INTERACTIVE_SKIP_DBLCLICK = new Set([
  'SWITCH',
  'BUTTON',
  'HEX_KEY',
  'HEX_KEY_N',
  'DIP_MATRIX_4X4',
  'NUM_STEPPER',
  'GAMEPAD',
  'ROTARY_ENC',
  'SLIDER_ADC'
]);

export function initCanvasInteraction(host: CanvasInteractionHost): {
  dispose: () => void;
  applyZoomAtScreen: (sx: number, sy: number, factor: number) => void;
} {
  const { state, settings, mainCanvas, canvasWrap, minimapCanvas } = host;
  const cleanups: Array<() => void> = [];
  const on = <K extends keyof WindowEventMap>(
    el: EventTarget,
    ev: K | string,
    fn: (e: never) => void,
    opts?: AddEventListenerOptions
  ) => {
    el.addEventListener(ev, fn as EventListener, opts);
    cleanups.push(() => el.removeEventListener(ev, fn as EventListener, opts));
  };

  let recentTrackpadAt = 0;
  let lastWireHitAt = 0;
  let longPressTimer: ReturnType<typeof setTimeout> | null = null;
  const clearLongPress = () => {
    if (longPressTimer) {
      clearTimeout(longPressTimer);
      longPressTimer = null;
    }
  };
  cleanups.push(clearLongPress);
  const activePointers = new Map<number, { sx: number; sy: number }>();
  let prevPinchDist: number | null = null;
  let prevPinchMid: { sx: number; sy: number } | null = null;
  const getCanvasRect = () => (host.getCanvasClientRect ? host.getCanvasClientRect() : mainCanvas.getBoundingClientRect());
  const getWrapRect = () => (host.getWrapSize ? host.getWrapSize() : canvasWrap.getBoundingClientRect());

  const applyZoomAtScreen = (sx: number, sy: number, factor: number): void => {
    const newZoom = Math.max(0.25, Math.min(3.0, state.view.zoom * factor));
    state.view.x = sx - (sx - state.view.x) * (newZoom / state.view.zoom);
    state.view.y = sy - (sy - state.view.y) * (newZoom / state.view.zoom);
    state.view.zoom = newZoom;
    state.view.targetX = null;
    host.updateZoomUI(newZoom);
    host.markDirty(200);
  };

  const toLocalCoords = (comp: LogicComponent, wPos: { x: number; y: number }) => {
    let lx = wPos.x - comp.x;
    let ly = wPos.y - comp.y;
    const rot = (comp.rot || 0) & 3;
    for (let i = 0; i < rot; i++) {
      const tx = lx;
      lx = ly;
      ly = -tx;
    }
    if (comp.flip) lx = -lx;
    return { lx, ly };
  };

  const handleGamepadClick = (comp: LogicComponent, wPos: { x: number; y: number }): boolean => {
    const { lx, ly } = toLocalCoords(comp, wPos);
    let bitMask = 0;
    if (Math.abs(lx - -18) <= 13 && Math.abs(ly - -24) <= 11) bitMask = 1;
    else if (Math.abs(lx - -42) <= 13 && Math.abs(ly - -1) <= 11) bitMask = 4;
    else if (Math.abs(lx - -18) <= 13 && Math.abs(ly - -1) <= 11) bitMask = 2;
    else if (Math.abs(lx - 6) <= 13 && Math.abs(ly - -1) <= 11) bitMask = 8;
    else if (Math.abs(lx - -18) <= 28 && Math.abs(ly - 22) <= 11) bitMask = 16;
    if (!bitMask) return false;
    comp.internalState.gamepadBits = (comp.internalState.gamepadBits || 0) | bitMask;
    state.activeGamepadId = comp.id;
    host.evaluateDeterministic();
    host.markDirty(200);
    return true;
  };

  const handleKeypadMatrixClick = (comp: LogicComponent, wPos: { x: number; y: number }): boolean => {
    const { lx, ly } = toLocalCoords(comp, wPos);
    const pitch = 22;
    const rx = lx - (-52);
    const ry = ly - (-38);
    if (rx < 0 || ry < 0) return false;
    const col = Math.floor(rx / pitch);
    const row = Math.floor(ry / pitch);
    if (col < 0 || col > 3 || row < 0 || row > 3) return false;
    if (rx % pitch > 19 || ry % pitch > 19) return false;
    comp.internalState.keypadVal = row * 4 + col;
    comp.internalState.keypadDown = 1;
    state.activeKeypadId = comp.id;
    host.spawnRipple(comp.x, comp.y);
    soundFX.playClick(true);
    host.evaluateDeterministic();
    host.onInputChanged?.(comp);
    host.markDirty(200);
    return true;
  };

  const handleStepperClick = (comp: LogicComponent, wPos: { x: number; y: number }, shift: boolean): boolean => {
    const { lx, ly } = toLocalCoords(comp, wPos);
    if (ly < -10 || ly > 20) return false;
    const bw = comp.bits || 8;
    const step = shift ? 10n : 1n;
    const cur = toUintN(BigInt(comp.internalState.value || 0), bw);
    if (lx >= -52 && lx <= -24) {
      comp.internalState.value = toUintN(cur - step, bw);
    } else if (lx >= 16 && lx <= 44) {
      comp.internalState.value = toUintN(cur + step, bw);
    } else {
      return false;
    }
    host.spawnRipple(comp.x, comp.y);
    soundFX.playClick(true);
    host.evaluateDeterministic();
    host.saveHistorySnapshot();
    host.markDirty(200);
    return true;
  };

  const handleRotaryClick = (comp: LogicComponent, wPos: { x: number; y: number }, shift: boolean): boolean => {
    const { lx, ly } = toLocalCoords(comp, wPos);
    if (Math.hypot(lx + 4, ly - 2) > 22) return false;
    const step = shift ? 16 : 1;
    const dir = lx < -4 ? -1 : 1;
    comp.internalState.encPos = (Number(comp.internalState.encPos || 0) + dir * step) & 255;
    comp.internalState.encDir = dir > 0 ? 1 : 0;
    host.spawnRipple(comp.x, comp.y);
    soundFX.playClick(dir > 0);
    host.evaluateDeterministic();
    host.saveHistorySnapshot();
    host.markDirty(200);
    return true;
  };

  const handleSliderInput = (comp: LogicComponent, wPos: { x: number; y: number }, requireHit: boolean): boolean => {
    const { lx, ly } = toLocalCoords(comp, wPos);
    if (requireHit && (Math.abs(ly - 4) > 15 || Math.abs(lx + 4) > 46)) return false;
    const frac = Math.max(0, Math.min(1, (lx + 44) / 80));
    const bw = comp.bits || 8;
    const maxU = maskBits(bw);
    const scaled =
      maxU <= 1000000n ? BigInt(Math.round(frac * Number(maxU))) : (BigInt(Math.round(frac * 10000)) * maxU) / 10000n;
    comp.internalState.adcVal = scaled <= BigInt(Number.MAX_SAFE_INTEGER) ? Number(scaled) : scaled;
    comp.internalState.value = scaled;
    host.evaluateDeterministic();
    host.markDirty(150);
    return true;
  };

  on(canvasWrap, 'dragover', (e: DragEvent) => {
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
  });

  on(canvasWrap, 'drop', (e: DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer?.getData('text/plain');
    if (!raw) return;
    const rect = getCanvasRect();
    const wPos = host.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    const gx = settings.snap ? Math.round(wPos.x / 10) * 10 : Math.round(wPos.x);
    const gy = settings.snap ? Math.round(wPos.y / 10) * 10 : Math.round(wPos.y);
    if (raw.startsWith('CUSTOM:')) {
      host.addComponentToCanvas('CUSTOM_IC', gx, gy, { icDefId: raw.slice(7) });
    } else {
      host.addComponentToCanvas(raw, gx, gy);
    }
  });

  const completeWireToPin = (targetPin: WorldPin): boolean => {
    if (!state.wiringFrom) return false;
    const outEnd =
      state.wiringFrom.dir === 'out'
        ? { compId: state.wiringFrom.compId, pinId: state.wiringFrom.pinId }
        : { compId: targetPin.comp.id, pinId: targetPin.pinId };
    const inEnd =
      state.wiringFrom.dir === 'in'
        ? { compId: state.wiringFrom.compId, pinId: state.wiringFrom.pinId }
        : { compId: targetPin.comp.id, pinId: targetPin.pinId };

    const exists = state.wires.some(
      w =>
        w.fromCompId === outEnd.compId &&
        w.fromPinId === outEnd.pinId &&
        w.toCompId === inEnd.compId &&
        w.toPinId === inEnd.pinId
    );
    if (exists) return false;

    const srcComp = state.components.find(c => c.id === outEnd.compId);
    const srcPin = srcComp?.pins.find(p => p.id === outEnd.pinId);
    const dstComp = state.components.find(c => c.id === inEnd.compId);
    const dstPin = dstComp?.pins.find(p => p.id === inEnd.pinId);
    const existingIn = state.wires.filter(w => w.toCompId === inEnd.compId && w.toPinId === inEnd.pinId);
    const isTri =
      srcComp?.type === 'TRI_BUFFER' ||
      existingIn.some(w => state.components.find(c => c.id === w.fromCompId)?.type === 'TRI_BUFFER');
    if (existingIn.length > 0 && !isTri) {
      const removedIds = new Set(existingIn.map(w => w.id));
      if (state.selectedWireId && removedIds.has(state.selectedWireId)) {
        state.selectedWireId = null;
      }
      state.wires = state.wires.filter(w => !(w.toCompId === inEnd.compId && w.toPinId === inEnd.pinId));
    }

    const wSrc = srcPin?.width || 1;
    const wDst = dstPin?.width || 1;
    state.wires.push({
      id: `w_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      fromCompId: outEnd.compId,
      fromPinId: outEnd.pinId,
      toCompId: inEnd.compId,
      toPinId: inEnd.pinId,
      signal: 0,
      width: wSrc
    });
    if (wSrc !== wDst) {
      host.showToast(`Bus ${wSrc}b → ${wDst}b`, 'warn');
    }
    host.spawnRipple(targetPin.x, targetPin.y, null, 28);
    soundFX.playPop(920);
    host.onWiresChanged();
    return true;
  };

  on(mainCanvas, 'pointerdown', (e: PointerEvent) => {
    clearLongPress();
    host.hideContextMenu();
    host.markInteraction();
    const rect = getCanvasRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const wPos = host.screenToWorld(sx, sy);

    activePointers.set(e.pointerId, { sx, sy });
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      prevPinchDist = Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy);
      prevPinchMid = { sx: (pts[0].sx + pts[1].sx) / 2, sy: (pts[0].sy + pts[1].sy) / 2 };
      state.mode = 'PANNING';
      state.wiringFrom = null;
      state.wireLocked = false;
      state.marqueeRect = null;
      state.activePressId = null;
      state.activeKeypadId = null;
      host.onTouchToolChange?.();
      return;
    }

    state.view.targetX = null;
    state.dragStartScreen = { x: sx, y: sy };
    state.dragStartWorld = { x: wPos.x, y: wPos.y };

    if (e.button === 1 || state.spacePressed) {
      state.mode = 'PANNING';
      if (state.spacePressed) state.spaceDidPan = true;
      mainCanvas.style.cursor = 'grabbing';
      return;
    }

    if (e.button !== 0) return;

    const isTouchInput = e.pointerType === 'touch' || state.touchTool === 'wire' || state.touchTool === 'erase';
    const pinRadius = (isTouchInput ? 24 : 13) / state.view.zoom;
    const snapRadius = (isTouchInput || state.wireLocked ? 28 : 18) / state.view.zoom;
    const wireRadius = (isTouchInput ? 16 : 8) / state.view.zoom;
    const handleRadius = (isTouchInput ? 20 : 11) / state.view.zoom;

    // 1-finger Pan tool
    if (state.touchTool === 'pan') {
      state.mode = 'PANNING';
      state.wiringFrom = null;
      state.wireLocked = false;
      mainCanvas.style.cursor = 'grabbing';
      return;
    }

    // 1-finger Tap-to-Erase tool
    if (state.touchTool === 'erase') {
      const pinHitE = host.hitTestPin(wPos, pinRadius);
      const compHitE = pinHitE ? null : host.hitTestComponent(wPos);
      const wireHitE = pinHitE || compHitE ? null : host.hitTestWire(wPos, wireRadius);
      if (host.eraseTargetAt && (pinHitE || compHitE || wireHitE)) {
        host.eraseTargetAt(compHitE, wireHitE, pinHitE);
      }
      return;
    }

    // Sticky tap-to-wire second tap completion / cancel
    if (state.mode === 'WIRING' && state.wireLocked && state.wiringFrom) {
      const compat = host.findCompatibleSnapPin(wPos, snapRadius);
      if (compat) {
        completeWireToPin(compat);
      }
      state.mode = 'IDLE';
      state.wiringFrom = null;
      state.wireLocked = false;
      state.snapPin = null;
      host.onTouchToolChange?.();
      host.markDirty(200);
      return;
    }

    const pinHit = host.hitTestPin(wPos, pinRadius);
    if (pinHit) {
      state.mode = 'WIRING';
      state.wireLocked = e.pointerType === 'touch' || state.touchTool === 'wire';
      state.wiringFrom = { compId: pinHit.comp.id, pinId: pinHit.pinId, dir: pinHit.dir };
      state.mouseWorld = wPos;
      host.onTouchToolChange?.();
      host.markDirty(150);
      return;
    }

    const handleHit = host.hitTestWireHandle(wPos, handleRadius);
    if (handleHit) {
      state.selectedIds.clear();
      state.selectedWireId = handleHit.wire.id;
      state.mode = 'DRAGGING_WIRE_HANDLE';
      state.wireDragMoved = false;
      state.dragWireHandle = {
        wireId: handleHit.wire.id,
        axis: handleHit.axis,
        startOffset: handleHit.wire.curveOffset || 0
      };
      mainCanvas.style.cursor = handleHit.axis === 'x' ? 'ew-resize' : 'ns-resize';
      host.syncSelectionUI();
      host.markDirty(150);
      return;
    }

    const compHit = host.hitTestComponent(wPos);
    if (compHit) {
      if (compHit.type === 'SWITCH') {
        compHit.internalState.value = compHit.internalState.value === 1 ? 0 : 1;
        host.spawnRipple(compHit.x, compHit.y);
        soundFX.playClick(compHit.internalState.value === 1);
        host.evaluateDeterministic();
        host.onInputChanged?.(compHit);
        host.saveHistorySnapshot();
      } else if (compHit.type === 'BUTTON') {
        compHit.internalState.value = 1;
        state.activePressId = compHit.id;
        host.spawnRipple(compHit.x, compHit.y);
        soundFX.playClick(true);
        host.evaluateDeterministic();
        host.onInputChanged?.(compHit);
      } else if (compHit.type === 'HEX_KEY') {
        compHit.internalState.hexVal = (Number(compHit.internalState.hexVal || 0) + (e.shiftKey ? 15 : 1)) & 0x0f;
        host.spawnRipple(compHit.x, compHit.y);
        soundFX.playClick(true);
        host.evaluateDeterministic();
        host.onInputChanged?.(compHit);
        host.saveHistorySnapshot();
      } else if (compHit.type === 'HEX_KEY_N') {
        const bw = compHit.bits || 8;
        const cur = BigInt(compHit.internalState.hexVal || 0);
        compHit.internalState.hexVal = toUintN(cur + (e.shiftKey ? -1n : 1n), bw);
        host.spawnRipple(compHit.x, compHit.y);
        soundFX.playClick(true);
        host.evaluateDeterministic();
        host.onInputChanged?.(compHit);
        host.saveHistorySnapshot();
      } else if (compHit.type === 'DIP_MATRIX_4X4') {
        if (handleKeypadMatrixClick(compHit, wPos)) {
          state.selectedIds = new Set([compHit.id]);
          state.selectedWireId = null;
          host.syncSelectionUI();
          return;
        }
      } else if (compHit.type === 'ROTARY_ENC') {
        if (handleRotaryClick(compHit, wPos, e.shiftKey)) {
          state.selectedIds = new Set([compHit.id]);
          state.selectedWireId = null;
          host.onInputChanged?.(compHit);
          host.syncSelectionUI();
          host.markDirty(200);
          return;
        }
      } else if (compHit.type === 'SLIDER_ADC') {
        if (handleSliderInput(compHit, wPos, true)) {
          state.activeSliderId = compHit.id;
          state.selectedIds = new Set([compHit.id]);
          state.selectedWireId = null;
          host.onInputChanged?.(compHit);
          host.syncSelectionUI();
          soundFX.playClick(true);
          return;
        }
      } else if (compHit.type === 'GAMEPAD') {
        if (handleGamepadClick(compHit, wPos)) {
          state.selectedIds = new Set([compHit.id]);
          host.onInputChanged?.(compHit);
          host.syncSelectionUI();
          return;
        }
      } else if (compHit.type === 'NUM_STEPPER') {
        if (handleStepperClick(compHit, wPos, e.shiftKey)) {
          state.selectedIds = new Set([compHit.id]);
          host.onInputChanged?.(compHit);
          host.syncSelectionUI();
          return;
        }
      }

      if (e.shiftKey) {
        if (state.selectedIds.has(compHit.id)) state.selectedIds.delete(compHit.id);
        else state.selectedIds.add(compHit.id);
      } else if (!state.selectedIds.has(compHit.id)) {
        state.selectedIds = new Set([compHit.id]);
      }
      state.selectedWireId = null;

      state.mode = 'DRAGGING_COMP';
      state.dragMoved = false;
      state.dragCommitted = e.pointerType !== 'touch';
      state.dragInitialPositions.clear();
      for (const id of state.selectedIds) {
        const c = state.components.find(x => x.id === id);
        if (c) state.dragInitialPositions.set(id, { x: c.x, y: c.y });
      }
      if (e.pointerType === 'touch' && !state.activePressId) {
        longPressTimer = setTimeout(() => {
          if (activePointers.size === 1 && !state.dragMoved) {
            state.mode = 'IDLE';
            host.showContextMenu(e.clientX, e.clientY, wPos);
          }
        }, 520);
      }
      host.syncSelectionUI();
      host.markDirty(200);
      return;
    }

    const wireHit = host.hitTestWire(wPos, wireRadius);
    if (wireHit) {
      state.selectedIds.clear();
      state.selectedWireId = wireHit.id;
      if (e.pointerType === 'touch') {
        longPressTimer = setTimeout(() => {
          if (activePointers.size === 1) {
            host.showContextMenu(e.clientX, e.clientY, wPos);
          }
        }, 520);
      }
      host.syncSelectionUI();
      host.markDirty(200);
      return;
    }

    if (!e.shiftKey) {
      state.selectedIds.clear();
      state.selectedWireId = null;
      host.syncSelectionUI();
    }
    state.mode = 'MARQUEE';
    state.marqueeRect = { x: wPos.x, y: wPos.y, w: 0, h: 0 };
    if (e.pointerType === 'touch') {
      longPressTimer = setTimeout(() => {
        if (activePointers.size === 1 && (!state.marqueeRect || (state.marqueeRect.w < 8 && state.marqueeRect.h < 8))) {
          state.mode = 'IDLE';
          state.marqueeRect = null;
          host.showContextMenu(e.clientX, e.clientY, wPos);
        }
      }, 520);
    }
  });

  on(window, 'pointermove', (e: PointerEvent) => {
    const rect = getCanvasRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const wPos = host.screenToWorld(sx, sy);

    if (activePointers.has(e.pointerId)) {
      activePointers.set(e.pointerId, { sx, sy });
      if (activePointers.size === 2 && prevPinchDist !== null && prevPinchMid) {
        const pts = [...activePointers.values()];
        const dist = Math.hypot(pts[1].sx - pts[0].sx, pts[1].sy - pts[0].sy);
        const mid = { sx: (pts[0].sx + pts[1].sx) / 2, sy: (pts[0].sy + pts[1].sy) / 2 };
        state.view.x += mid.sx - prevPinchMid.sx;
        state.view.y += mid.sy - prevPinchMid.sy;
        if (prevPinchDist > 10 && dist > 10) {
          applyZoomAtScreen(mid.sx, mid.sy, dist / prevPinchDist);
        }
        prevPinchDist = dist;
        prevPinchMid = mid;
        return;
      }
    }

    if (Math.hypot(sx - state.dragStartScreen.x, sy - state.dragStartScreen.y) > 8) {
      clearLongPress();
    }

    state.mouseScreen = { x: sx, y: sy };
    state.mouseWorld = wPos;
    host.updateCoordsUI(wPos.x, wPos.y);

    if (state.activeSliderId) {
      const sc = state.components.find(c => c.id === state.activeSliderId);
      if (sc) {
        handleSliderInput(sc, wPos, false);
        return;
      }
    }

    if (state.mode === 'PANNING') {
      state.view.x += sx - state.dragStartScreen.x;
      state.view.y += sy - state.dragStartScreen.y;
      state.dragStartScreen = { x: sx, y: sy };
      host.markDirty(150);
      return;
    }

    if (state.mode === 'DRAGGING_WIRE_HANDLE' && state.dragWireHandle) {
      const w = state.wires.find(x => x.id === state.dragWireHandle!.wireId);
      if (w) {
        const delta =
          state.dragWireHandle.axis === 'x'
            ? wPos.x - state.dragStartWorld.x
            : wPos.y - state.dragStartWorld.y;
        let raw = state.dragWireHandle.startOffset + delta;
        if (!e.shiftKey) raw = Math.round(raw / 5) * 5;
        raw = Math.max(-360, Math.min(360, raw));
        if (raw !== (w.curveOffset || 0)) state.wireDragMoved = true;
        w.curveOffset = raw;
        host.markDirty(150);
      }
      return;
    }

    if (state.mode === 'DRAGGING_COMP') {
      if (!state.dragCommitted) {
        const scrDist = Math.hypot(sx - state.dragStartScreen.x, sy - state.dragStartScreen.y);
        if (scrDist < (e.pointerType === 'touch' ? 8 : 2)) return;
        state.dragCommitted = true;
      }
      const dx = wPos.x - state.dragStartWorld.x;
      const dy = wPos.y - state.dragStartWorld.y;
      state.snapGuides = [];
      let alignDx = 0;
      let alignDy = 0;
      if (state.dragInitialPositions.size === 1) {
        const [[leadId, initPos]] = [...state.dragInitialPositions.entries()];
        const snapV = (v: number) => (settings.snap ? Math.round(v / 10) * 10 : Math.round(v));
        const cx = snapV(initPos.x + dx);
        const cy = snapV(initPos.y + dy);
        let bestX = 7;
        let bestY = 7;
        let gx: number | null = null;
        let gy: number | null = null;
        for (const other of state.components) {
          if (other.id === leadId) continue;
          const ddx = Math.abs(other.x - cx);
          if (ddx < bestX) {
            bestX = ddx;
            alignDx = other.x - cx;
            gx = other.x;
          }
          const ddy = Math.abs(other.y - cy);
          if (ddy < bestY) {
            bestY = ddy;
            alignDy = other.y - cy;
            gy = other.y;
          }
        }
        if (gx !== null) state.snapGuides.push({ axis: 'x', pos: gx });
        if (gy !== null) state.snapGuides.push({ axis: 'y', pos: gy });
      }

      for (const [id, initPos] of state.dragInitialPositions.entries()) {
        const c = state.components.find(x => x.id === id);
        if (c) {
          const snapV = (v: number) => (settings.snap ? Math.round(v / 10) * 10 : Math.round(v));
          const nx = snapV(initPos.x + dx) + alignDx;
          const ny = snapV(initPos.y + dy) + alignDy;
          if (nx !== c.x || ny !== c.y) state.dragMoved = true;
          c.x = nx;
          c.y = ny;
        }
      }
      host.markDirty(150);
      return;
    }

    if (state.mode === 'MARQUEE') {
      state.marqueeRect = {
        x: Math.min(state.dragStartWorld.x, wPos.x),
        y: Math.min(state.dragStartWorld.y, wPos.y),
        w: Math.abs(wPos.x - state.dragStartWorld.x),
        h: Math.abs(wPos.y - state.dragStartWorld.y)
      };
      host.markDirty(150);
      return;
    }

    if (state.mode === 'WIRING') {
      const isTouchInput = e.pointerType === 'touch' || state.touchTool === 'wire' || state.wireLocked;
      state.snapPin = host.findCompatibleSnapPin(wPos, (isTouchInput ? 28 : 18) / state.view.zoom);
      host.markDirty(150);
      return;
    }

    state.hoveredPin = host.hitTestPin(wPos, 11 / state.view.zoom);
    if (state.hoveredPin) {
      state.hoveredWire = null;
    } else {
      const nowMove = performance.now();
      if (nowMove - lastWireHitAt >= 35) {
        lastWireHitAt = nowMove;
        state.hoveredWire = host.hitTestWire(wPos, 8 / state.view.zoom);
      }
    }
    if (state.probeMode) host.updateProbeHUD();
  });

  on(window, 'pointerup', (e: PointerEvent) => {
    clearLongPress();
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      prevPinchDist = null;
      prevPinchMid = null;
    }

    if (state.activeSliderId) {
      state.activeSliderId = null;
      host.saveHistorySnapshot();
      host.syncSelectionUI();
    }

    if (state.activePressId) {
      const btnComp = state.components.find(c => c.id === state.activePressId);
      if (btnComp && btnComp.type === 'BUTTON') {
        btnComp.internalState.value = 0;
        soundFX.playClick(false);
        host.evaluateDeterministic();
        host.onInputChanged?.(btnComp);
      }
      state.activePressId = null;
    }

    if (state.activeKeypadId) {
      const kp = state.components.find(c => c.id === state.activeKeypadId);
      if (kp) {
        kp.internalState.keypadDown = 0;
        host.evaluateDeterministic();
        host.onInputChanged?.(kp);
      }
      state.activeKeypadId = null;
    }

    if (state.activeGamepadId) {
      const gp = state.components.find(c => c.id === state.activeGamepadId);
      if (gp) {
        gp.internalState.gamepadBits = 0;
        host.evaluateDeterministic();
        host.onInputChanged?.(gp);
      }
      state.activeGamepadId = null;
    }

    if (state.mode === 'WIRING' && state.wiringFrom) {
      const rect = getCanvasRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      if (state.snapPin) {
        completeWireToPin(state.snapPin);
      } else if (
        state.wireLocked &&
        Math.hypot(sx - state.dragStartScreen.x, sy - state.dragStartScreen.y) < 12
      ) {
        // Keep sticky tap-to-wire open for the second pin tap!
        host.markDirty(150);
        return;
      }
    } else if (state.mode === 'DRAGGING_WIRE_HANDLE') {
      state.dragWireHandle = null;
      if (state.wireDragMoved) {
        host.saveHistorySnapshot();
        host.syncSelectionUI();
      }
    } else if (state.mode === 'DRAGGING_COMP') {
      if (state.dragMoved) {
        host.saveHistorySnapshot();
        host.syncSelectionUI();
      }
    } else if (state.mode === 'MARQUEE' && state.marqueeRect) {
      const r = state.marqueeRect;
      if (r.w > 4 || r.h > 4) {
        for (const c of state.components) {
          if (c.x >= r.x && c.x <= r.x + r.w && c.y >= r.y && c.y <= r.y + r.h) {
            state.selectedIds.add(c.id);
          }
        }
        host.syncSelectionUI();
      }
    }

    state.mode = 'IDLE';
    state.snapGuides = [];
    if (state.wiringFrom || state.wireLocked) {
      state.wiringFrom = null;
      state.wireLocked = false;
      host.onTouchToolChange?.();
    } else {
      state.wiringFrom = null;
      state.wireLocked = false;
    }
    state.snapPin = null;
    state.marqueeRect = null;
    mainCanvas.style.cursor = state.spacePressed ? 'grab' : state.touchTool === 'pan' ? 'grab' : 'default';
    host.markDirty(200);
  });

  on(window, 'pointercancel', (e: PointerEvent) => {
    clearLongPress();
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      prevPinchDist = null;
      prevPinchMid = null;
    }
    if (state.activePressId) {
      const btnComp = state.components.find(c => c.id === state.activePressId);
      if (btnComp && btnComp.type === 'BUTTON') {
        btnComp.internalState.value = 0;
        host.evaluateDeterministic();
        host.onInputChanged?.(btnComp);
      }
      state.activePressId = null;
    }
    if (state.activeKeypadId) {
      const kp = state.components.find(c => c.id === state.activeKeypadId);
      if (kp) {
        kp.internalState.keypadDown = 0;
        host.evaluateDeterministic();
        host.onInputChanged?.(kp);
      }
      state.activeKeypadId = null;
    }
    state.mode = 'IDLE';
    state.wiringFrom = null;
    state.wireLocked = false;
    state.snapPin = null;
    state.marqueeRect = null;
    host.onTouchToolChange?.();
    host.markDirty(150);
  });

  on(mainCanvas, 'wheel', () => host.markInteraction(), { passive: true, capture: true });

  on(
    mainCanvas,
    'wheel',
    (e: WheelEvent) => {
      e.preventDefault();
      const rect = getCanvasRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const now = performance.now();

      let shouldZoom = false;
      if (settings.navigationMode === 'mouse') {
        shouldZoom = true;
      } else if (settings.navigationMode === 'trackpad') {
        shouldZoom = e.ctrlKey || e.metaKey;
      } else {
        if (e.ctrlKey || e.metaKey) {
          shouldZoom = true;
        } else {
          const looksTrackpad =
            Math.abs(e.deltaX) > 0 ||
            !Number.isInteger(e.deltaY) ||
            (e.deltaMode === 0 && Math.abs(e.deltaY) < 48);
          if (looksTrackpad) recentTrackpadAt = now;
          shouldZoom = !looksTrackpad && now - recentTrackpadAt > 500;
        }
      }

      if (shouldZoom) {
        const clampedY = Math.max(-120, Math.min(120, e.deltaY));
        const speed = e.ctrlKey || e.metaKey ? 0.0045 : 0.0016;
        applyZoomAtScreen(sx, sy, Math.exp(-clampedY * speed));
      } else {
        const scale = e.deltaMode === 1 ? 24 : 1;
        state.view.x -= e.deltaX * scale;
        state.view.y -= e.deltaY * scale;
        state.view.targetX = null;
        host.markDirty(150);
      }
    },
    { passive: false }
  );

  let gestureLastScale = 1;
  on(mainCanvas, 'gesturestart', (e: Event) => {
    e.preventDefault();
    gestureLastScale = 1;
  });
  on(mainCanvas, 'gesturechange', (e: Event & { scale?: number; clientX?: number; clientY?: number }) => {
    e.preventDefault();
    if (typeof e.scale === 'number' && gestureLastScale > 0) {
      const rect = getCanvasRect();
      applyZoomAtScreen(
        (e.clientX || rect.left + rect.width / 2) - rect.left,
        (e.clientY || rect.top + rect.height / 2) - rect.top,
        e.scale / gestureLastScale
      );
      gestureLastScale = e.scale;
    }
  });

  on(mainCanvas, 'dblclick', (e: MouseEvent) => {
    const rect = getCanvasRect();
    const wPos = host.screenToWorld(e.clientX - rect.left, e.clientY - rect.top);
    const compHit = host.hitTestComponent(wPos);
    if (compHit) {
      if (compHit.type === 'CUSTOM_IC') {
        host.onEnterCustomIC?.(compHit);
        return;
      }
      if (settings.dblclickEdit && !INTERACTIVE_SKIP_DBLCLICK.has(compHit.type)) {
        host.openInlineEditor(compHit);
      }
      return;
    }
    const wireHit = host.hitTestWire(wPos, 9 / state.view.zoom);
    if (wireHit) {
      wireHit.curveOffset = 0;
      wireHit.waypoints = undefined;
      host.saveHistorySnapshot();
      host.syncSelectionUI();
      host.markDirty(200);
      host.showToast('Trazado del cable reiniciado');
    }
  });

  on(mainCanvas, 'contextmenu', (e: MouseEvent) => {
    e.preventDefault();
    const rect = getCanvasRect();
    host.showContextMenu(e.clientX, e.clientY, host.screenToWorld(e.clientX - rect.left, e.clientY - rect.top));
  });

  if (host.inlineInput) {
    on(host.inlineInput, 'keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        host.commitInlineEditor(true);
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        host.commitInlineEditor(false);
      }
    });
    on(host.inlineInput, 'blur', () => host.commitInlineEditor(true));
  }

  on(minimapCanvas, 'pointerdown', (e: PointerEvent) => {
    if (state.components.length === 0) return;
    const rect = minimapCanvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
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
    const scale = Math.min((minimapCanvas.width - 12) / cw, (minimapCanvas.height - 12) / ch);
    const ox = (minimapCanvas.width - cw * scale) / 2 - minX * scale;
    const oy = (minimapCanvas.height - ch * scale) / 2 - minY * scale;
    const wx = (mx - ox) / scale;
    const wy = (my - oy) / scale;
    const wrapRect = getWrapRect();
    state.view.targetX = wrapRect.width / 2 - wx * state.view.zoom;
    state.view.targetY = wrapRect.height / 2 - wy * state.view.zoom;
    state.view.targetZoom = state.view.zoom;
    host.markDirty(350);
  });

  const gamepadKeyMap: Record<string, number> = {
    w: 1,
    arrowup: 1,
    s: 2,
    arrowdown: 2,
    a: 4,
    arrowleft: 4,
    d: 8,
    arrowright: 8,
    enter: 16,
    j: 16,
    e: 16
  };

  on(window, 'keydown', (e: KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      host.openCommandPalette();
      return;
    }

    if (e.key === 'Escape') {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '') && document.activeElement?.id !== 'inline-edit-input') {
        (document.activeElement as HTMLElement).blur();
      }
      host.hideContextMenu();
      if (host.hasOpenModal()) {
        host.closeAllModals();
        return;
      }
      if (state.mode === 'WIRING') {
        state.mode = 'IDLE';
        state.wiringFrom = null;
        state.snapPin = null;
      }
      return;
    }

    if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '')) return;
    if (host.hasOpenModal()) return;

    const kbChips = state.components.filter(c => c.type === 'KEYBOARD_ASCII');
    if (kbChips.length > 0 && e.key.length === 1 && !mod) {
      e.preventDefault();
      const code = e.key.charCodeAt(0) & 0xff;
      kbChips.forEach(kb => {
        kb.internalState.lastKeyAscii = code;
        kb.internalState.keyReady = 1;
      });
      host.evaluateDeterministic();
      host.markDirty(150);
      return;
    }

    const gpChips = state.components.filter(c => c.type === 'GAMEPAD');
    const kLow = e.key.toLowerCase();
    if (gpChips.length > 0 && !mod && gamepadKeyMap[kLow]) {
      const allowArrow = state.selectedIds.size === 0 || !e.key.startsWith('Arrow');
      if (allowArrow) {
        e.preventDefault();
        gpChips.forEach(gp => {
          gp.internalState.gamepadBits = (gp.internalState.gamepadBits || 0) | gamepadKeyMap[kLow];
        });
        host.evaluateDeterministic();
        host.markDirty(150);
        return;
      }
    }

    if (mod && kLow === 's') {
      e.preventDefault();
      host.openExportModal('lspro');
      return;
    }
    if (mod && kLow === 'c') {
      e.preventDefault();
      host.copySelection(false);
      return;
    }
    if (mod && kLow === 'x') {
      e.preventDefault();
      host.copySelection(true);
      return;
    }
    if (mod && kLow === 'v') {
      e.preventDefault();
      host.pasteClipboard();
      return;
    }
    if (e.key.startsWith('Arrow') && !mod) {
      e.preventDefault();
      const step = e.shiftKey ? 50 : 10;
      host.nudgeSelection(
        e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0,
        e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0
      );
      return;
    }
    if (e.key === 'F2') {
      const c = state.components.find(x => state.selectedIds.has(x.id));
      if (c) {
        e.preventDefault();
        host.openInlineEditor(c);
      }
      return;
    }
    if (!mod && !e.altKey && kLow === 'o') {
      host.autoTidy();
      return;
    }
    if (e.key === '?') {
      host.openShortcutsModal();
      return;
    }
    if (!mod && !e.altKey && kLow === 'r') {
      host.rotateSelection(e.shiftKey ? -1 : 1);
      return;
    }
    if (!mod && !e.altKey && kLow === 'h') {
      host.flipSelection();
      return;
    }
    if (!mod && !e.altKey && kLow === 'b') {
      host.toggleLibraryHidden();
      return;
    }
    if (mod && kLow === 'z') {
      e.preventDefault();
      if (e.shiftKey) host.redo();
      else host.undo();
      return;
    }
    if (mod && kLow === 'y') {
      e.preventDefault();
      host.redo();
      return;
    }
    if (mod && kLow === 'd') {
      e.preventDefault();
      host.duplicateSelection();
      return;
    }
    if (mod && kLow === 'g') {
      e.preventDefault();
      if (e.shiftKey) host.ungroupSelection();
      else host.groupSelection();
      return;
    }
    if (mod && kLow === 'a') {
      e.preventDefault();
      state.selectedIds = new Set(state.components.map(c => c.id));
      host.syncSelectionUI();
      host.markDirty(200);
      return;
    }
    if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      host.deleteSelection();
      return;
    }
    if (kLow === 'f' && !mod && !e.altKey) {
      if (e.shiftKey) {
        host.zoomToSelection();
        return;
      }
      host.centerAndFitView();
      return;
    }
    if (kLow === 'p' && !mod && !e.altKey) {
      host.toggleProbeMode();
      return;
    }
    if (e.code === 'Space') {
      e.preventDefault();
      if (!state.spacePressed) {
        state.spacePressed = true;
        state.spaceDidPan = false;
        mainCanvas.style.cursor = 'grab';
      }
    }
  });

  on(window, 'keyup', (e: KeyboardEvent) => {
    const kLow = e.key.toLowerCase();
    const gpChips = state.components.filter(c => c.type === 'GAMEPAD');
    if (gpChips.length > 0) {
      const mask = gamepadKeyMap[kLow] || 0;
      if (mask) {
        gpChips.forEach(gp => {
          gp.internalState.gamepadBits = (gp.internalState.gamepadBits || 0) & ~mask;
        });
        host.evaluateDeterministic();
      }
    }

    if (e.code === 'Space') {
      if (!['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName || '')) e.preventDefault();
      const toggle = state.spacePressed && !state.spaceDidPan;
      state.spacePressed = false;
      state.spaceDidPan = false;
      mainCanvas.style.cursor = 'default';
      if (toggle) host.toggleSim();
    }
  });

  return {
    dispose: () => cleanups.forEach(fn => fn()),
    applyZoomAtScreen
  };
}

// Keep unused catalog imports tidy
void pinWX;
void pinWY;
