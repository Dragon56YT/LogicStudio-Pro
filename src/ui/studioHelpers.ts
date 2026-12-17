import {
  AppSettings,
  LogicComponent,
  PinSignal,
  ThemeId,
  Wire,
  formatSignalHex,
  toSignedN,
  toUintN
} from '../engine/types';
import type { ConflictTarget, ExportKind } from './studioTypes';

export const AUTOSAVE_KEY = 'logicstudio_pro_beta04_autosave';
export const LEGACY_AUTOSAVE_KEY = 'logicstudio_pro_beta03_autosave';
export const PREFS_KEY = 'logicstudio_pro_beta04_prefs';
export const LEGACY_PREFS_KEY = 'logicstudio_pro_beta03_prefs';
export const CHAL_KEY = 'logicstudio_pro_beta04_challenges';
export const LEGACY_CHAL_KEY = 'logicstudio_pro_beta03_challenges';
export const SCRIPT_KEY = 'logicstudio_pro_beta04_script';
export const FAVS_KEY = 'logicstudio_pro_beta04_favs';
export const LEGACY_FAVS_KEY = 'logicstudio_pro_beta03_favs';
export const RECENT_KEY = 'logicstudio_pro_beta04_recent';
export const LEGACY_RECENT_KEY = 'logicstudio_pro_beta03_recent';
export const LEARN_KEY = 'logicstudio_pro_beta04_lessons';
export const ONBOARDING_KEY = 'logicstudio_pro_beta04_onboarding_done';

export const DEFAULT_SETTINGS: AppSettings = {
  dblclickEdit: false,
  openAnalyzerOnStart: true,
  quality: 'auto',
  perfProfile: 'balanced',
  fpsCap: 60,
  ecoMode: false,
  particles: true,
  snap: true,
  defaultWireStyle: 'bezier',
  wireVisibility: 'all',
  navigationMode: 'auto',
  showMinimap: true,
  showFloatingHelp: true,
  showGrid: true,
  showWireLabels: true,
  showFpsCounter: false,
  reduceAnimations: false,
  turboMaxCycles: 512,
  defaultBitWidth: 8,
  clockMultiplier: 1,
  showTouchDock: 'auto'
};

export function isCompactViewport(width: number, height: number, isCoarsePointer = false): boolean {
  if (width <= 0 || height <= 0) return false;
  return width <= 960 || (height <= 540 && (width <= 1080 || isCoarsePointer));
}

export function isTopbarCompact(width: number, height: number): boolean {
  if (width <= 0 || height <= 0) return false;
  return width <= 1360 || height <= 540;
}

export function computeCanvasDpr(
  devicePixelRatio: number,
  eco: boolean,
  lowRes: boolean,
  isTouchCompact: boolean
): number {
  const raw = Math.max(1, devicePixelRatio || 1);
  if (eco) return 1;
  if (isTouchCompact) return Math.min(raw, 1.5);
  if (lowRes) return Math.min(raw, 1.25);
  return Math.min(raw, 2);
}

export const THEME_ORDER: ThemeId[] = ['cyber', 'blueprint', 'clean'];

export const THEME_LABELS: Record<ThemeId, { short: string; full: string }> = {
  cyber: { short: 'Cyber Dark', full: 'Cyber Dark' },
  blueprint: { short: 'Blueprint', full: 'Blueprint' },
  clean: { short: 'Clean Lab', full: 'Clean Lab' }
};

export const GROUP_COLORS: string[] = ['#00f5d4', '#38bdf8', '#a855f7', '#f59e0b', '#10b981', '#f43f5e'];

export const WIRE_COLORS: string[] = [
  '#00f5d4',
  '#38bdf8',
  '#f43f5e',
  '#f59e0b',
  '#a855f7',
  '#10b981',
  '#ec4899',
  '#e2e8f0'
];

export function nextTheme(current: ThemeId): ThemeId {
  const idx = THEME_ORDER.indexOf(current);
  return THEME_ORDER[(idx + 1) % THEME_ORDER.length];
}

export function readStorageWithFallback(newKey: string, ...legacyKeys: Array<string | undefined>): string | null {
  try {
    const v = localStorage.getItem(newKey);
    if (v !== null) return v;
    for (const k of legacyKeys) {
      if (!k) continue;
      const lv = localStorage.getItem(k);
      if (lv !== null) return lv;
    }
    return null;
  } catch {
    return null;
  }
}

export function getDefaultExportName(kind: ExportKind): string {
  if (kind === 'lspro') return 'circuito_logicstudio_v1';
  if (kind === 'png') return 'logicstudio_pro_v1';
  return 'circuito_logisim_evolution';
}

export function sanitizeExportFilename(rawName: string, kind: ExportKind): string {
  const ext = kind === 'lspro' ? '.lspro' : kind === 'png' ? '.png' : '.circ';
  const stripped = (rawName || '')
    .trim()
    .replace(/\.(lspro|json|png|circ|xml)$/i, '')
    .replace(/[\\/:*?"<>|]+/g, '_')
    .replace(/\s+/g, '_')
    .replace(/^_+|_+$/g, '');
  const base = stripped || getDefaultExportName(kind);
  return `${base.slice(0, 64)}${ext}`;
}

export function findDuplicateLabels(items: Array<{ label?: string }>, fallbackPrefix: string): string[] {
  const counts = new Map<string, { display: string; count: number }>();
  items.forEach((item, idx) => {
    const raw = (item.label || `${fallbackPrefix}${idx}`).trim();
    const key = raw.toUpperCase();
    const prev = counts.get(key);
    if (prev) {
      prev.count += 1;
    } else {
      counts.set(key, { display: raw, count: 1 });
    }
  });
  const dups: string[] = [];
  for (const entry of counts.values()) {
    if (entry.count > 1) dups.push(entry.display);
  }
  return dups;
}

export function detectCircuitConflicts(components: LogicComponent[], wires: Wire[]): ConflictTarget[] {
  const targets: ConflictTarget[] = [];
  const seenComps = new Set<string>();
  const compMap = new Map(components.map(c => [c.id, c]));

  for (const c of components) {
    const hasErrPin = Object.values(c.pinValues).some(v => v === 'ERR');
    if (c.unstable || hasErrPin) {
      seenComps.add(c.id);
      targets.push({
        id: c.id,
        kind: 'comp',
        x: c.x,
        y: c.y,
        label: c.label || c.type,
        reason: c.unstable ? 'osc' : 'err'
      });
    }
  }

  for (const w of wires) {
    if (!w.unstable && w.signal !== 'ERR') continue;
    const cFrom = compMap.get(w.fromCompId);
    const cTo = compMap.get(w.toCompId);
    if (!cFrom || !cTo) continue;
    // If both endpoints are already tracked as conflicting components, skip redundant wire entry
    if (seenComps.has(cFrom.id) && seenComps.has(cTo.id)) continue;
    targets.push({
      id: w.id,
      kind: 'wire',
      x: (cFrom.x + cTo.x) / 2,
      y: (cFrom.y + cTo.y) / 2,
      label: `${cFrom.label || cFrom.type}.${w.fromPinId} → ${cTo.label || cTo.type}.${w.toPinId}`,
      reason: w.unstable ? 'osc' : 'err'
    });
  }

  return targets;
}

export function filterCommandPaletteEntries<T extends { tag: string; label: string }>(
  entries: T[],
  query: string,
  limit = 16
): T[] {
  const q = query.trim().toLowerCase();
  const filtered = q
    ? entries.filter(e => e.label.toLowerCase().includes(q) || e.tag.toLowerCase().includes(q))
    : entries;
  return filtered.slice(0, limit);
}

export function formatWireBases(
  sig: PinSignal | undefined,
  pw: number
): { hex: string; dec: string; sdec: string; bin: string } {
  if (sig === 'Z' || sig === 'ERR') return { hex: sig, dec: sig, sdec: sig, bin: sig };
  const u = toUintN(sig, pw);
  const s = toSignedN(u, pw);
  const binFull = u.toString(2).padStart(pw, '0');
  return {
    hex: formatSignalHex(sig, pw),
    dec: u.toString(),
    sdec: s.toString(),
    bin: pw > 16 ? `…${binFull.slice(-16)}` : binFull
  };
}

export function shouldShowOnboarding(storedDoneValue: string | null, searchString: string): boolean {
  if (storedDoneValue === '1' || storedDoneValue === 'true') return false;
  try {
    const params = new URLSearchParams(searchString.startsWith('?') ? searchString : `?${searchString}`);
    if (params.get('autostart') === '1') return false;
  } catch {
    // ignore malformed query strings
  }
  return true;
}

export const DOOM_TILE_META: Array<{ id: number; name: string; color: string }> = [
  { id: 0, name: 'Vacío', color: '#0f172a' },
  { id: 1, name: 'Ladrillo', color: '#dc2626' },
  { id: 2, name: 'Piedra Azul', color: '#2563eb' },
  { id: 3, name: 'Portal', color: '#10b981' },
  { id: 4, name: 'Metal Oro', color: '#f59e0b' }
];

export const MUSIC_NOTES: Array<{ label: string; hz: number }> = [
  { label: 'Silencio', hz: 0 },
  { label: 'Do4 (262)', hz: 262 },
  { label: 'Re4 (294)', hz: 294 },
  { label: 'Mi4 (330)', hz: 330 },
  { label: 'Fa4 (349)', hz: 349 },
  { label: 'Sol4 (392)', hz: 392 },
  { label: 'La4 (440)', hz: 440 },
  { label: 'Si4 (494)', hz: 494 },
  { label: 'Do5 (523)', hz: 523 },
  { label: 'Re5 (587)', hz: 587 },
  { label: 'Mi5 (659)', hz: 659 },
  { label: 'Sol5 (784)', hz: 784 }
];

export const WAVE_NAMES = ['SQR', 'SAW', 'TRI', 'SIN'];

const RISC_OPCODES = [
  'NOP', 'LDI', 'ADD', 'SUB', 'AND', 'OR', 'XOR', 'SHL',
  'SHR', 'CMP', 'JMP', 'JZ', 'JNZ', 'LD', 'ST', 'HALT'
];

export function rgb332ToCss(v: number): string {
  const r = ((v >> 5) & 7) * 36;
  const g = ((v >> 2) & 7) * 36;
  const b = (v & 3) * 85;
  return `rgb(${r},${g},${b})`;
}

export function decodeMusicWord(raw: number): { freq: number; wave: number; gate: number } {
  return {
    freq: raw & 0x0fff,
    wave: (raw >> 12) & 0x3,
    gate: (raw >> 14) & 0x1
  };
}

export function encodeMusicWord(freq: number, wave: number, gate: number): number {
  return ((gate & 1) << 14) | ((wave & 3) << 12) | (freq & 0x0fff);
}

export function disassembleRisc16(word: number): string {
  const op = (word >> 12) & 0xf;
  const rd = (word >> 9) & 0x7;
  const ra = (word >> 6) & 0x7;
  const imm6 = word & 0x3f;
  const imm9 = word & 0x1ff;
  const mnem = RISC_OPCODES[op] || `OP${op}`;
  if (op === 0 || op === 15) return mnem;
  if (op === 1) return `${mnem} R${rd}, 0x${imm9.toString(16).toUpperCase()}`;
  if (op >= 10 && op <= 12) return `${mnem} 0x${(word & 0xfff).toString(16).toUpperCase()}`;
  return `${mnem} R${rd}, R${ra}, #${imm6}`;
}
