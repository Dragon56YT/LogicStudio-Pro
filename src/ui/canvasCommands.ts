import { cloneCleanSubNetlist, createComponent, pinWX, pinWY } from '../engine/catalog';
import {
  CustomICDef,
  LogicComponent,
  Wire,
  deserializeCircuitData,
  genId,
  serializeCircuitData
} from '../engine/types';
import { GROUP_COLORS } from './studioHelpers';

export interface CanvasCommandContext {
  getComponents: () => LogicComponent[];
  setComponents: (c: LogicComponent[]) => void;
  getWires: () => Wire[];
  setWires: (w: Wire[]) => void;
  getCustomICs: () => CustomICDef[];
  getSelectedIds: () => Set<string>;
  setSelectedIds: (s: Set<string>) => void;
  getSelectedWireId: () => string | null;
  setSelectedWireId: (id: string | null) => void;
  noSpawnAnim: () => boolean;
  onCircuitMutated: (opts?: { evaluate?: boolean; saveHistory?: boolean; dirtyMs?: number }) => void;
  onVisualChangeOnly: (opts?: { saveHistory?: boolean; dirtyMs?: number }) => void;
  playClick: (high: boolean) => void;
  playPop: (freq: number) => void;
  spawnSparks: (x: number, y: number) => void;
  showToast: (msg: string, type?: 'info' | 'warn') => void;
}

export function spawnClonesCmd(
  ctx: CanvasCommandContext,
  srcComps: LogicComponent[],
  srcWires: Wire[],
  offset: number
): void {
  const idMap = new Map<string, string>();
  const groupIdMap = new Map<string, string>();
  const newComps: LogicComponent[] = [];
  const customICs = ctx.getCustomICs();
  const noAnim = ctx.noSpawnAnim();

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
    clone.spawnScale = noAnim ? 1 : 0.2;
    clone.spawnVel = noAnim ? 0 : 8.5;
    if (clone.type === 'CUSTOM_IC') {
      const def = customICs.find(d => d.id === clone.icDefId) || clone.icSnapshot;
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

  ctx.setComponents([...ctx.getComponents(), ...newComps]);
  ctx.setWires([...ctx.getWires(), ...newWires]);
  ctx.setSelectedIds(new Set(newComps.map(c => c.id)));
  ctx.setSelectedWireId(null);
  ctx.playPop(720);
  ctx.onCircuitMutated({ evaluate: true, saveHistory: true, dirtyMs: 300 });
}

export function deleteSelectionCmd(ctx: CanvasCommandContext): void {
  const selectedWireId = ctx.getSelectedWireId();
  if (selectedWireId) {
    ctx.setWires(ctx.getWires().filter(w => w.id !== selectedWireId));
    ctx.setSelectedWireId(null);
    ctx.playClick(false);
    ctx.onCircuitMutated({ evaluate: true, saveHistory: true, dirtyMs: 250 });
    return;
  }

  const selectedIds = ctx.getSelectedIds();
  if (selectedIds.size > 0) {
    const comps = ctx.getComponents();
    for (const id of selectedIds) {
      const c = comps.find(x => x.id === id);
      if (c) ctx.spawnSparks(c.x, c.y);
    }
    ctx.setComponents(comps.filter(c => !selectedIds.has(c.id)));
    ctx.setWires(ctx.getWires().filter(w => !selectedIds.has(w.fromCompId) && !selectedIds.has(w.toCompId)));
    ctx.setSelectedIds(new Set());
    ctx.playClick(false);
    ctx.onCircuitMutated({ evaluate: true, saveHistory: true, dirtyMs: 250 });
  }
}

export function groupSelectionCmd(
  ctx: CanvasCommandContext,
  customName: string | undefined,
  messages: { needTwo: string; created: (name: string, count: number) => string; modulePrefix: string }
): void {
  const selectedIds = ctx.getSelectedIds();
  const comps = ctx.getComponents().filter(c => selectedIds.has(c.id));
  if (comps.length < 2) {
    ctx.showToast(messages.needTwo, 'warn');
    return;
  }
  const existingGroups = new Set(ctx.getComponents().map(c => c.groupId).filter(Boolean));
  const gid = genId('grp');
  const gname = (customName || `${messages.modulePrefix} ${existingGroups.size + 1}`).trim();
  const gcolor = GROUP_COLORS[existingGroups.size % GROUP_COLORS.length];
  comps.forEach(c => {
    c.groupId = gid;
    c.groupName = gname;
    c.groupColor = gcolor;
  });
  ctx.playPop(820);
  ctx.onVisualChangeOnly({ saveHistory: true, dirtyMs: 250 });
  ctx.showToast(messages.created(gname, comps.length));
}

export function ungroupSelectionCmd(
  ctx: CanvasCommandContext,
  messages: { noneInGroup: string; removed: (count: number) => string }
): void {
  const selectedIds = ctx.getSelectedIds();
  const comps = ctx.getComponents().filter(c => selectedIds.has(c.id) && c.groupId);
  if (comps.length === 0) {
    ctx.showToast(messages.noneInGroup, 'warn');
    return;
  }
  comps.forEach(c => {
    delete c.groupId;
    delete c.groupName;
    delete c.groupColor;
  });
  ctx.playClick(false);
  ctx.onVisualChangeOnly({ saveHistory: true, dirtyMs: 250 });
  ctx.showToast(messages.removed(comps.length));
}

export function rotateSelectionCmd(ctx: CanvasCommandContext, dir = 1): void {
  const selectedIds = ctx.getSelectedIds();
  const cs = ctx.getComponents().filter(c => selectedIds.has(c.id) && c.type !== 'LABEL');
  if (!cs.length) return;
  cs.forEach(c => {
    c.rot = (((c.rot || 0) + dir) % 4 + 4) % 4;
  });
  ctx.playClick(true);
  ctx.onVisualChangeOnly({ saveHistory: true, dirtyMs: 250 });
}

export function flipSelectionCmd(ctx: CanvasCommandContext): void {
  const selectedIds = ctx.getSelectedIds();
  const cs = ctx.getComponents().filter(c => selectedIds.has(c.id) && c.type !== 'LABEL');
  if (!cs.length) return;
  cs.forEach(c => {
    c.flip = !c.flip;
  });
  ctx.playClick(true);
  ctx.onVisualChangeOnly({ saveHistory: true, dirtyMs: 250 });
}

export function alignSelectionCmd(
  ctx: CanvasCommandContext,
  mode: string,
  needThreeMsg: string
): void {
  const selectedIds = ctx.getSelectedIds();
  const cs = ctx.getComponents().filter(c => selectedIds.has(c.id));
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
      ctx.showToast(needThreeMsg, 'warn');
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
  ctx.playPop(640);
  ctx.onVisualChangeOnly({ saveHistory: true, dirtyMs: 250 });
}

export function disconnectPinWiresCmd(
  ctx: CanvasCommandContext,
  compId: string,
  pinId: string,
  toastMsg: string
): void {
  const wires = ctx.getWires();
  const next = wires.filter(
    w => !((w.fromCompId === compId && w.fromPinId === pinId) || (w.toCompId === compId && w.toPinId === pinId))
  );
  if (next.length !== wires.length) {
    ctx.setWires(next);
    ctx.onCircuitMutated({ evaluate: true, saveHistory: true, dirtyMs: 250 });
    ctx.showToast(toastMsg);
  }
}

export function cleanOrphanWiresCmd(
  ctx: CanvasCommandContext,
  messages: { removed: (count: number) => string; none: string }
): void {
  const comps = ctx.getComponents();
  const compMap = new Map(comps.map(c => [c.id, c]));
  const wires = ctx.getWires();
  const next = wires.filter(w => {
    const cf = compMap.get(w.fromCompId);
    const ct = compMap.get(w.toCompId);
    if (!cf || !ct) return false;
    return cf.pins.some(p => p.id === w.fromPinId) && ct.pins.some(p => p.id === w.toPinId);
  });
  const removed = wires.length - next.length;
  if (removed > 0) {
    ctx.setWires(next);
    ctx.onCircuitMutated({ evaluate: true, saveHistory: true, dirtyMs: 250 });
    ctx.showToast(messages.removed(removed));
  } else {
    ctx.showToast(messages.none);
  }
}

export function convertWireToTunnelCmd(
  ctx: CanvasCommandContext,
  wireId: string,
  createdMsg: (tag: string) => string
): void {
  const comps = ctx.getComponents();
  const wires = ctx.getWires();
  const w = wires.find(x => x.id === wireId);
  if (!w) return;
  const cFrom = comps.find(c => c.id === w.fromCompId);
  const cTo = comps.find(c => c.id === w.toCompId);
  const pFrom = cFrom?.pins.find(p => p.id === w.fromPinId);
  const pTo = cTo?.pins.find(p => p.id === w.toPinId);
  if (!cFrom || !cTo || !pFrom || !pTo) return;
  const bits = Math.max(1, Math.min(64, pFrom.width || pTo.width || w.width || 1));
  const baseTag = (cFrom.label || pFrom.label || 'NET').replace(/[^A-Za-z0-9_]/g, '_').toUpperCase().slice(0, 10) || 'NET';
  let tag = baseTag;
  let seq = 1;
  while (comps.some(c => c.type === 'TUNNEL' && c.tunnelTag === tag)) {
    tag = `${baseTag}_${seq++}`;
  }

  const sx = pinWX(cFrom, pFrom);
  const sy = pinWY(cFrom, pFrom);
  const tx = createComponent('TUNNEL', sx + 70, sy, { bits, tunnelDir: 'out', tunnelTag: tag });

  const dx = pinWX(cTo, pTo);
  const dy = pinWY(cTo, pTo);
  const rx = createComponent('TUNNEL', dx - 70, dy, { bits, tunnelDir: 'in', tunnelTag: tag });

  ctx.setComponents([...comps, tx, rx]);
  ctx.setWires([
    ...wires.filter(x => x.id !== w.id),
    { id: genId('w'), fromCompId: cFrom.id, fromPinId: pFrom.id, toCompId: tx.id, toPinId: 'in0', signal: 0, width: bits },
    { id: genId('w'), fromCompId: rx.id, fromPinId: 'out', toCompId: cTo.id, toPinId: pTo.id, signal: 0, width: bits }
  ]);
  ctx.setSelectedWireId(null);
  ctx.setSelectedIds(new Set([tx.id, rx.id]));
  ctx.playPop(760);
  ctx.onCircuitMutated({ evaluate: true, saveHistory: true, dirtyMs: 250 });
  ctx.showToast(createdMsg(tag));
}

export function convertLongWiresToTunnelsCmd(
  ctx: CanvasCommandContext,
  minDist: number,
  onlySelection: boolean,
  messages: { none: string; converted: (count: number) => string }
): void {
  const comps = [...ctx.getComponents()];
  let wires = [...ctx.getWires()];
  const selectedIds = ctx.getSelectedIds();

  const longWires = wires.filter(w => {
    if (onlySelection && !selectedIds.has(w.fromCompId) && !selectedIds.has(w.toCompId)) return false;
    const cFrom = comps.find(c => c.id === w.fromCompId);
    const cTo = comps.find(c => c.id === w.toCompId);
    const pFrom = cFrom?.pins.find(p => p.id === w.fromPinId);
    const pTo = cTo?.pins.find(p => p.id === w.toPinId);
    if (!cFrom || !cTo || !pFrom || !pTo) return false;
    if (cFrom.type === 'TUNNEL' || cTo.type === 'TUNNEL') return false;
    if (onlySelection) return true;
    return Math.hypot(pinWX(cTo, pTo) - pinWX(cFrom, pFrom), pinWY(cTo, pTo) - pinWY(cFrom, pFrom)) >= minDist;
  });

  if (longWires.length === 0) {
    ctx.showToast(messages.none, 'warn');
    return;
  }

  const txByNet = new Map<string, LogicComponent>();
  let converted = 0;
  for (const w of longWires) {
    const cFrom = comps.find(c => c.id === w.fromCompId);
    const cTo = comps.find(c => c.id === w.toCompId);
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
      while (comps.some(c => c.type === 'TUNNEL' && c.tunnelTag === tag)) {
        tag = `${baseTag}_${seq++}`;
      }
      tx = createComponent('TUNNEL', pinWX(cFrom, pFrom) + 70, pinWY(cFrom, pFrom), { bits, tunnelDir: 'out', tunnelTag: tag });
      comps.push(tx);
      wires.push({ id: genId('w'), fromCompId: cFrom.id, fromPinId: pFrom.id, toCompId: tx.id, toPinId: 'in0', signal: 0, width: bits });
      txByNet.set(netKey, tx);
    }
    const rx = createComponent('TUNNEL', pinWX(cTo, pTo) - 70, pinWY(cTo, pTo), { bits, tunnelDir: 'in', tunnelTag: tx.tunnelTag });
    comps.push(rx);
    wires = wires.filter(x => x.id !== w.id);
    wires.push({ id: genId('w'), fromCompId: rx.id, fromPinId: 'out', toCompId: cTo.id, toPinId: pTo.id, signal: 0, width: bits });
    converted++;
  }

  ctx.setComponents(comps);
  ctx.setWires(wires);
  ctx.setSelectedIds(new Set());
  ctx.setSelectedWireId(null);
  ctx.playPop(820);
  ctx.onCircuitMutated({ evaluate: true, saveHistory: true, dirtyMs: 300 });
  ctx.showToast(messages.converted(converted));
}
