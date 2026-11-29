import test from 'node:test';
import assert from 'node:assert/strict';
import { createComponent } from '../engine/catalog';
import {
  decodeMusicWord,
  detectCircuitConflicts,
  disassembleRisc16,
  encodeMusicWord,
  filterCommandPaletteEntries,
  findDuplicateLabels,
  nextTheme,
  sanitizeExportFilename,
  shouldShowOnboarding
} from './studioHelpers';

test('sanitizeExportFilename normalizes names and preserves target extension', () => {
  assert.equal(sanitizeExportFilename('Mi Sumador 64b', 'lspro'), 'Mi_Sumador_64b.lspro');
  assert.equal(sanitizeExportFilename('captura.png', 'png'), 'captura.png');
  assert.equal(sanitizeExportFilename('alu/v2:test.circ', 'circ'), 'alu_v2_test.circ');
  assert.equal(sanitizeExportFilename('   ', 'lspro'), 'circuito_logicstudio_beta04.lspro');
});

test('findDuplicateLabels detects case-insensitive duplicate labels and ignores unique ones', () => {
  assert.deepEqual(
    findDuplicateLabels([{ label: 'A' }, { label: 'B' }, { label: 'a' }], 'IN'),
    ['A']
  );
  assert.deepEqual(
    findDuplicateLabels([{ label: '' }, { label: 'IN0' }], 'IN'),
    ['IN0']
  );
  assert.deepEqual(
    findDuplicateLabels([{ label: 'CLK' }, { label: 'RST' }, { label: 'DATA' }], 'IN'),
    []
  );
});

test('detectCircuitConflicts finds oscillating components, ERR pins, and unstable standalone wires', () => {
  const n1 = createComponent('NOT', 100, 120, { label: 'INV_A', noAnim: true });
  n1.unstable = true;

  const led = createComponent('LED', 300, 120, { label: 'ERR_LED', noAnim: true });
  led.pinValues.in0 = 'ERR';

  const sw = createComponent('SWITCH', 0, 0, { label: 'SW1', noAnim: true });
  const okLed = createComponent('LED', 80, 0, { label: 'OK_LED', noAnim: true });

  const conflicts = detectCircuitConflicts(
    [n1, led, sw, okLed],
    [
      { id: 'w1', fromCompId: n1.id, fromPinId: 'out', toCompId: led.id, toPinId: 'in0', signal: 'ERR', unstable: true },
      { id: 'w2', fromCompId: sw.id, fromPinId: 'out', toCompId: okLed.id, toPinId: 'in0', signal: 'ERR' }
    ]
  );

  assert.equal(conflicts.length, 3);
  assert.equal(conflicts[0].label, 'INV_A');
  assert.equal(conflicts[0].reason, 'osc');
  assert.equal(conflicts[1].label, 'ERR_LED');
  assert.equal(conflicts[1].reason, 'err');
  assert.equal(conflicts[2].kind, 'wire');
  assert.equal(conflicts[2].x, 40);
});

test('nextTheme cycles cyber -> blueprint -> clean -> cyber', () => {
  assert.equal(nextTheme('cyber'), 'blueprint');
  assert.equal(nextTheme('blueprint'), 'clean');
  assert.equal(nextTheme('clean'), 'cyber');
});

test('filterCommandPaletteEntries matches tag and label case-insensitively with limit', () => {
  const items = [
    { tag: 'ACCIÓN', label: 'Abrir Ajustes' },
    { tag: 'COMPONENTE', label: 'Añadir ALU 64b (ALU_N)' },
    { tag: 'COMPONENTE', label: 'Añadir Registro N (REG_N)' }
  ];
  assert.equal(filterCommandPaletteEntries(items, 'alu').length, 1);
  assert.equal(filterCommandPaletteEntries(items, 'componente').length, 2);
  assert.equal(filterCommandPaletteEntries(items, '', 2).length, 2);
});

test('shouldShowOnboarding skips automatically on ?autostart=1 or when previously dismissed', () => {
  assert.equal(shouldShowOnboarding(null, ''), true);
  assert.equal(shouldShowOnboarding('1', ''), false);
  assert.equal(shouldShowOnboarding(null, '?autostart=1'), false);
  assert.equal(shouldShowOnboarding(null, '?foo=bar&autostart=1'), false);
});

test('music word encode/decode and RISC-16 disassembler round-trip cleanly', () => {
  const encoded = encodeMusicWord(440, 2, 1);
  assert.deepEqual(decodeMusicWord(encoded), { freq: 440, wave: 2, gate: 1 });
  assert.equal(disassembleRisc16(0x0000), 'NOP');
  assert.equal(disassembleRisc16(0xf000), 'HALT');
  assert.equal(disassembleRisc16(0x1205), 'LDI R1, 0x5');
});
