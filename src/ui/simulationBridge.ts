import {
  advanceClocks,
  evaluateCircuitDeterministic,
  evaluateSequentialEdges,
  solveNetwork
} from '../engine/simulator';
import {
  SimWorkerResponse,
  WorkerAudioTrigger,
  WorkerFramePayload,
  WorkerInputPatch,
  applyWorkerFrame,
  collectAudioTriggers,
  packWorkerGraph
} from '../engine/simWorkerProtocol';
import type { CustomICDef, LogicComponent, Wire } from '../engine/types';

export interface StepParams {
  dt: number;
  globalClockHz: number;
  clockMultiplier: number;
  turboMaxCycles: number;
  eco: boolean;
}

export class SimulationBridge {
  private worker: Worker | null = null;
  private workerReady = false;
  private inFlight = false;
  private inFlightSince = 0;
  private epoch = 0;
  private pendingFrame: WorkerFramePayload | null = null;
  private simTime = 0;
  private oscTimer = 0;
  private onAudio: (triggers: WorkerAudioTrigger[]) => void;
  private onStatusChange: (workerActive: boolean) => void;

  constructor(opts: {
    onAudio: (triggers: WorkerAudioTrigger[]) => void;
    onStatusChange: (workerActive: boolean) => void;
  }) {
    this.onAudio = opts.onAudio;
    this.onStatusChange = opts.onStatusChange;
    this.initWorker();
  }

  private initWorker(): void {
    if (typeof Worker === 'undefined') return;
    try {
      const w = new Worker(new URL('../engine/sim.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (ev: MessageEvent<SimWorkerResponse>) => {
        const msg = ev.data;
        if (!msg) return;
        if (msg.type === 'READY') {
          this.workerReady = true;
          this.onStatusChange(true);
          return;
        }
        if (msg.type === 'FRAME') {
          this.inFlight = false;
          if (msg.frame.epoch === this.epoch) {
            this.pendingFrame = msg.frame;
          }
          return;
        }
        if (msg.type === 'ERROR') {
          this.inFlight = false;
          this.workerReady = false;
          this.onStatusChange(false);
        }
      };
      w.onerror = () => {
        this.inFlight = false;
        this.workerReady = false;
        this.onStatusChange(false);
      };
      this.worker = w;
      w.postMessage({ type: 'PING' });
    } catch {
      this.worker = null;
      this.workerReady = false;
    }
  }

  isWorkerActive(): boolean {
    return this.workerReady;
  }

  syncGraph(
    components: LogicComponent[],
    wires: Wire[],
    customICs: CustomICDef[],
    globalClockHz: number
  ): void {
    this.epoch += 1;
    this.pendingFrame = null;
    this.inFlight = false;
    if (this.worker) {
      try {
        this.worker.postMessage({
          type: 'INIT_GRAPH',
          epoch: this.epoch,
          graphJson: packWorkerGraph(components, wires, customICs),
          globalClockHz,
          simTime: this.simTime
        });
      } catch {
        this.workerReady = false;
        this.onStatusChange(false);
      }
    }
  }

  pushInputPatch(comp: LogicComponent, globalClockHz: number): void {
    if (!this.worker || !this.workerReady) return;
    const patch: WorkerInputPatch = { compId: comp.id };
    const st = comp.internalState;
    if (
      comp.type === 'SWITCH' ||
      comp.type === 'BUTTON' ||
      comp.type === 'NUM_STEPPER' ||
      comp.type === 'DIP_SWITCH' ||
      comp.type === 'PULSE_GEN'
    ) {
      patch.value = st.value ?? 0;
    } else if (comp.type === 'HEX_KEY' || comp.type === 'HEX_KEY_N') {
      patch.hexVal = st.hexVal ?? 0;
    } else if (comp.type === 'ROTARY_ENC') {
      patch.encPos = Number(st.encPos ?? 0);
    } else if (comp.type === 'SLIDER_ADC') {
      patch.adcVal = typeof st.adcVal === 'number' || typeof st.adcVal === 'bigint' ? st.adcVal : 0;
    } else if (comp.type === 'GAMEPAD') {
      patch.gamepadBits = Number(st.gamepadBits ?? 0);
    } else if (comp.type === 'DIP_MATRIX_4X4') {
      patch.keypadVal = Number(st.keypadVal ?? 0);
      patch.keypadDown = Number(st.keypadDown ?? 0);
    } else if (comp.type === 'KEYBOARD_ASCII') {
      patch.lastKeyAscii = Number(st.lastKeyAscii ?? 0);
      patch.keyReady = Number(st.keyReady ?? 0);
    }

    try {
      this.worker.postMessage({
        type: 'PATCH_INPUTS',
        epoch: this.epoch,
        patches: [patch],
        globalClockHz
      });
    } catch {
      this.workerReady = false;
      this.onStatusChange(false);
    }
  }

  tick(
    components: LogicComponent[],
    wires: Wire[],
    customICs: CustomICDef[],
    params: StepParams
  ): boolean {
    if (this.worker && this.workerReady) {
      let appliedChanged = false;
      if (this.pendingFrame && this.pendingFrame.epoch === this.epoch) {
        const frame = this.pendingFrame;
        this.pendingFrame = null;
        applyWorkerFrame(components, wires, frame);
        this.simTime = frame.simTime;
        this.oscTimer = frame.oscillationTickTimer;
        if (frame.audioTriggers.length > 0) this.onAudio(frame.audioTriggers);
        appliedChanged = frame.simChanged;
      }

      // Recover from a stalled worker after 2 seconds
      const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
      if (this.inFlight && now - this.inFlightSince > 2000) {
        this.inFlight = false;
      }

      if (!this.inFlight) {
        this.inFlight = true;
        this.inFlightSince = now;
        try {
          this.worker.postMessage({
            type: 'STEP',
            epoch: this.epoch,
            dt: params.dt,
            globalClockHz: params.globalClockHz,
            clockMultiplier: params.clockMultiplier,
            turboMaxCycles: params.turboMaxCycles,
            eco: params.eco
          });
        } catch {
          this.inFlight = false;
          this.workerReady = false;
          this.onStatusChange(false);
        }
      }
      return appliedChanged;
    }

    // Synchronous fallback (unit tests, CSP-restricted browsers, or during worker startup)
    return this.stepSync(components, wires, customICs, params);
  }

  stepSync(
    components: LogicComponent[],
    wires: Wire[],
    customICs: CustomICDef[],
    params: StepParams
  ): boolean {
    const dt = params.dt;
    this.simTime += dt;
    let simChanged = false;
    const mult = params.clockMultiplier || 1;

    if (mult >= 1000) {
      const clocks = components.filter(c => c.type === 'CLOCK');
      const hasRaster = components.some(
        c => c.type === 'RAYCAST_CORE' || c.type === 'VGA_SCREEN' || c.type === 'ANIM32_GPU'
      );
      const maxCyc = Math.max(64, params.turboMaxCycles ?? (hasRaster ? 512 : 256));
      const targetCycles = params.eco ? Math.min(maxCyc, hasRaster ? 256 : 128) : maxCyc;
      const budgetMs = params.eco ? 4 : 8;
      const t0 = performance.now();
      for (let i = 0; i < targetCycles; i++) {
        for (const clk of clocks) clk.internalState.clockOut = 0;
        solveNetwork(components, wires, false, customICs);
        evaluateSequentialEdges(components);

        for (const clk of clocks) clk.internalState.clockOut = 1;
        solveNetwork(components, wires, false, customICs);
        if (evaluateSequentialEdges(components)) {
          solveNetwork(components, wires, false, customICs);
        }
        if ((i & 31) === 31 && performance.now() - t0 > budgetMs) break;
      }
      simChanged = clocks.length > 0;
    } else if (mult > 1) {
      const subDt = dt / mult;
      for (let i = 0; i < mult; i++) {
        if (advanceClocks(components, subDt, params.globalClockHz)) simChanged = true;
        solveNetwork(components, wires, false, customICs);
        if (evaluateSequentialEdges(components)) {
          simChanged = true;
          solveNetwork(components, wires, false, customICs);
        }
      }
    } else {
      simChanged = evaluateCircuitDeterministic(components, wires, dt, params.globalClockHz, customICs);
    }

    this.oscTimer += dt;
    if (this.oscTimer >= 0.08) {
      this.oscTimer = 0;
      const hasOsc = components.some(c => c.unstable);
      if (hasOsc) {
        for (const c of components) {
          if (c.unstable && c.type === 'NOT') {
            c.pinValues.out = c.pinValues.out === 1 ? 0 : 1;
          }
        }
        solveNetwork(components, wires, false, customICs);
        simChanged = true;
      }
    }

    const audio = collectAudioTriggers(components);
    if (audio.length > 0) this.onAudio(audio);

    return simChanged;
  }

  dispose(): void {
    if (this.worker) {
      this.worker.terminate();
      this.worker = null;
    }
    this.workerReady = false;
    this.inFlight = false;
    this.pendingFrame = null;
  }
}
