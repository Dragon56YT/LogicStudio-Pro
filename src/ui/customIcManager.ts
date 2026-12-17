import { cloneCleanSubNetlist, syncComponentPins } from '../engine/catalog';
import {
  CustomICDef,
  LogicComponent,
  Wire,
  deserializeCircuitData,
  genId,
  serializeCircuitData
} from '../engine/types';
import type { StorageAdapter } from './projectManager';

export const CUSTOM_ICS_KEY = 'logicstudio_pro_v1_custom_ics';

export interface SubcircuitEditFrame {
  icId: string;
  icName: string;
  parentComponents: LogicComponent[];
  parentWires: Wire[];
  parentPresetId: string;
  parentSelectedIds: string[];
  parentSelectedWireId: string | null;
  parentView: { x: number; y: number; zoom: number };
  originCompId?: string;
}

export interface EditingIcSummary {
  icId: string;
  name: string;
  depth: number;
}

function getDefaultStorage(): StorageAdapter {
  return {
    getItem: key => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: key => localStorage.removeItem(key)
  };
}

export function loadGlobalCustomICs(storage?: StorageAdapter): {
  customICs: CustomICDef[];
  corruptionRecovered: boolean;
} {
  const st = storage || getDefaultStorage();
  try {
    const raw = st.getItem(CUSTOM_ICS_KEY);
    if (!raw) return { customICs: [], corruptionRecovered: false };
    const parsed = deserializeCircuitData<unknown>(raw);
    if (!Array.isArray(parsed)) return { customICs: [], corruptionRecovered: true };
    const valid = parsed.filter(
      (ic): ic is CustomICDef =>
        Boolean(
          ic &&
            typeof ic === 'object' &&
            typeof (ic as CustomICDef).id === 'string' &&
            typeof (ic as CustomICDef).name === 'string' &&
            Array.isArray((ic as CustomICDef).inputs) &&
            Array.isArray((ic as CustomICDef).outputs) &&
            (ic as CustomICDef).netlist &&
            Array.isArray((ic as CustomICDef).netlist.components) &&
            Array.isArray((ic as CustomICDef).netlist.wires)
        )
    );
    return { customICs: valid, corruptionRecovered: valid.length !== parsed.length };
  } catch {
    return { customICs: [], corruptionRecovered: true };
  }
}

export function saveGlobalCustomICs(
  customICs: CustomICDef[],
  storage?: StorageAdapter
): { ok: boolean } {
  const st = storage || getDefaultStorage();
  try {
    st.setItem(CUSTOM_ICS_KEY, serializeCircuitData(customICs, true));
    return { ok: true };
  } catch {
    return { ok: false };
  }
}

export function mergeCustomICs(base: CustomICDef[], incoming: CustomICDef[]): CustomICDef[] {
  const byId = new Map<string, CustomICDef>();
  for (const ic of base) {
    byId.set(ic.id, ic);
  }
  for (const ic of incoming) {
    if (ic && typeof ic.id === 'string') {
      byId.set(ic.id, ic);
    }
  }
  return [...byId.values()];
}

export function extractIcPortsFromCircuit(components: LogicComponent[]): {
  inputs: CustomICDef['inputs'];
  outputs: CustomICDef['outputs'];
} {
  const inputs = components
    .filter(c => ['SWITCH', 'BUTTON', 'HIGH', 'LOW', 'CONST_N'].includes(c.type))
    .map((c, i) => ({
      compId: c.id,
      name: (c.label || `I${i}`).trim() || `I${i}`,
      width: c.bits || 1
    }));

  const outputs = components
    .filter(c => ['LED', 'PROBE', 'HEX_DISPLAY_N'].includes(c.type))
    .map((c, i) => ({
      compId: c.id,
      pinId: c.type === 'HEX_DISPLAY_N' ? 'd' : 'in0',
      name: (c.label || `O${i}`).trim() || `O${i}`,
      width: c.bits || 1
    }));

  return { inputs, outputs };
}

export function buildCustomICDefinition(
  rawName: string,
  components: LogicComponent[],
  wires: Wire[],
  existingId?: string
): { ok: true; def: CustomICDef } | { ok: false; reason: 'missing_io' } {
  const name = (rawName || 'CHIP_IC').trim().toUpperCase().slice(0, 14) || 'CHIP_IC';
  const { inputs, outputs } = extractIcPortsFromCircuit(components);
  if (inputs.length === 0 || outputs.length === 0) {
    return { ok: false, reason: 'missing_io' };
  }

  const netCopy = deserializeCircuitData<{ components: LogicComponent[]; wires: Wire[] }>(
    serializeCircuitData({ components, wires }, true)
  );

  return {
    ok: true,
    def: {
      id: existingId || genId('ic'),
      name,
      inputs,
      outputs,
      netlist: netCopy
    }
  };
}

export function resyncIcInstancesInCircuit(
  components: LogicComponent[],
  wires: Wire[],
  updatedDef: CustomICDef,
  allCustomICs: CustomICDef[]
): { components: LogicComponent[]; wires: Wire[]; updatedCount: number } {
  const updatedCompIds = new Set<string>();
  const validPinMap = new Map<string, Set<string>>();
  let updatedCount = 0;

  const defSnapshot = deserializeCircuitData<CustomICDef>(serializeCircuitData(updatedDef, true));

  const nextComponents = components.map(c => {
    if (c.type !== 'CUSTOM_IC') return c;
    const targetId = c.icDefId || c.icSnapshot?.id;
    if (targetId !== updatedDef.id) return c;

    updatedCount += 1;
    updatedCompIds.add(c.id);
    c.icDefId = updatedDef.id;
    c.icSnapshot = deserializeCircuitData<CustomICDef>(serializeCircuitData(defSnapshot, true));
    c.internalState.subState = cloneCleanSubNetlist(updatedDef.netlist);
    syncComponentPins(c, allCustomICs);
    validPinMap.set(c.id, new Set(c.pins.map(p => p.id)));
    return c;
  });

  const nextWires = wires.filter(w => {
    if (updatedCompIds.has(w.fromCompId)) {
      const valid = validPinMap.get(w.fromCompId);
      if (valid && !valid.has(w.fromPinId)) return false;
    }
    if (updatedCompIds.has(w.toCompId)) {
      const valid = validPinMap.get(w.toCompId);
      if (valid && !valid.has(w.toPinId)) return false;
    }
    return true;
  });

  return { components: nextComponents, wires: nextWires, updatedCount };
}

export function enterIcEditSession(
  stack: SubcircuitEditFrame[],
  icDef: CustomICDef,
  parentState: {
    components: LogicComponent[];
    wires: Wire[];
    presetId: string;
    selectedIds: string[];
    selectedWireId: string | null;
    view: { x: number; y: number; zoom: number };
    originCompId?: string;
  }
): {
  nextStack: SubcircuitEditFrame[];
  childComponents: LogicComponent[];
  childWires: Wire[];
} {
  const frame: SubcircuitEditFrame = {
    icId: icDef.id,
    icName: icDef.name,
    parentComponents: parentState.components,
    parentWires: parentState.wires,
    parentPresetId: parentState.presetId,
    parentSelectedIds: [...parentState.selectedIds],
    parentSelectedWireId: parentState.selectedWireId,
    parentView: { ...parentState.view },
    originCompId: parentState.originCompId
  };

  const cloned = cloneCleanSubNetlist(icDef.netlist);
  return {
    nextStack: [...stack, frame],
    childComponents: cloned.components,
    childWires: cloned.wires
  };
}

export function commitIcEditSession(
  stack: SubcircuitEditFrame[],
  editedComponents: LogicComponent[],
  editedWires: Wire[],
  customICs: CustomICDef[]
):
  | {
      ok: false;
      reason: 'empty_stack' | 'missing_io';
    }
  | {
      ok: true;
      nextStack: SubcircuitEditFrame[];
      customICs: CustomICDef[];
      updatedDef: CustomICDef;
      restoredComponents: LogicComponent[];
      restoredWires: Wire[];
      restoredFrame: SubcircuitEditFrame;
      updatedCount: number;
    } {
  if (stack.length === 0) return { ok: false, reason: 'empty_stack' };
  const top = stack[stack.length - 1];
  const currentDef = customICs.find(d => d.id === top.icId);
  const built = buildCustomICDefinition(
    currentDef?.name || top.icName,
    editedComponents,
    editedWires,
    top.icId
  );
  if (!built.ok) return { ok: false, reason: 'missing_io' };

  const updatedDef = built.def;
  const nextCustomICs = customICs.some(d => d.id === updatedDef.id)
    ? customICs.map(d => (d.id === updatedDef.id ? updatedDef : d))
    : [...customICs, updatedDef];

  const remainingStack = stack.slice(0, -1).map(frame => {
    const synced = resyncIcInstancesInCircuit(
      frame.parentComponents,
      frame.parentWires,
      updatedDef,
      nextCustomICs
    );
    return {
      ...frame,
      parentComponents: synced.components,
      parentWires: synced.wires
    };
  });

  const resyncedParent = resyncIcInstancesInCircuit(
    top.parentComponents,
    top.parentWires,
    updatedDef,
    nextCustomICs
  );

  return {
    ok: true,
    nextStack: remainingStack,
    customICs: nextCustomICs,
    updatedDef,
    restoredComponents: resyncedParent.components,
    restoredWires: resyncedParent.wires,
    restoredFrame: top,
    updatedCount: resyncedParent.updatedCount
  };
}
