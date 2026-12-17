import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DEFAULT_DOOM_MAP } from '../../engine/simulator';
import { LogicComponent, PinSignal, maskBits, toSignedN, toUintN } from '../../engine/types';
import {
  DOOM_TILE_META,
  MUSIC_NOTES,
  WAVE_NAMES,
  decodeMusicWord,
  disassembleRisc16,
  encodeMusicWord,
  rgb332ToCss
} from '../studioHelpers';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface MemModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

type MemTab = 'hex' | 'doom' | 'music' | 'guide';
type VisualMode = 'tilemap' | 'rgb332';
type MusicEncoding = 'tone16' | 'raw';

const CHROMATIC_SEMITONES = [
  { nameEs: 'Do', nameEn: 'C', semi: 0 },
  { nameEs: 'Do#', nameEn: 'C#', semi: 1 },
  { nameEs: 'Re', nameEn: 'D', semi: 2 },
  { nameEs: 'Re#', nameEn: 'D#', semi: 3 },
  { nameEs: 'Mi', nameEn: 'E', semi: 4 },
  { nameEs: 'Fa', nameEn: 'F', semi: 5 },
  { nameEs: 'Fa#', nameEn: 'F#', semi: 6 },
  { nameEs: 'Sol', nameEn: 'G', semi: 7 },
  { nameEs: 'Sol#', nameEn: 'G#', semi: 8 },
  { nameEs: 'La', nameEn: 'A', semi: 9 },
  { nameEs: 'La#', nameEn: 'A#', semi: 10 },
  { nameEs: 'Si', nameEn: 'B', semi: 11 }
];

const RGB332_QUICK_SWATCHES = [
  0x00, // Black
  0xff, // White
  0xe0, // Red
  0x1c, // Green
  0x03, // Blue
  0xfc, // Yellow
  0x1f, // Cyan
  0xe3  // Magenta
];

// RISC-16 opcode helpers matching studioHelpers disassembleRisc16:
// op[15:12], rd[11:9], ra[8:6], imm6[5:0], ldi: rd[11:9] + imm9[8:0], jmp: addr[11:0]
const encLdi = (rd: number, imm9: number) => (1 << 12) | ((rd & 7) << 9) | (imm9 & 0x1ff);
const encAlu = (op: number, rd: number, ra: number, imm6: number) =>
  ((op & 15) << 12) | ((rd & 7) << 9) | ((ra & 7) << 6) | (imm6 & 0x3f);
const encJmp = (op: number, addr: number) => ((op & 15) << 12) | (addr & 0xfff);

const RISC_PRESETS: Array<{ id: string; es: string; en: string; words: number[] }> = [
  {
    id: 'counter',
    es: 'Contador 0..N',
    en: 'Counter 0..N',
    words: [
      encLdi(1, 0),      // 0: LDI R1, 0x0
      encLdi(2, 1),      // 1: LDI R2, 0x1
      encAlu(2, 1, 2, 1),// 2: ADD R1, R2, #1
      encAlu(14, 1, 0, 0),// 3: ST R1, R0, #0
      encJmp(10, 2)      // 4: JMP 0x2
    ]
  },
  {
    id: 'fib',
    es: 'Fibonacci Loop',
    en: 'Fibonacci Loop',
    words: [
      encLdi(1, 0),      // 0: LDI R1, 0x0
      encLdi(2, 1),      // 1: LDI R2, 0x1
      encAlu(2, 3, 1, 0),// 2: ADD R3, R1, #0
      encAlu(2, 3, 2, 0),// 3: ADD R3, R2, #0
      encAlu(2, 1, 2, 0),// 4: ADD R1, R2, #0
      encAlu(2, 2, 3, 0),// 5: ADD R2, R3, #0
      encJmp(10, 2)      // 6: JMP 0x2
    ]
  },
  {
    id: 'branch',
    es: 'Bucle Condicional',
    en: 'Conditional Loop',
    words: [
      encLdi(1, 10),     // 0: LDI R1, 0xA
      encAlu(3, 1, 0, 1),// 1: SUB R1, R0, #1
      encAlu(9, 1, 0, 0),// 2: CMP R1, R0, #0
      encJmp(12, 1),     // 3: JNZ 0x1
      0xf000             // 4: HALT
    ]
  }
];

function ensureMem(comp: LogicComponent): { mem: (number | bigint)[]; ab: number; b: number; size: number } {
  const ab = Math.max(4, Math.min(16, comp.addrBits || 8));
  const b = Math.max(4, Math.min(64, comp.bits || 8));
  const size = 1 << ab;
  if (!comp.internalState.mem || comp.internalState.mem.length !== size) {
    const old = comp.internalState.mem || [];
    comp.internalState.mem = new Array(size).fill(0n);
    for (let i = 0; i < Math.min(old.length, size); i++) {
      comp.internalState.mem[i] = old[i];
    }
  }
  return { mem: comp.internalState.mem, ab, b, size };
}

function getActiveReadAddr(comp: LogicComponent, ab: number, size: number): number | null {
  const raw = comp.type === 'DUAL_RAM_N' ? comp.pinValues.aa : comp.pinValues.addr;
  if (raw === undefined || raw === 'Z' || raw === 'ERR') return null;
  return Number(toUintN(raw, ab)) & (size - 1);
}

function tilePreviewColor(val: number): string {
  if (val < DOOM_TILE_META.length) return DOOM_TILE_META[val].color;
  const hue = (val * 47) % 360;
  return `hsl(${hue}, 68%, 42%)`;
}

export const MemModal: React.FC<MemModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'mem-modal' && Boolean(state.memCompId);
  const comp = useMemo(
    () => (state.memCompId ? state.components.find(c => c.id === state.memCompId) || null : null),
    [state.memCompId, state.components, state.liveTick]
  );
  const lang = state.language;

  const importRef = useRef<HTMLInputElement | null>(null);
  const cellInputRefs = useRef<Record<number, HTMLInputElement | null>>({});

  const [activeTab, setActiveTab] = useState<MemTab>('hex');
  const [doomBrush, setDoomBrush] = useState(1);
  const [doomPainting, setDoomPainting] = useState(false);
  const [visualMode, setVisualMode] = useState<VisualMode>('tilemap');
  const [visualDimKey, setVisualDimKey] = useState<'8x8' | '16x16' | '16x12' | '32x24'>('16x16');
  const [rgbR, setRgbR] = useState(0);
  const [rgbG, setRgbG] = useState(7);
  const [rgbB, setRgbB] = useState(3);
  const [doomCoordText, setDoomCoordText] = useState(
    'Haz clic o arrastra para pintar celdas en memoria (addr = Y*Cols + X).'
  );

  const [musicWave, setMusicWave] = useState(0);
  const [musicOctave, setMusicOctave] = useState(4);
  const [musicCustomHz, setMusicCustomHz] = useState('440');
  const [musicEncoding, setMusicEncoding] = useState<MusicEncoding>('tone16');
  const [musicGate, setMusicGate] = useState(true);

  const [memPage, setMemPage] = useState(0);
  const [memPageSize, setMemPageSize] = useState(64);
  const [selectedAddr, setSelectedAddr] = useState(0);
  const [jumpInput, setJumpInput] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [patternSelect, setPatternSelect] = useState('zero');
  const [batchInput, setBatchInput] = useState('');
  const [fillFrom, setFillFrom] = useState('0x00');
  const [fillTo, setFillTo] = useState('0x0F');
  const [fillVal, setFillVal] = useState('0xFF');
  const [lastSearchQuery, setLastSearchQuery] = useState('');
  const [searchCursor, setSearchCursor] = useState(-1);
  const [matchedAddrs, setMatchedAddrs] = useState<Set<number>>(() => new Set());
  const [cellDrafts, setCellDrafts] = useState<Record<number, string>>({});

  useEffect(() => {
    if (open) {
      setActiveTab('hex');
      setMemPage(0);
      setSelectedAddr(0);
      setMatchedAddrs(new Set());
      setLastSearchQuery('');
      setSearchCursor(-1);
      setCellDrafts({});
    }
  }, [open, state.memCompId]);

  useEffect(() => {
    if (!doomPainting) return;
    const onUp = () => {
      setDoomPainting(false);
      actions.mutateCircuit(() => {}, { saveHistory: true, evaluate: true });
    };
    window.addEventListener('pointerup', onUp);
    return () => window.removeEventListener('pointerup', onUp);
  }, [doomPainting, actions]);

  if (!open || !comp) {
    return (
      <ModalShell
        id="mem-modal"
        open={false}
        onClose={actions.closeModal}
        title={
          <span id="mem-modal-title">
            {lang === 'en' ? 'Visual RAM / ROM Programmer' : 'Programador Visual RAM / ROM'}
          </span>
        }
        closeLabel={lang === 'en' ? 'Close memory editor' : 'Cerrar editor de memoria'}
        wide
        maxWidth={900}
      >
        <div />
      </ModalShell>
    );
  }

  const { mem, ab, b, size } = ensureMem(comp);
  const totalPages = Math.max(1, Math.ceil(size / memPageSize));
  const safePage = Math.max(0, Math.min(totalPages - 1, memPage));
  const start = safePage * memPageSize;
  const end = Math.min(size, start + memPageSize) - 1;
  const hexDigits = Math.ceil(b / 4);
  const addrDigits = Math.ceil(ab / 4);
  const readAddr = getActiveReadAddr(comp, ab, size);
  const lastWrite = typeof comp.internalState.lastWrite === 'number' ? comp.internalState.lastWrite : null;
  const lbl = comp.label ? ` "${comp.label}"` : '';

  const safeSel = Math.max(0, Math.min(size - 1, selectedAddr));
  const selU = toUintN(mem[safeSel] as PinSignal, b);
  const selS = toSignedN(selU, b);
  const binFull = selU.toString(2).padStart(b, '0');
  const binShown = b > 16 ? `…${binFull.slice(-16)}` : binFull;
  const lowByte = Number(selU & 0xffn);
  const selAscii = lowByte >= 32 && lowByte <= 126 ? `'${String.fromCharCode(lowByte)}'` : '·';

  const rTxt = readAddr !== null ? `0x${readAddr.toString(16).toUpperCase().padStart(addrDigits, '0')}` : '—';
  const wTxt = lastWrite !== null && lastWrite >= 0 ? `0x${lastWrite.toString(16).toUpperCase().padStart(addrDigits, '0')}` : '—';

  const dimSpec =
    visualDimKey === '8x8'
      ? { cols: 8, rows: 8 }
      : visualDimKey === '16x12'
      ? { cols: 16, rows: 12 }
      : visualDimKey === '32x24'
      ? { cols: 32, rows: 24 }
      : { cols: 16, rows: 16 };
  const visualCols = dimSpec.cols;
  const visualRows = dimSpec.rows;
  const visualCellsCount = Math.min(visualCols * visualRows, size);
  const rgbColorByte = ((rgbR & 7) << 5) | ((rgbG & 7) << 2) | (rgbB & 3);

  const parseFlexNum = (raw: string): number | null => {
    const clean = raw.trim();
    if (!clean) return null;
    if (/^0x[0-9a-f]+$/i.test(clean) || /[a-f]/i.test(clean)) {
      const n = parseInt(clean.replace(/^0x/i, ''), 16);
      return Number.isNaN(n) ? null : n;
    }
    const n = parseInt(clean, 10);
    return Number.isNaN(n) ? null : n;
  };

  const jumpToAddress = (addr: number) => {
    const clamped = Math.max(0, Math.min(size - 1, addr));
    setSelectedAddr(clamped);
    setMemPage(Math.floor(clamped / memPageSize));
    requestAnimationFrame(() => {
      cellInputRefs.current[clamped]?.focus();
    });
  };

  const runSearch = () => {
    const q = searchInput.trim();
    if (!q) {
      setMatchedAddrs(new Set());
      return;
    }
    const matches: number[] = [];
    let targetVal: bigint | null = null;
    if (/^0x[0-9a-f]+$/i.test(q)) {
      targetVal = toUintN(BigInt(q), b);
    } else if (/^\d+$/.test(q)) {
      targetVal = toUintN(BigInt(q), b);
    } else if (/^[0-9a-f]+$/i.test(q) && q.length <= hexDigits) {
      targetVal = toUintN(BigInt('0x' + q), b);
    }
    const qLower = q.toLowerCase();
    for (let i = 0; i < size; i++) {
      const u = toUintN(mem[i] as PinSignal, b);
      let hit = targetVal !== null && u === targetVal;
      if (!hit && b >= 8 && q.length >= 1) {
        const ch = Number(u & 0xffn);
        if (q.length === 1 && String.fromCharCode(ch).toLowerCase() === qLower) {
          hit = true;
        } else if (q.length > 1 && i + q.length <= size) {
          let sub = '';
          for (let k = 0; k < q.length; k++) {
            sub += String.fromCharCode(Number(toUintN(mem[i + k] as PinSignal, b) & 0xffn));
          }
          if (sub.toLowerCase() === qLower) hit = true;
        }
      }
      if (hit) matches.push(i);
    }
    setMatchedAddrs(new Set(matches));
    if (matches.length === 0) {
      actions.showToast(
        lang === 'en' ? `No matches for "${q}"` : `Sin coincidencias para "${q}"`,
        'warn'
      );
      return;
    }
    const nextCursor = lastSearchQuery === q ? (searchCursor + 1) % matches.length : 0;
    setLastSearchQuery(q);
    setSearchCursor(nextCursor);
    jumpToAddress(matches[nextCursor]);
    actions.showToast(
      lang === 'en'
        ? `${matches.length} match(es) — showing #${nextCursor + 1}`
        : `${matches.length} coincidencia(s) — mostrando #${nextCursor + 1}`
    );
  };

  const applyPattern = (pattern: string) => {
    actions.mutateCircuit(() => {
      const maxVal = maskBits(b);
      if (pattern === 'zero') {
        mem.fill(0n);
      } else if (pattern === 'ff') {
        mem.fill(maxVal);
      } else if (pattern === 'ramp') {
        for (let i = 0; i < size; i++) mem[i] = toUintN(BigInt(i), b);
      } else if (pattern === 'fib') {
        let a = 0n;
        let bb = 1n;
        for (let i = 0; i < size; i++) {
          mem[i] = toUintN(a, b);
          const nxt = toUintN(a + bb, b);
          a = bb;
          bb = nxt;
        }
      } else if (pattern === 'checker') {
        for (let i = 0; i < size; i++) {
          const pat = i % 2 === 0 ? 0xA5A5A5A5A5A5A5A5n : 0x5A5A5A5A5A5A5A5An;
          mem[i] = toUintN(pat, b);
        }
      } else if (pattern === 'random') {
        let seed = (Date.now() ^ (size * 2654435761)) >>> 0;
        for (let i = 0; i < size; i++) {
          seed = (1664525 * seed + 1013904223) >>> 0;
          const hi = BigInt(seed);
          seed = (1664525 * seed + 1013904223) >>> 0;
          const lo = BigInt(seed);
          mem[i] = toUintN((hi << 32n) | lo, b);
        }
      } else if (pattern === 'invert') {
        for (let i = 0; i < size; i++) {
          mem[i] = toUintN(~toUintN(mem[i] as PinSignal, b), b);
        }
      } else if (pattern === 'doom') {
        for (let i = 0; i < Math.min(size, DEFAULT_DOOM_MAP.length); i++) {
          mem[i] = toUintN(BigInt(DEFAULT_DOOM_MAP[i]), b);
        }
      }
    }, { saveHistory: true, evaluate: true });
    setCellDrafts({});
    actions.showToast(
      lang === 'en'
        ? `Pattern "${pattern}" applied to ${size} cells`
        : `Patrón "${pattern}" aplicado a ${size} celdas`
    );
  };

  const applyRangeFill = () => {
    const a0 = parseFlexNum(fillFrom);
    const a1 = parseFlexNum(fillTo);
    if (a0 === null || a1 === null) {
      actions.showToast(lang === 'en' ? 'Invalid range bounds' : 'Límites de rango inválidos', 'warn');
      return;
    }
    const lo = Math.max(0, Math.min(size - 1, Math.min(a0, a1)));
    const hi = Math.max(0, Math.min(size - 1, Math.max(a0, a1)));
    let vBig = 0n;
    try {
      const cleanVal = fillVal.trim();
      vBig = /^0x/i.test(cleanVal) || /[a-f]/i.test(cleanVal)
        ? BigInt('0x' + cleanVal.replace(/^0x/i, ''))
        : BigInt(cleanVal || '0');
    } catch {
      actions.showToast(lang === 'en' ? 'Invalid fill value' : 'Valor inválido para rellenar', 'warn');
      return;
    }
    const masked = toUintN(vBig, b);
    actions.mutateCircuit(() => {
      for (let i = lo; i <= hi; i++) mem[i] = masked;
    }, { saveHistory: true, evaluate: true });
    setCellDrafts({});
    actions.showToast(
      lang === 'en'
        ? `Filled 0x${lo.toString(16).toUpperCase()}–0x${hi.toString(16).toUpperCase()}`
        : `Rellenado 0x${lo.toString(16).toUpperCase()}–0x${hi.toString(16).toUpperCase()}`
    );
  };

  const shiftMemory = (dir: -1 | 1) => {
    actions.mutateCircuit(() => {
      if (dir === -1) {
        const first = mem[0];
        for (let i = 0; i < size - 1; i++) mem[i] = mem[i + 1];
        mem[size - 1] = first;
      } else {
        const last = mem[size - 1];
        for (let i = size - 1; i > 0; i--) mem[i] = mem[i - 1];
        mem[0] = last;
      }
    }, { saveHistory: true, evaluate: true });
    setCellDrafts({});
    actions.showToast(
      lang === 'en'
        ? `Shifted memory ${dir < 0 ? 'left (-1)' : 'right (+1)'}`
        : `Memoria rotada ${dir < 0 ? 'izquierda (-1)' : 'derecha (+1)'}`
    );
  };

  const importMemoryText = (raw: string) => {
    const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    let count = 0;
    let isIntelHex = false;
    actions.mutateCircuit(() => {
      if (lines.some(l => l.startsWith(':') && l.length >= 11)) {
        isIntelHex = true;
        for (const l of lines) {
          if (!l.startsWith(':')) continue;
          const byteCount = parseInt(l.slice(1, 3), 16);
          const addr = parseInt(l.slice(3, 7), 16);
          const recType = parseInt(l.slice(7, 9), 16);
          if (recType === 0 && !Number.isNaN(byteCount) && !Number.isNaN(addr)) {
            for (let i = 0; i < byteCount && addr + i < size; i++) {
              const bHex = l.slice(9 + i * 2, 11 + i * 2);
              const v = parseInt(bHex, 16);
              if (!Number.isNaN(v)) {
                mem[addr + i] = toUintN(BigInt(v), b);
                count++;
              }
            }
          }
        }
        return;
      }

      const tokens: string[] = [];
      for (const line of lines) {
        if (line.startsWith('#') || line.toLowerCase().startsWith('v2.0') || line.toLowerCase().startsWith('addr,')) continue;
        if (line.includes(',') && /^0x[0-9a-f]+,/i.test(line)) {
          const parts = line.split(',');
          if (parts[1]) tokens.push(parts[1].trim());
        } else {
          line.split(/[\s,;]+/).filter(Boolean).forEach(t => tokens.push(t));
        }
      }
      for (let i = 0; i < tokens.length && i < size; i++) {
        const tok = tokens[i];
        try {
          const val = /^0x/i.test(tok) || /[a-f]/i.test(tok) ? BigInt('0x' + tok.replace(/^0x/i, '')) : BigInt(tok);
          mem[i] = toUintN(val, b);
          count++;
        } catch {
          // skip
        }
      }
    }, { saveHistory: true, evaluate: true });
    setCellDrafts({});
    actions.showToast(
      isIntelHex
        ? `Intel HEX: ${count} bytes`
        : lang === 'en'
        ? `Imported ${count} cells from file`
        : `Importadas ${count} posiciones desde archivo`
    );
  };

  const paintVisualCell = (idx: number) => {
    const valToWrite = visualMode === 'rgb332' ? rgbColorByte : Math.max(0, Math.min(255, doomBrush));
    actions.mutateCircuit(() => {
      mem[idx] = toUintN(BigInt(valToWrite), b);
    }, { saveHistory: false, evaluate: true });
    setSelectedAddr(idx);
    const x = idx % visualCols;
    const y = Math.floor(idx / visualCols);
    if (visualMode === 'rgb332') {
      setDoomCoordText(
        `(${x}, ${y}) • 0x${idx.toString(16).toUpperCase().padStart(addrDigits, '0')} = RGB332 0x${valToWrite
          .toString(16)
          .toUpperCase()
          .padStart(2, '0')}`
      );
    } else {
      const meta = DOOM_TILE_META[valToWrite];
      setDoomCoordText(
        `(${x}, ${y}) • 0x${idx.toString(16).toUpperCase().padStart(addrDigits, '0')} = Tile ${valToWrite}${
          meta ? ` (${meta.name})` : ''
        }`
      );
    }
  };

  const recordMusicHz = (hz: number) => {
    const word =
      musicEncoding === 'raw'
        ? Math.max(0, Math.round(hz))
        : encodeMusicWord(hz, musicWave, musicGate && hz > 0 ? 1 : 0);
    actions.mutateCircuit(() => {
      mem[safeSel] = toUintN(BigInt(word), b);
    }, { saveHistory: true, evaluate: true });
    setSelectedAddr((safeSel + 1) % size);
  };

  const auditionPhrase = (startAddr: number) => {
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) {
        actions.showToast(lang === 'en' ? 'WebAudio unavailable' : 'WebAudio no disponible', 'warn');
        return;
      }
      const ctx = new AC();
      const waveMap: OscillatorType[] = ['square', 'sawtooth', 'triangle', 'sine'];
      const count = Math.min(16, size - startAddr);
      let t0 = ctx.currentTime + 0.03;
      let played = 0;
      for (let k = 0; k < count; k++) {
        const raw = Number(toUintN(mem[startAddr + k] as PinSignal, Math.min(32, b)));
        const decoded =
          musicEncoding === 'raw'
            ? { freq: raw & 0xfff, wave: musicWave, gate: raw > 0 ? 1 : 0 }
            : decodeMusicWord(raw);
        if (decoded.gate && decoded.freq >= 20 && decoded.freq <= 4000) {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = waveMap[decoded.wave & 3] || 'square';
          osc.frequency.setValueAtTime(decoded.freq, t0);
          gain.gain.setValueAtTime(0.08, t0);
          gain.gain.exponentialRampToValueAtTime(0.001, t0 + 0.14);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.15);
          played++;
        }
        t0 += 0.16;
      }
      setTimeout(() => {
        void ctx.close().catch(() => {});
      }, Math.max(500, count * 170));
      if (played === 0) {
        actions.showToast(
          lang === 'en' ? 'Current 16 steps have no audible notes' : 'Los 16 pasos actuales están en silencio',
          'warn'
        );
      }
    } catch {
      // Safe fallback in headless browsers
    }
  };

  const loadRiscPreset = (preset: (typeof RISC_PRESETS)[number]) => {
    actions.mutateCircuit(() => {
      mem.fill(0n);
      for (let i = 0; i < Math.min(size, preset.words.length); i++) {
        mem[i] = toUintN(BigInt(preset.words[i]), b);
      }
    }, { saveHistory: true, evaluate: true });
    setSelectedAddr(0);
    setMemPage(0);
    actions.showToast(
      lang === 'en'
        ? `Loaded RISC-16 preset "${preset.en}" (${preset.words.length} words)`
        : `Programa RISC-16 "${preset.es}" cargado (${preset.words.length} instrucciones)`
    );
  };

  const guideVal = Number(toUintN(mem[safeSel] as PinSignal, Math.min(32, b)));
  const guideMusic = decodeMusicWord(guideVal);
  const guideHex = '0x' + selU.toString(16).toUpperCase().padStart(hexDigits, '0');
  const guideAscii = lowByte >= 32 && lowByte <= 126 ? `'${String.fromCharCode(lowByte)}'` : '(no imprimible)';
  const musicBase = Math.max(0, Math.min(size - 16, safeSel & ~15));

  return (
    <ModalShell
      id="mem-modal"
      open={open}
      onClose={actions.closeModal}
      title={
        <span id="mem-modal-title">
          {lang === 'en' ? 'Memory Studio' : 'Estudio de Memoria'} {comp.type}
          {lbl} ({size} × {b}b) — {lang === 'en' ? 'P.' : 'Pág.'} {safePage + 1}/{totalPages}
        </span>
      }
      closeLabel={lang === 'en' ? 'Close memory editor' : 'Cerrar editor de memoria'}
      wide
      maxWidth={900}
      footer={
        <>
          <span style={{ marginRight: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
            {lang === 'en'
              ? 'Every memory edit is saved in Undo history (Ctrl+Z).'
              : 'Cada edición queda en el historial Deshacer (Ctrl+Z).'}
          </span>
          <button type="button" className="btn btn-accent" onClick={actions.closeModal}>
            {lang === 'en' ? 'Done' : 'Listo'}
          </button>
        </>
      }
    >
      <div className="mem-tabs" role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'hex'}
          className={`mem-tab${activeTab === 'hex' ? ' active' : ''}`}
          onClick={() => setActiveTab('hex')}
        >
          🔢 {lang === 'en' ? 'Hex / ASCII Editor' : 'Editor Hex / ASCII'}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'doom'}
          className={`mem-tab${activeTab === 'doom' ? ' active' : ''}`}
          onClick={() => setActiveTab('doom')}
        >
          🧱 {lang === 'en' ? 'Visual Tile & RGB332 Studio' : 'Estudio Visual (Mapas y VGA)'}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'music'}
          className={`mem-tab${activeTab === 'music' ? ' active' : ''}`}
          onClick={() => setActiveTab('music')}
        >
          🎵 {lang === 'en' ? 'Piano Roll & Audio Synth' : 'Piano Roll y Sintetizador'}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'guide'}
          className={`mem-tab${activeTab === 'guide' ? ' active' : ''}`}
          onClick={() => setActiveTab('guide')}
        >
          📘 {lang === 'en' ? 'Guide & RISC-16' : 'Guía desde 0 & RISC-16'}
        </button>
      </div>

      <div id="mem-live-info" className="mem-live-info mono">
        {lang === 'en' ? 'Active read' : 'Lectura actual'}: {rTxt} •{' '}
        {lang === 'en' ? 'Last write' : 'Última escritura'}: {wTxt} •{' '}
        {lang === 'en' ? 'Capacity' : 'Capacidad'}: {size} × {b}b ({comp.type})
      </div>

      {activeTab === 'hex' && (
        <div id="mem-panel-hex" className="mem-panel" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="mem-toolbar-row">
            <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
              <button
                id="mem-page-prev"
                type="button"
                className="btn"
                disabled={safePage <= 0}
                onClick={() => setMemPage(p => Math.max(0, p - 1))}
              >
                ← Ant.
              </button>
              <span id="mem-page-info" className="mono mem-page-pill">
                0x{start.toString(16).toUpperCase().padStart(addrDigits, '0')}–0x
                {end.toString(16).toUpperCase().padStart(addrDigits, '0')}
              </span>
              <button
                id="mem-page-next"
                type="button"
                className="btn"
                disabled={safePage >= totalPages - 1}
                onClick={() => setMemPage(p => Math.min(totalPages - 1, p + 1))}
              >
                Sig. →
              </button>
              <select
                id="mem-page-size"
                className="select-control mono"
                aria-label="Celdas por página"
                title="Celdas por página"
                value={memPageSize}
                onChange={e => {
                  const nextSize = Number(e.target.value) || 64;
                  setMemPageSize(nextSize);
                  setMemPage(Math.floor(safeSel / nextSize));
                }}
              >
                <option value={64}>64/pág</option>
                <option value={128}>128/pág</option>
                <option value={256}>256/pág</option>
              </select>
            </div>
            <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                id="mem-jump-addr"
                type="text"
                className="input-control mono"
                style={{ width: 68 }}
                placeholder="0x00"
                aria-label="Ir a dirección hexadecimal"
                value={jumpInput}
                onChange={e => setJumpInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    const addr = parseFlexNum(jumpInput);
                    if (addr === null) {
                      actions.showToast('Dirección inválida (usa ej. 0x20 o 32)', 'warn');
                      return;
                    }
                    jumpToAddress(addr);
                  }
                }}
              />
              <button
                id="mem-jump-btn"
                type="button"
                className="btn"
                onClick={() => {
                  const addr = parseFlexNum(jumpInput);
                  if (addr === null) {
                    actions.showToast('Dirección inválida (usa ej. 0x20 o 32)', 'warn');
                    return;
                  }
                  jumpToAddress(addr);
                }}
              >
                Ir Addr
              </button>
              <input
                id="mem-search-input"
                type="text"
                className="input-control mono"
                style={{ width: 126 }}
                placeholder="Buscar hex/ASCII"
                aria-label="Buscar valor o texto en memoria"
                value={searchInput}
                onChange={e => setSearchInput(e.target.value)}
                onKeyDown={e => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    runSearch();
                  }
                }}
              />
              <button id="mem-search-btn" type="button" className="btn" onClick={runSearch}>
                {lang === 'en' ? 'Find' : 'Buscar'}
              </button>
            </div>
          </div>

          <div className="mem-toolbar-row">
            <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                id="mem-pattern-select"
                className="select-control"
                aria-label="Patrón de llenado de memoria"
                value={patternSelect}
                onChange={e => setPatternSelect(e.target.value)}
              >
                <option value="zero">0x00 ({lang === 'en' ? 'Clear all' : 'Limpiar todo'})</option>
                <option value="ff">0xFF / Máx ({lang === 'en' ? 'All 1s' : 'Todo 1s'})</option>
                <option value="ramp">0, 1, 2… ({lang === 'en' ? 'Linear ramp' : 'Rampa lineal'})</option>
                <option value="fib">Fibonacci modular</option>
                <option value="checker">Alterno 0xA5 / 0x5A</option>
                <option value="random">PRNG Random</option>
                <option value="invert">{lang === 'en' ? 'Invert bits (~Mem)' : 'Invertir bits (~Mem)'}</option>
                <option value="doom">Mapa Dungeon DOOM 16×16</option>
              </select>
              <button
                id="mem-apply-pattern"
                type="button"
                className="btn btn-accent"
                onClick={() => applyPattern(patternSelect)}
              >
                {lang === 'en' ? 'Apply' : 'Aplicar Patrón'}
              </button>
            </div>
            <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
              <button
                id="mem-import-hex-btn"
                type="button"
                className="btn"
                title="Import .hex, .txt or .csv"
                onClick={() => importRef.current?.click()}
              >
                📂 Importar
              </button>
              <input
                ref={importRef}
                id="mem-import-file"
                type="file"
                accept=".hex,.txt,.csv"
                className="hidden"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) {
                    const reader = new FileReader();
                    reader.onload = ev => importMemoryText(String(ev.target?.result || ''));
                    reader.readAsText(file);
                  }
                  e.target.value = '';
                }}
              />
              <button
                id="mem-export-hex"
                type="button"
                className="btn"
                onClick={() => {
                  const rows: string[] = ['v2.0 raw'];
                  for (let i = 0; i < mem.length; i += 16) {
                    rows.push(
                      mem
                        .slice(i, i + 16)
                        .map(v => toUintN(v as PinSignal, b).toString(16).toUpperCase().padStart(hexDigits, '0'))
                        .join(' ')
                    );
                  }
                  const blob = new Blob([rows.join('\n')], { type: 'text/plain;charset=utf-8' });
                  const a = document.createElement('a');
                  const url = URL.createObjectURL(blob);
                  a.href = url;
                  a.download = `${(comp.label || comp.type).toLowerCase()}_mem.hex`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                  actions.showToast('Memoria exportada a .hex (v2.0 raw)');
                }}
              >
                💾 .hex
              </button>
              <button
                id="mem-export-csv"
                type="button"
                className="btn"
                onClick={() => {
                  const lines = ['addr,hex,dec,signed,ascii'];
                  for (let i = 0; i < mem.length; i++) {
                    const u = toUintN(mem[i] as PinSignal, b);
                    const s = toSignedN(u, b);
                    const c = Number(u & 0xffn);
                    const asc = c >= 32 && c <= 126 ? String.fromCharCode(c).replace(/"/g, '""') : '';
                    lines.push(
                      `0x${i.toString(16).toUpperCase().padStart(addrDigits, '0')},0x${u.toString(16).toUpperCase().padStart(hexDigits, '0')},${u.toString()},${s.toString()},"${asc}"`
                    );
                  }
                  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
                  const a = document.createElement('a');
                  const url = URL.createObjectURL(blob);
                  a.href = url;
                  a.download = `${(comp.label || comp.type).toLowerCase()}_mem.csv`;
                  a.click();
                  setTimeout(() => URL.revokeObjectURL(url), 1000);
                  actions.showToast('Memoria exportada a .csv');
                }}
              >
                📊 .csv
              </button>
              <button
                id="mem-copy-hex"
                type="button"
                className="btn"
                onClick={() => {
                  const dump = mem
                    .map(v => toUintN(v as PinSignal, b).toString(16).toUpperCase().padStart(hexDigits, '0'))
                    .join(' ');
                  actions.copyText(dump, 'Volcado hexadecimal copiado');
                }}
              >
                📋 Hex
              </button>
              <button
                id="mem-copy-ls"
                type="button"
                className="btn"
                title="Copiar línea mem= para LogicScript"
                onClick={() => {
                  let lastNonZero = -1;
                  for (let i = mem.length - 1; i >= 0; i--) {
                    if (toUintN(mem[i] as PinSignal, b) !== 0n) {
                      lastNonZero = i;
                      break;
                    }
                  }
                  if (lastNonZero < 0) {
                    actions.copyText('mem=0x0', 'Línea mem= copiada');
                    return;
                  }
                  const tokens: string[] = [];
                  let i = 0;
                  while (i <= lastNonZero) {
                    const cur = '0x' + toUintN(mem[i] as PinSignal, b).toString(16).toUpperCase();
                    let rep = 1;
                    while (
                      i + rep <= lastNonZero &&
                      '0x' + toUintN(mem[i + rep] as PinSignal, b).toString(16).toUpperCase() === cur
                    ) {
                      rep++;
                    }
                    tokens.push(rep > 2 ? `${cur}*${rep}` : Array(rep).fill(cur).join(','));
                    i += rep;
                  }
                  actions.copyText(`mem=${tokens.join(',')}`, 'Línea mem= comprimida para LogicScript v2 copiada');
                }}
              >
                📋 mem=
              </button>
            </div>
          </div>

          <div className="mem-range-bar">
            <span className="mem-range-lbl">{lang === 'en' ? 'Range Fill:' : 'Rango:'}</span>
            <input
              id="mem-fill-from"
              type="text"
              className="input-control mono"
              style={{ width: 64 }}
              value={fillFrom}
              aria-label={lang === 'en' ? 'Range start address' : 'Dirección inicial'}
              onChange={e => setFillFrom(e.target.value)}
            />
            <span style={{ color: 'var(--text-muted)' }}>→</span>
            <input
              id="mem-fill-to"
              type="text"
              className="input-control mono"
              style={{ width: 64 }}
              value={fillTo}
              aria-label={lang === 'en' ? 'Range end address' : 'Dirección final'}
              onChange={e => setFillTo(e.target.value)}
            />
            <span className="mem-range-lbl">=</span>
            <input
              id="mem-fill-val"
              type="text"
              className="input-control mono"
              style={{ width: 70 }}
              value={fillVal}
              aria-label={lang === 'en' ? 'Fill value' : 'Valor a rellenar'}
              onChange={e => setFillVal(e.target.value)}
            />
            <button id="mem-fill-range" type="button" className="btn" onClick={applyRangeFill}>
              {lang === 'en' ? 'Fill Slice' : 'Llenar Rango'}
            </button>
            <button
              id="mem-shift-left"
              type="button"
              className="btn"
              title={lang === 'en' ? 'Rotate memory -1 cell' : 'Rotar memoria -1 celda'}
              onClick={() => shiftMemory(-1)}
            >
              ⟲ -1
            </button>
            <button
              id="mem-shift-right"
              type="button"
              className="btn"
              title={lang === 'en' ? 'Rotate memory +1 cell' : 'Rotar memoria +1 celda'}
              onClick={() => shiftMemory(1)}
            >
              ⟳ +1
            </button>
          </div>

          <div className="mem-batch-bar">
            <input
              id="mem-batch-input"
              type="text"
              className="input-control mono"
              placeholder="Desde celda sel. (o 0x00): hex/dec (0F, 80, 255) o ASCII"
              aria-label="Secuencia hexadecimal o texto ASCII para programar memoria"
              value={batchInput}
              onChange={e => setBatchInput(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  document.getElementById('mem-load-batch')?.click();
                }
              }}
            />
            <button
              id="mem-load-batch"
              type="button"
              className="btn btn-accent"
              onClick={() => {
                const tokens = batchInput.trim().split(/[\s,;]+/).filter(Boolean);
                if (!tokens.length) return;
                let count = 0;
                actions.mutateCircuit(() => {
                  for (let i = 0; i < tokens.length && safeSel + i < size; i++) {
                    const tok = tokens[i];
                    try {
                      const val = /^0x/i.test(tok) || /[a-f]/i.test(tok) ? BigInt('0x' + tok.replace(/^0x/i, '')) : BigInt(tok);
                      mem[safeSel + i] = toUintN(val, b);
                      count++;
                    } catch {
                      // skip
                    }
                  }
                }, { saveHistory: true, evaluate: true });
                setCellDrafts({});
                actions.showToast(`${count} posiciones cargadas desde 0x${safeSel.toString(16).toUpperCase()}`);
              }}
            >
              Cargar Hex/Dec
            </button>
            <button
              id="mem-load-ascii"
              type="button"
              className="btn"
              onClick={() => {
                let count = 0;
                actions.mutateCircuit(() => {
                  for (let i = 0; i < batchInput.length && safeSel + i < size; i++) {
                    mem[safeSel + i] = toUintN(BigInt(batchInput.charCodeAt(i)), b);
                    count++;
                  }
                }, { saveHistory: true, evaluate: true });
                setCellDrafts({});
                actions.showToast(`${count} caracteres ASCII grabados desde 0x${safeSel.toString(16).toUpperCase()}`);
              }}
            >
              Cargar ASCII
            </button>
          </div>

          <div id="mem-hex-grid" style={{ maxHeight: 260, overflowY: 'auto' }}>
            <div className="mem-hex-table">
              {Array.from({ length: end - start + 1 }, (_, offset) => {
                const addr = start + offset;
                const nVal = toUintN(mem[addr] as PinSignal, b);
                const canonical = nVal.toString(16).toUpperCase().padStart(hexDigits, '0');
                const shown = cellDrafts[addr] !== undefined ? cellDrafts[addr] : canonical;
                const ascii = b === 8 && nVal >= 32n && nVal <= 126n ? ` '${String.fromCharCode(Number(nVal))}'` : '';
                const cls = [
                  'mem-cell',
                  lastWrite === addr ? 'written' : '',
                  readAddr === addr ? 'active-read' : '',
                  safeSel === addr ? 'selected-cell' : '',
                  matchedAddrs.has(addr) ? 'match-cell' : ''
                ]
                  .filter(Boolean)
                  .join(' ');
                return (
                  <label key={addr} className={cls} data-caddr={addr}>
                    <span className="mono">
                      0x{addr.toString(16).toUpperCase().padStart(addrDigits, '0')}
                      {ascii}
                    </span>
                    <input
                      ref={el => {
                        cellInputRefs.current[addr] = el;
                      }}
                      className="input-control mono"
                      maxLength={hexDigits}
                      value={shown}
                      onFocus={e => {
                        setSelectedAddr(addr);
                        e.currentTarget.select();
                      }}
                      onChange={e => {
                        const v = e.target.value;
                        setCellDrafts(prev => ({ ...prev, [addr]: v }));
                      }}
                      onBlur={e => {
                        const clean = e.target.value.trim().replace(/^0x/i, '');
                        let parsed = 0n;
                        try {
                          parsed = clean ? toUintN(BigInt('0x' + clean), b) : 0n;
                        } catch {
                          parsed = 0n;
                        }
                        actions.mutateCircuit(() => {
                          mem[addr] = parsed;
                        }, { saveHistory: true, evaluate: true });
                        setCellDrafts(prev => {
                          const next = { ...prev };
                          delete next[addr];
                          return next;
                        });
                      }}
                    />
                  </label>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'doom' && (
        <div id="mem-panel-doom" className="mem-panel" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="mem-toolbar-row">
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                id="mem-visual-dims"
                className="select-control mono"
                aria-label={lang === 'en' ? 'Grid dimensions' : 'Dimensiones del lienzo'}
                value={visualDimKey}
                onChange={e => setVisualDimKey(e.target.value as '8x8' | '16x16' | '16x12' | '32x24')}
              >
                <option value="8x8">8×8 Sprite (64)</option>
                <option value="16x16">16×16 Tilemap / DOOM (256)</option>
                <option value="16x12">16×12 Compact VGA (192)</option>
                <option value="32x24">32×24 LowRes Frame (768)</option>
              </select>
              <button
                id="mem-vmode-tilemap"
                type="button"
                className={`btn${visualMode === 'tilemap' ? ' btn-active' : ''}`}
                onClick={() => setVisualMode('tilemap')}
              >
                🧱 {lang === 'en' ? 'Free Tilemap (0–255)' : 'Tilemap Libre (0–255)'}
              </button>
              <button
                id="mem-vmode-rgb332"
                type="button"
                className={`btn${visualMode === 'rgb332' ? ' btn-active' : ''}`}
                onClick={() => setVisualMode('rgb332')}
              >
                🎨 Pintor VGA RGB332
              </button>
            </div>
            <div style={{ display: 'flex', gap: 5 }}>
              <button id="mem-doom-base" type="button" className="btn" onClick={() => applyPattern('doom')}>
                {lang === 'en' ? 'Load Base Map' : 'Cargar Dungeon Base'}
              </button>
              <button
                id="mem-doom-walls"
                type="button"
                className="btn"
                onClick={() => {
                  const paintV = visualMode === 'rgb332' ? rgbColorByte : Math.max(1, doomBrush);
                  actions.mutateCircuit(() => {
                    for (let y = 0; y < visualRows; y++) {
                      for (let x = 0; x < visualCols; x++) {
                        const idx = y * visualCols + x;
                        if (idx >= size) break;
                        if (x === 0 || y === 0 || x === visualCols - 1 || y === visualRows - 1) {
                          mem[idx] = toUintN(BigInt(paintV), b);
                        }
                      }
                    }
                  }, { saveHistory: true, evaluate: true });
                  actions.showToast(lang === 'en' ? 'Outer border painted' : 'Bordes cerrados con el pincel activo');
                }}
              >
                {lang === 'en' ? 'Close Borders' : 'Cerrar Bordes'}
              </button>
            </div>
          </div>

          {visualMode === 'tilemap' ? (
            <div className="mem-toolbar-row">
              <div className="doom-tile-palette">
                {DOOM_TILE_META.map(tile => (
                  <button
                    key={tile.id}
                    type="button"
                    className={`doom-brush-btn${doomBrush === tile.id ? ' active' : ''}`}
                    onClick={() => setDoomBrush(tile.id)}
                  >
                    <span className="doom-swatch" style={{ background: tile.color }} />
                    {tile.id} {tile.name.split(' ')[0]}
                  </button>
                ))}
              </div>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11 }}>
                <span>{lang === 'en' ? 'Custom ID (0–255):' : 'Valor Libre (0–255):'}</span>
                <input
                  id="mem-tile-custom-val"
                  type="number"
                  min={0}
                  max={255}
                  className="input-control mono"
                  style={{ width: 64 }}
                  value={doomBrush}
                  onChange={e => setDoomBrush(Math.max(0, Math.min(255, Number(e.target.value) || 0)))}
                />
              </label>
            </div>
          ) : (
            <div className="mem-rgb-bar">
              <span
                id="mem-rgb-preview"
                className="mem-rgb-swatch"
                style={{ background: rgb332ToCss(rgbColorByte) }}
                title={`0x${rgbColorByte.toString(16).toUpperCase().padStart(2, '0')}`}
              />
              <span className="mono" style={{ fontSize: 11, minWidth: 46 }}>
                0x{rgbColorByte.toString(16).toUpperCase().padStart(2, '0')}
              </span>
              <label className="mono" style={{ fontSize: 10.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                R:{rgbR}
                <input type="range" min={0} max={7} value={rgbR} onChange={e => setRgbR(Number(e.target.value))} />
              </label>
              <label className="mono" style={{ fontSize: 10.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                G:{rgbG}
                <input type="range" min={0} max={7} value={rgbG} onChange={e => setRgbG(Number(e.target.value))} />
              </label>
              <label className="mono" style={{ fontSize: 10.5, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                B:{rgbB}
                <input type="range" min={0} max={3} value={rgbB} onChange={e => setRgbB(Number(e.target.value))} />
              </label>
              <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                {RGB332_QUICK_SWATCHES.map(sw => (
                  <button
                    key={sw}
                    type="button"
                    className={`mem-rgb-mini${rgbColorByte === sw ? ' active' : ''}`}
                    style={{ background: rgb332ToCss(sw) }}
                    aria-label={`RGB332 0x${sw.toString(16).toUpperCase()}`}
                    onClick={() => {
                      setRgbR((sw >> 5) & 7);
                      setRgbG((sw >> 2) & 7);
                      setRgbB(sw & 3);
                    }}
                  />
                ))}
              </div>
            </div>
          )}

          {visualCols * visualRows > size && (
            <div style={{ fontSize: 11, color: 'var(--warn)' }}>
              {lang === 'en'
                ? `Notice: Grid truncated to memory capacity (${size} cells). Increase Address Bits in Inspector for full ${visualCols}×${visualRows}.`
                : `Aviso: cuadrícula recortada a la capacidad de la memoria (${size} celdas). Aumenta Bits Dirección en el Inspector para ver ${visualCols}×${visualRows} completos.`}
            </div>
          )}

          <div
            id="mem-doom-grid"
            className={`doom-map-grid${visualCols >= 24 ? ' dense' : ''}`}
            style={{ gridTemplateColumns: `repeat(${visualCols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: visualCellsCount }, (_, idx) => {
              const rawVal = Number(toUintN(mem[idx] as PinSignal, b)) & 0xff;
              const x = idx % visualCols;
              const y = Math.floor(idx / visualCols);
              const bg = visualMode === 'rgb332' ? rgb332ToCss(rawVal) : tilePreviewColor(rawVal);
              const cls = ['doom-tile', readAddr === idx ? 'reading' : '', safeSel === idx ? 'selected' : '']
                .filter(Boolean)
                .join(' ');
              return (
                <button
                  key={idx}
                  type="button"
                  className={cls}
                  title={`(${x},${y}) 0x${idx.toString(16).toUpperCase().padStart(addrDigits, '0')} = 0x${rawVal
                    .toString(16)
                    .toUpperCase()
                    .padStart(2, '0')} (${rawVal})`}
                  style={{ background: bg }}
                  onPointerDown={e => {
                    e.preventDefault();
                    setDoomPainting(true);
                    paintVisualCell(idx);
                  }}
                  onPointerEnter={() => {
                    setDoomCoordText(
                      `Pos (${x}, ${y}) • 0x${idx.toString(16).toUpperCase().padStart(addrDigits, '0')} = ${rawVal} (0x${rawVal
                        .toString(16)
                        .toUpperCase()
                        .padStart(2, '0')})`
                    );
                    if (doomPainting) paintVisualCell(idx);
                  }}
                >
                  {visualMode === 'tilemap' && visualCols <= 16 ? rawVal || '' : ''}
                </button>
              );
            })}
          </div>
          <div id="mem-doom-coord" className="mono" style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
            {doomCoordText}
          </div>
        </div>
      )}

      {activeTab === 'music' && (
        <div id="mem-panel-music" className="mem-panel" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="mem-toolbar-row mem-music-controls">
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
              <select
                id="mem-music-wave"
                className="select-control mono"
                aria-label="Tipo de onda"
                value={musicWave}
                onChange={e => setMusicWave(Number(e.target.value) || 0)}
              >
                <option value={0}>Onda 0: Cuadrada (SQR)</option>
                <option value={1}>Onda 1: Sierra (SAW)</option>
                <option value={2}>Onda 2: Triangular (TRI)</option>
                <option value={3}>Onda 3: Senoidal (SIN)</option>
              </select>

              <select
                id="mem-music-oct"
                className="select-control mono"
                aria-label={lang === 'en' ? 'Octave' : 'Octava'}
                value={musicOctave}
                onChange={e => setMusicOctave(Number(e.target.value) || 4)}
              >
                {[2, 3, 4, 5, 6].map(oct => (
                  <option key={oct} value={oct}>
                    {lang === 'en' ? `Octave ${oct}` : `Octava ${oct}`} (C{oct}–B{oct})
                  </option>
                ))}
              </select>

              <select
                id="mem-music-encoding"
                className="select-control mono"
                aria-label={lang === 'en' ? 'Audio format' : 'Formato de palabra'}
                value={musicEncoding}
                onChange={e => setMusicEncoding(e.target.value as MusicEncoding)}
              >
                <option value="tone16">TONE_GEN 16-bit</option>
                <option value="raw">Raw Hz (BUZZER)</option>
              </select>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}>
                <input
                  id="mem-music-gate"
                  type="checkbox"
                  checked={musicGate}
                  onChange={e => setMusicGate(e.target.checked)}
                />
                Gate
              </label>
            </div>

            <div style={{ display: 'flex', gap: 5, alignItems: 'center', flexWrap: 'wrap' }}>
              <input
                id="mem-music-hz"
                type="number"
                min={20}
                max={2000}
                className="input-control mono"
                style={{ width: 68 }}
                value={musicCustomHz}
                aria-label="Frecuencia Hz manual"
                onChange={e => setMusicCustomHz(e.target.value)}
              />
              <button
                id="mem-music-set-hz"
                type="button"
                className="btn"
                onClick={() => recordMusicHz(Math.max(20, Math.min(2000, Number(musicCustomHz) || 440)))}
              >
                {lang === 'en' ? 'Set Hz' : 'Grabar Hz'}
              </button>
              <button
                id="mem-music-audition"
                type="button"
                className="btn btn-accent"
                onClick={() => auditionPhrase(musicBase)}
              >
                ▶ {lang === 'en' ? 'Listen' : 'Escuchar'}
              </button>
            </div>
          </div>

          <div id="mem-music-notes" className="music-note-palette mem-piano-keys">
            <button
              type="button"
              className="btn music-note-btn"
              onClick={() => recordMusicHz(0)}
            >
              {lang === 'en' ? 'Rest (0)' : 'Silencio'}
            </button>
            {CHROMATIC_SEMITONES.map(s => {
              const midi = (musicOctave + 1) * 12 + s.semi;
              const hz = Math.round(440 * Math.pow(2, (midi - 69) / 12));
              const isSharp = s.nameEn.includes('#');
              return (
                <button
                  key={`${musicOctave}_${s.semi}`}
                  type="button"
                  className={`btn music-note-btn${isSharp ? ' sharp' : ''}`}
                  title={`${s.nameEn}${musicOctave} (${hz} Hz)`}
                  onClick={() => recordMusicHz(hz)}
                >
                  {lang === 'en' ? s.nameEn : s.nameEs}
                  {musicOctave} ({hz})
                </button>
              );
            })}
          </div>

          <div id="mem-music-list" className="music-step-list">
            {Array.from({ length: Math.min(16, size - musicBase) }, (_, k) => {
              const i = musicBase + k;
              const raw = Number(toUintN(mem[i] as PinSignal, b));
              const { freq, wave, gate } =
                musicEncoding === 'raw'
                  ? { freq: raw & 0xfff, wave: musicWave, gate: raw > 0 ? 1 : 0 }
                  : decodeMusicWord(raw);
              const noteMatch = MUSIC_NOTES.find(n => Math.abs(n.hz - freq) <= 2);
              const noteTxt =
                gate === 0 || freq === 0
                  ? lang === 'en'
                    ? '— Rest —'
                    : '— Silencio —'
                  : `${noteMatch ? noteMatch.label : `${freq} Hz`} · ${WAVE_NAMES[wave]}`;
              return (
                <button
                  key={i}
                  type="button"
                  className={`music-step-row${i === safeSel ? ' selected' : ''}${i === readAddr ? ' reading' : ''}`}
                  onClick={() => setSelectedAddr(i)}
                >
                  <span className="mono">0x{i.toString(16).toUpperCase().padStart(addrDigits, '0')}</span>
                  <span className="mono" style={{ color: 'var(--accent)' }}>
                    0x{raw.toString(16).toUpperCase().padStart(hexDigits, '0')}
                  </span>
                  <span>{noteTxt}</span>
                  <span className="mono" style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {gate ? 'ON' : 'OFF'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {activeTab === 'guide' && (
        <div id="mem-panel-guide" className="mem-panel">
          <div className="mem-guide-box">
            <div className="mem-guide-cards">
              <div className="mem-guide-card">
                <strong>1. ¿Qué son Direcciones y Valores?</strong>
                <span>
                  Piensa en la memoria como casilleros numerados (<span className="mono">0x00, 0x01…</span>). El pin{' '}
                  <span className="mono">addr</span> elige qué casillero leer, y la memoria entrega por{' '}
                  <span className="mono">q</span> el número guardado ahí.
                </span>
              </div>
              <div className="mem-guide-card">
                <strong>2. Textos ASCII y Colores RGB332</strong>
                <span>
                  Con ancho de 8 bits, cada número representa una letra ASCII (ej. <span className="mono">0x41='A'</span>) o
                  un color <span className="mono">RGB332</span> para <span className="mono">VGA_SCREEN</span> (3 bits Rojo, 3
                  Verde, 2 Azul). Usa la pestaña Pintor VGA para crear sprites sin calcular bytes.
                </span>
              </div>
              <div className="mem-guide-card">
                <strong>3. Formato Musical TONE_GEN (16b)</strong>
                <span>
                  Para sintetizadores, divide el bus de 16 bits con <span className="mono">SPLITTER split=12,2,1</span>:
                  bits <span className="mono">0..11</span> = Frecuencia Hz, <span className="mono">12..13</span> = Onda, bit{' '}
                  <span className="mono">14</span> = Gate.
                </span>
              </div>
              <div className="mem-guide-card">
                <strong>4. Mini-Programas RISC-16 (1 clic)</strong>
                <span style={{ display: 'flex', gap: 5, flexWrap: 'wrap', marginTop: 4 }}>
                  {RISC_PRESETS.map(p => (
                    <button
                      key={p.id}
                      id={`mem-risc-preset-${p.id}`}
                      type="button"
                      className="btn"
                      onClick={() => loadRiscPreset(p)}
                    >
                      ⚡ {lang === 'en' ? p.en : p.es}
                    </button>
                  ))}
                </span>
              </div>
            </div>
            <div id="mem-guide-disasm">
              <div className="mem-guide-grid mono">
                <div>
                  <span>Dirección:</span>{' '}
                  <strong>
                    0x{safeSel.toString(16).toUpperCase().padStart(addrDigits, '0')} ({safeSel})
                  </strong>
                </div>
                <div>
                  <span>Valor Hex / Dec:</span>{' '}
                  <strong>
                    {guideHex} / {selU.toString()}
                  </strong>
                </div>
                <div>
                  <span>Carácter ASCII:</span> <strong>{guideAscii}</strong>
                </div>
                <div>
                  <span>Color RGB332:</span>{' '}
                  <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <i
                      style={{
                        display: 'inline-block',
                        width: 14,
                        height: 14,
                        borderRadius: 4,
                        border: '1px solid #fff',
                        background: rgb332ToCss(lowByte)
                      }}
                    />{' '}
                    0x{lowByte.toString(16).toUpperCase().padStart(2, '0')}
                  </strong>
                </div>
                <div>
                  <span>Word Musical (16b):</span>{' '}
                  <strong>
                    {guideMusic.gate ? 'ON' : 'OFF'} · {guideMusic.freq}Hz · {WAVE_NAMES[guideMusic.wave]}
                  </strong>
                </div>
                <div>
                  <span>Instr. RISC-16:</span> <strong>{disassembleRisc16(guideVal & 0xffff)}</strong>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div id="mem-cell-detail" className="mem-cell-detail mono">
        Celda 0x{safeSel.toString(16).toUpperCase().padStart(addrDigits, '0')} ({safeSel}) | Hex: {guideHex} | Dec:{' '}
        {selU.toString()} | Signo: {selS.toString()} | Bin: {binShown} | ASCII: {selAscii}
      </div>
    </ModalShell>
  );
};
