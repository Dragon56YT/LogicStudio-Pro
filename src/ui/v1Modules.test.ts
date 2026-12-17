import test from 'node:test';
import assert from 'node:assert/strict';
import { createComponent } from '../engine/catalog';
import {
  applyWorkerFrame,
  applyWorkerInputPatch,
  extractWorkerFrame,
  packWorkerGraph,
  unpackWorkerGraph
} from '../engine/simWorkerProtocol';
import { Wire, parseCircuitImport } from '../engine/types';
import {
  I18N_DICTIONARIES,
  detectInitialLanguage,
  t,
  translateCategory,
  translatePresetLabel
} from './i18n';
import {
  PROJECTS_INDEX_KEY,
  ProjectManager,
  StorageAdapter
} from './projectManager';
import {
  buildCustomICDefinition,
  commitIcEditSession,
  enterIcEditSession,
  loadGlobalCustomICs,
  mergeCustomICs,
  saveGlobalCustomICs
} from './customIcManager';
import { computeCanvasDpr, isCompactViewport, isTopbarCompact } from './studioHelpers';

function createMemoryStorage(quotaLimitBytes = Infinity): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: key => (map.has(key) ? map.get(key)! : null),
    setItem: (key, value) => {
      if (value.length > quotaLimitBytes) {
        const err = new Error('Storage quota exceeded');
        err.name = 'QuotaExceededError';
        throw err;
      }
      map.set(key, value);
    },
    removeItem: key => {
      map.delete(key);
    }
  };
}

test('v1.0 i18n: ES and EN dictionaries have identical key coverage and clean interpolation', () => {
  const esKeys = Object.keys(I18N_DICTIONARIES.es).sort();
  const enKeys = Object.keys(I18N_DICTIONARIES.en).sort();
  assert.deepEqual(enKeys, esKeys);

  assert.equal(detectInitialLanguage(null), 'es');
  assert.equal(detectInitialLanguage('en'), 'en');
  assert.equal(detectInitialLanguage('es'), 'es');

  assert.equal(t('en', 'status.comps', { n: 5, s: 's', w: 3 }), '5 comps · 3 wires');
  assert.equal(t('es', 'status.comps', { n: 1, s: '', w: 0 }), '1 comp · 0 cables');
  assert.equal(translateCategory('Puertas Lógicas', 'en'), 'Logic Gates');
  assert.ok(translatePresetLabel('doom_3d', '15. DOOM', 'en').includes('DOOM 3D Raycaster'));
});

test('v1.0 simWorkerProtocol: packs 64-bit BigInt graphs, transfers VGA buffers, and patches inputs', () => {
  const constChip = createComponent('CONST_N', 0, 0, { bits: 64, label: 'K64', noAnim: true });
  constChip.internalState.value = 0xDEAD_BEEF_CAFE_BABEn;

  const vga = createComponent('VGA_SCREEN', 160, 0, { label: 'VGA0', noAnim: true });
  vga.internalState.vgaFront = new Uint8Array(64 * 48);
  vga.internalState.vgaFront[0] = 0xe3;
  vga.internalState.vgaFront[100] = 0x1c;

  const sw = createComponent('SWITCH', -120, 0, { label: 'SW', noAnim: true });
  const keypad = createComponent('DIP_MATRIX_4X4', -120, 120, { label: 'KP', noAnim: true });
  const neo = createComponent('NEOPIXEL_STRIP', 360, 0, { label: 'NEO', noAnim: true });
  neo.internalState.neoColors = [0x112233, 0, 0, 0, 0, 0, 0, 0xFF0000];
  const oscope = createComponent('OSCOPE_XY', 360, 120, { label: 'XY', noAnim: true });
  oscope.internalState.xyPts = [12, 405];

  const w: Wire = { id: 'w_kv', fromCompId: constChip.id, fromPinId: 'out', toCompId: vga.id, toPinId: 'x', signal: 42n, width: 64 };

  const packed = packWorkerGraph([constChip, vga, sw, keypad, neo, oscope], [w], []);
  const unpacked = unpackWorkerGraph(packed);
  assert.equal(unpacked.components[0].internalState.value, 0xDEAD_BEEF_CAFE_BABEn);
  assert.equal(unpacked.wires[0].signal, 42n);

  const patched = applyWorkerInputPatch(unpacked.components, [
    { compId: sw.id, value: 1 },
    { compId: keypad.id, keypadVal: 9, keypadDown: 1 }
  ]);
  assert.equal(patched, true);
  assert.equal(unpacked.components[2].internalState.value, 1);
  assert.equal(unpacked.components[3].internalState.keypadVal, 9);
  assert.equal(unpacked.components[3].internalState.keypadDown, 1);

  const transferables: ArrayBuffer[] = [];
  unpacked.components[1].pinValues.x = 0x1234n;
  const frame = extractWorkerFrame(unpacked.components, unpacked.wires, 7, true, 1.5, 0.25, transferables);
  assert.equal(frame.epoch, 7);
  assert.equal(transferables.length, 1);
  assert.equal(frame.components[1].vgaFront?.[0], 0xe3);

  // Apply frame back into main thread objects
  vga.internalState.vgaFront[0] = 0;
  neo.internalState.neoColors = new Array(8).fill(0);
  oscope.internalState.xyPts = [];
  applyWorkerFrame([constChip, vga, sw, keypad, neo, oscope], [w], frame);
  assert.equal(vga.pinValues.x, 0x1234n);
  assert.equal(vga.internalState.vgaFront[0], 0xe3);
  assert.equal(vga.internalState.vgaFront[100], 0x1c);
  assert.equal(neo.internalState.neoColors[0], 0x112233);
  assert.deepEqual(oscope.internalState.xyPts, [12, 405]);
});

test('v1.0 mobile & performance helpers: compact viewport detection and DPR clamping', () => {
  assert.equal(isCompactViewport(844, 390, false), true);
  assert.equal(isCompactViewport(667, 375, true), true);
  assert.equal(isCompactViewport(390, 844, false), true);
  assert.equal(isCompactViewport(1000, 500, true), true);
  assert.equal(isCompactViewport(1440, 900, false), false);

  assert.equal(isTopbarCompact(844, 390), true);
  assert.equal(isTopbarCompact(1440, 900), false);

  assert.equal(computeCanvasDpr(3, true, false, false), 1);
  assert.equal(computeCanvasDpr(3, false, true, false), 1.25);
  assert.equal(computeCanvasDpr(3, false, false, true), 1.5);
  assert.equal(computeCanvasDpr(3, false, false, false), 2);
});

test('v1.0 ProjectManager: full CRUD, dirty detection, .lspro v1.0 export, corruption recovery & quota guard', () => {
  const storage = createMemoryStorage();
  const pm = new ProjectManager(storage);

  const sw = createComponent('SWITCH', 0, 0, { label: 'A', noAnim: true });
  const led = createComponent('LED', 120, 0, { label: 'Y', noAnim: true });
  const w: Wire = { id: 'w1', fromCompId: sw.id, fromPinId: 'out', toCompId: led.id, toPinId: 'in0', signal: 0 };

  const lbl = createComponent('LABEL', 0, -80, { noteText: 'Etiqueta Demo Largo Texto', noAnim: true });
  const created = pm.createProject('Mi Sumador', { components: [sw, led, lbl], wires: [w], customICs: [] });
  assert.equal(created.ok, true);
  assert.ok(created.project);
  assert.equal(pm.hasUnsavedChanges({ components: [sw, led, lbl], wires: [w], customICs: [] }), false);

  sw.internalState.value = 1;
  assert.equal(pm.hasUnsavedChanges({ components: [sw, led, lbl], wires: [w], customICs: [] }), true);

  const renamed = pm.renameProject(created.project!.id, 'Sumador Final');
  assert.equal(renamed?.name, 'Sumador Final');

  const dup = pm.duplicateProject(created.project!.id, ' (Copia)');
  assert.equal(dup.ok, true);
  assert.equal(pm.listProjects().length, 2);

  const exported = pm.exportProjectLsPro(created.project!.id);
  assert.ok(exported);
  assert.equal(exported!.filename, 'Sumador_Final.lspro');
  const parsed = parseCircuitImport(exported!.payload);
  assert.equal(parsed.version, '1.0');

  const loaded = pm.loadProject(created.project!.id);
  assert.equal(loaded.ok, true);
  assert.equal(loaded.circuit?.components.length, 3);
  // Simular medicion de ancho de texto de LABEL durante render sin falsear dirty
  loaded.circuit!.components[2].w = 306.5;
  assert.equal(pm.hasUnsavedChanges(loaded.circuit!), false);

  assert.equal(pm.deleteProject(dup.project!.id), true);
  assert.equal(pm.listProjects().length, 1);

  // Corrupt index recovery
  storage.setItem(PROJECTS_INDEX_KEY, '{not-valid-json');
  const recovered = pm.reloadIndex();
  assert.equal(recovered.corruptionRecovered, true);
  assert.deepEqual(recovered.projects, []);

  // Quota exceeded protection
  const tinyPm = new ProjectManager(createMemoryStorage(24));
  const quotaRes = tinyPm.createProject('TooBig', { components: [sw, led], wires: [w], customICs: [] });
  assert.equal(quotaRes.ok, false);
  assert.equal(quotaRes.error, 'quota');
});

test('v1.0 customIcManager: global storage + internal subcircuit editing resyncs pins and wires', () => {
  const storage = createMemoryStorage();
  const inA = createComponent('SWITCH', -100, 0, { label: 'A', noAnim: true });
  const inB = createComponent('SWITCH', -100, 60, { label: 'B', noAnim: true });
  const outY = createComponent('LED', 100, 30, { label: 'Y', noAnim: true });
  const built = buildCustomICDefinition('HALF_ADD', [inA, inB, outY], []);
  assert.equal(built.ok, true);
  if (!built.ok) return;

  assert.equal(saveGlobalCustomICs([built.def], storage).ok, true);
  const reloaded = loadGlobalCustomICs(storage);
  assert.equal(reloaded.corruptionRecovered, false);
  assert.equal(reloaded.customICs.length, 1);

  const merged = mergeCustomICs(reloaded.customICs, [built.def]);
  assert.equal(merged.length, 1);

  const icInst = createComponent('CUSTOM_IC', 0, 0, {
    icDefId: built.def.id,
    icSnapshot: built.def,
    customICs: [built.def],
    noAnim: true
  });
  const extLed = createComponent('LED', 180, 0, { label: 'EXT', noAnim: true });
  const extWire: Wire = {
    id: 'w_ext',
    fromCompId: icInst.id,
    fromPinId: icInst.pins.find(p => p.dir === 'out')!.id,
    toCompId: extLed.id,
    toPinId: 'in0',
    signal: 0
  };

  const session = enterIcEditSession([], built.def, {
    components: [icInst, extLed],
    wires: [extWire],
    presetId: 'demo',
    selectedIds: [icInst.id],
    selectedWireId: null,
    view: { x: 0, y: 0, zoom: 1 },
    originCompId: icInst.id
  });
  assert.equal(session.nextStack.length, 1);
  assert.equal(session.childComponents.length, 3);

  // Add a second output inside the subcircuit and commit back
  const outCarry = createComponent('LED', 100, 90, { label: 'COUT', noAnim: true });
  const committed = commitIcEditSession(
    session.nextStack,
    [...session.childComponents, outCarry],
    session.childWires,
    [built.def]
  );
  assert.equal(committed.ok, true);
  if (!committed.ok) return;

  assert.equal(committed.updatedCount, 1);
  const resyncedIc = committed.restoredComponents.find(c => c.id === icInst.id)!;
  assert.equal(resyncedIc.pins.filter(p => p.dir === 'out').length, 2);
  assert.equal(committed.restoredWires.length, 1);
});
