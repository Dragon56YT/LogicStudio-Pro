import {
  CustomICDef,
  LogicComponent,
  PinSignal,
  Wire,
  bit,
  deserializeCircuitData,
  serializeCircuitData,
  toUintN
} from './types';

export interface WorkerInputPatch {
  compId: string;
  value?: number | bigint;
  hexVal?: number | bigint;
  encPos?: number;
  adcVal?: number | bigint;
  gamepadBits?: number;
  lastKeyAscii?: number;
  keyReady?: number;
  clockOut?: number;
  keypadVal?: number;
  keypadDown?: number;
}

export interface WorkerAudioTrigger {
  kind: 'BUZZER' | 'TONE_GEN';
  hz: number;
  wave?: 'square' | 'sawtooth' | 'triangle' | 'sine';
}

export interface WorkerComponentSnapshot {
  id: string;
  pinValues: Record<string, PinSignal>;
  unstable?: boolean;
  clockOut?: number;
  clockTimer?: number;
  prevClk?: number;
  q?: number;
  qn?: number;
  reg?: number[];
  regBig?: bigint;
  count?: number;
  countBig?: bigint;
  regFile?: bigint[];
  stack?: bigint[];
  fifo?: bigint[];
  mem?: (number | bigint)[];
  lastWrite?: number;
  vgaVersion?: number;
  vgaFront?: Uint8Array;
  lcdChars?: number[];
  textLines?: string[];
  crcVal?: number;
  wdTimer?: number;
  debCount?: number;
  debStable?: number;
  swTicks?: number;
  fsmState?: number;
  ovf?: number;
  animScene?: number;
  animSubFrame?: number;
  animPx?: number;
  animPy?: number;
  animStep?: number;
  neoColors?: number[];
  xyPts?: number[];
  stepPos?: number;
  burstRem?: number;
  monoRem?: number;
  freqLatch?: number;
  keypadVal?: number;
  keypadDown?: number;
  subState?: {
    components: LogicComponent[];
    wires: Wire[];
  };
}

export interface WorkerWireSnapshot {
  id: string;
  signal: PinSignal;
  unstable?: boolean;
}

export interface WorkerFramePayload {
  epoch: number;
  simChanged: boolean;
  simTime: number;
  oscillationTickTimer: number;
  components: WorkerComponentSnapshot[];
  wires: WorkerWireSnapshot[];
  audioTriggers: WorkerAudioTrigger[];
}

export type SimWorkerRequest =
  | { type: 'PING' }
  | {
      type: 'INIT_GRAPH';
      epoch: number;
      graphJson: string;
      globalClockHz: number;
      simTime: number;
      evaluate?: boolean;
    }
  | {
      type: 'PATCH_INPUTS';
      epoch: number;
      patches: WorkerInputPatch[];
      globalClockHz: number;
    }
  | {
      type: 'STEP';
      epoch: number;
      dt: number;
      globalClockHz: number;
      clockMultiplier: number;
      turboMaxCycles: number;
      eco: boolean;
      forceManualPulse?: boolean;
    };

export type SimWorkerResponse =
  | { type: 'READY' }
  | { type: 'FRAME'; frame: WorkerFramePayload }
  | { type: 'ERROR'; epoch: number; message: string };

export function packWorkerGraph(
  components: LogicComponent[],
  wires: Wire[],
  customICs: CustomICDef[]
): string {
  return serializeCircuitData({ components, wires, customICs }, false);
}

export function unpackWorkerGraph(graphJson: string): {
  components: LogicComponent[];
  wires: Wire[];
  customICs: CustomICDef[];
} {
  const parsed = deserializeCircuitData<{
    components?: LogicComponent[];
    wires?: Wire[];
    customICs?: CustomICDef[];
  }>(graphJson);
  return {
    components: Array.isArray(parsed.components) ? parsed.components : [],
    wires: Array.isArray(parsed.wires) ? parsed.wires : [],
    customICs: Array.isArray(parsed.customICs) ? parsed.customICs : []
  };
}

export function collectAudioTriggers(components: LogicComponent[]): WorkerAudioTrigger[] {
  const out: WorkerAudioTrigger[] = [];
  for (const c of components) {
    if (c.type === 'BUZZER' && c.pinValues.in0 === 1) {
      out.push({ kind: 'BUZZER', hz: c.buzzerHz || 440 });
    } else if (c.type === 'TONE_GEN' && bit(c.pinValues.gate) === 1) {
      const hz = Number(toUintN(c.pinValues.freq, 12));
      if (hz >= 20) {
        const waves: Array<'square' | 'sawtooth' | 'triangle' | 'sine'> = [
          'square',
          'sawtooth',
          'triangle',
          'sine'
        ];
        const wIdx = Number(toUintN(c.pinValues.wave, 2)) & 3;
        out.push({ kind: 'TONE_GEN', hz, wave: waves[wIdx] });
      }
    }
  }
  return out;
}

export function extractWorkerFrame(
  components: LogicComponent[],
  wires: Wire[],
  epoch: number,
  simChanged: boolean,
  simTime: number,
  oscillationTickTimer: number,
  transferables?: ArrayBuffer[]
): WorkerFramePayload {
  const compSnaps: WorkerComponentSnapshot[] = components.map(c => {
    const st = c.internalState;
    const snap: WorkerComponentSnapshot = {
      id: c.id,
      pinValues: { ...c.pinValues },
      unstable: c.unstable
    };

    if (st.clockOut !== undefined) snap.clockOut = st.clockOut;
    if (st.clockTimer !== undefined) snap.clockTimer = st.clockTimer;
    if (st.prevClk !== undefined) snap.prevClk = st.prevClk;
    if (st.q !== undefined) snap.q = st.q;
    if (st.qn !== undefined) snap.qn = st.qn;
    if (Array.isArray(st.reg)) snap.reg = [...st.reg];
    if (st.regBig !== undefined) snap.regBig = st.regBig;
    if (st.count !== undefined) snap.count = st.count;
    if (st.countBig !== undefined) snap.countBig = st.countBig;
    if (Array.isArray(st.regFile)) snap.regFile = [...st.regFile];
    if (Array.isArray(st.stack)) snap.stack = [...st.stack];
    if (Array.isArray(st.fifo)) snap.fifo = [...st.fifo];
    if (st.lastWrite !== undefined) snap.lastWrite = st.lastWrite;
    if (st.vgaVersion !== undefined) snap.vgaVersion = st.vgaVersion;
    if (Array.isArray(st.lcdChars)) snap.lcdChars = [...st.lcdChars];
    if (Array.isArray(st.textLines)) snap.textLines = [...st.textLines];
    if (st.crcVal !== undefined) snap.crcVal = st.crcVal;
    if (st.wdTimer !== undefined) snap.wdTimer = st.wdTimer;
    if (st.debCount !== undefined) snap.debCount = st.debCount;
    if (st.debStable !== undefined) snap.debStable = st.debStable;
    if (st.swTicks !== undefined) snap.swTicks = st.swTicks;
    if (st.fsmState !== undefined) snap.fsmState = st.fsmState;
    if (st.ovf !== undefined) snap.ovf = st.ovf;
    if (st.animScene !== undefined) snap.animScene = st.animScene;
    if (st.animSubFrame !== undefined) snap.animSubFrame = st.animSubFrame;
    if (st.animPx !== undefined) snap.animPx = st.animPx;
    if (st.animPy !== undefined) snap.animPy = st.animPy;
    if (st.animStep !== undefined) snap.animStep = st.animStep;
    if (Array.isArray(st.neoColors)) snap.neoColors = [...st.neoColors];
    if (Array.isArray(st.xyPts)) snap.xyPts = [...st.xyPts];
    if (st.stepPos !== undefined) snap.stepPos = st.stepPos;
    if (st.burstRem !== undefined) snap.burstRem = st.burstRem;
    if (st.monoRem !== undefined) snap.monoRem = st.monoRem;
    if (st.freqLatch !== undefined) snap.freqLatch = st.freqLatch;
    if (st.keypadVal !== undefined) snap.keypadVal = st.keypadVal;
    if (st.keypadDown !== undefined) snap.keypadDown = st.keypadDown;

    if (st.mem !== undefined && (c.type === 'RAM_N' || c.type === 'DUAL_RAM_N')) {
      snap.mem = [...st.mem];
    }

    if (st.vgaFront instanceof Uint8Array) {
      const copy = new Uint8Array(st.vgaFront);
      snap.vgaFront = copy;
      if (transferables) transferables.push(copy.buffer);
    }

    if (c.type === 'CUSTOM_IC' && st.subState) {
      snap.subState = {
        components: st.subState.components.map(sc => ({
          ...sc,
          pinValues: { ...sc.pinValues },
          internalState: { ...sc.internalState }
        })),
        wires: st.subState.wires.map(sw => ({ ...sw }))
      };
    }

    return snap;
  });

  const wireSnaps: WorkerWireSnapshot[] = wires.map(w => ({
    id: w.id,
    signal: w.signal,
    unstable: w.unstable
  }));

  return {
    epoch,
    simChanged,
    simTime,
    oscillationTickTimer,
    components: compSnaps,
    wires: wireSnaps,
    audioTriggers: collectAudioTriggers(components)
  };
}

export function applyWorkerInputPatch(
  components: LogicComponent[],
  patches: WorkerInputPatch[]
): boolean {
  const byId = new Map(components.map(c => [c.id, c]));
  let touched = false;
  for (const p of patches) {
    const c = byId.get(p.compId);
    if (!c) continue;
    touched = true;
    if (p.value !== undefined) c.internalState.value = p.value;
    if (p.hexVal !== undefined) c.internalState.hexVal = p.hexVal;
    if (p.encPos !== undefined) c.internalState.encPos = p.encPos;
    if (p.adcVal !== undefined) c.internalState.adcVal = p.adcVal;
    if (p.gamepadBits !== undefined) c.internalState.gamepadBits = p.gamepadBits;
    if (p.lastKeyAscii !== undefined) c.internalState.lastKeyAscii = p.lastKeyAscii;
    if (p.keyReady !== undefined) c.internalState.keyReady = p.keyReady;
    if (p.clockOut !== undefined) c.internalState.clockOut = p.clockOut;
    if (p.keypadVal !== undefined) c.internalState.keypadVal = p.keypadVal;
    if (p.keypadDown !== undefined) c.internalState.keypadDown = p.keypadDown;
  }
  return touched;
}

export function applyWorkerFrame(
  components: LogicComponent[],
  wires: Wire[],
  frame: WorkerFramePayload
): void {
  const snapMap = new Map(frame.components.map(s => [s.id, s]));
  for (const c of components) {
    const snap = snapMap.get(c.id);
    if (!snap) continue;
    c.pinValues = snap.pinValues;
    c.unstable = Boolean(snap.unstable);

    const st = c.internalState;
    if (snap.clockOut !== undefined) st.clockOut = snap.clockOut;
    if (snap.clockTimer !== undefined) st.clockTimer = snap.clockTimer;
    if (snap.prevClk !== undefined) st.prevClk = snap.prevClk;
    if (snap.q !== undefined) st.q = snap.q;
    if (snap.qn !== undefined) st.qn = snap.qn;
    if (snap.reg !== undefined) st.reg = snap.reg;
    if (snap.regBig !== undefined) st.regBig = snap.regBig;
    if (snap.count !== undefined) st.count = snap.count;
    if (snap.countBig !== undefined) st.countBig = snap.countBig;
    if (snap.regFile !== undefined) st.regFile = snap.regFile;
    if (snap.stack !== undefined) st.stack = snap.stack;
    if (snap.fifo !== undefined) st.fifo = snap.fifo;
    if (snap.mem !== undefined) st.mem = snap.mem;
    if (snap.lastWrite !== undefined) st.lastWrite = snap.lastWrite;
    if (snap.vgaVersion !== undefined) st.vgaVersion = snap.vgaVersion;
    if (snap.lcdChars !== undefined) st.lcdChars = snap.lcdChars;
    if (snap.textLines !== undefined) st.textLines = snap.textLines;
    if (snap.crcVal !== undefined) st.crcVal = snap.crcVal;
    if (snap.wdTimer !== undefined) st.wdTimer = snap.wdTimer;
    if (snap.debCount !== undefined) st.debCount = snap.debCount;
    if (snap.debStable !== undefined) st.debStable = snap.debStable;
    if (snap.swTicks !== undefined) st.swTicks = snap.swTicks;
    if (snap.fsmState !== undefined) st.fsmState = snap.fsmState;
    if (snap.ovf !== undefined) st.ovf = snap.ovf;
    if (snap.animScene !== undefined) st.animScene = snap.animScene;
    if (snap.animSubFrame !== undefined) st.animSubFrame = snap.animSubFrame;
    if (snap.animPx !== undefined) st.animPx = snap.animPx;
    if (snap.animPy !== undefined) st.animPy = snap.animPy;
    if (snap.animStep !== undefined) st.animStep = snap.animStep;
    if (snap.neoColors !== undefined) st.neoColors = snap.neoColors;
    if (snap.xyPts !== undefined) st.xyPts = snap.xyPts;
    if (snap.stepPos !== undefined) st.stepPos = snap.stepPos;
    if (snap.burstRem !== undefined) st.burstRem = snap.burstRem;
    if (snap.monoRem !== undefined) st.monoRem = snap.monoRem;
    if (snap.freqLatch !== undefined) st.freqLatch = snap.freqLatch;
    if (snap.keypadVal !== undefined) st.keypadVal = snap.keypadVal;
    if (snap.keypadDown !== undefined) st.keypadDown = snap.keypadDown;
    if (snap.vgaFront instanceof Uint8Array) {
      if (st.vgaFront instanceof Uint8Array && st.vgaFront.length === snap.vgaFront.length) {
        st.vgaFront.set(snap.vgaFront);
      } else {
        st.vgaFront = new Uint8Array(snap.vgaFront);
      }
    }
    if (snap.subState) {
      st.subState = snap.subState;
    }
  }

  const wireSnapMap = new Map(frame.wires.map(w => [w.id, w]));
  for (const w of wires) {
    const ws = wireSnapMap.get(w.id);
    if (!ws) continue;
    w.signal = ws.signal;
    w.unstable = ws.unstable;
  }
}
