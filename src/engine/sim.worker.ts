import {
  advanceClocks,
  evaluateCircuitDeterministic,
  evaluateSequentialEdges,
  solveNetwork
} from './simulator';
import {
  SimWorkerRequest,
  SimWorkerResponse,
  applyWorkerInputPatch,
  extractWorkerFrame,
  unpackWorkerGraph
} from './simWorkerProtocol';
import type { CustomICDef, LogicComponent, Wire } from './types';

interface WorkerScopeMinimal {
  postMessage: (msg: SimWorkerResponse, transfer?: Transferable[]) => void;
  onmessage: ((ev: MessageEvent<SimWorkerRequest>) => void) | null;
}

const workerScope = self as unknown as WorkerScopeMinimal;

let workerEpoch = 0;
let components: LogicComponent[] = [];
let wires: Wire[] = [];
let customICs: CustomICDef[] = [];
let simTime = 0;
let oscillationTickTimer = 0;

function emitFrame(simChanged: boolean): void {
  const transfers: ArrayBuffer[] = [];
  const frame = extractWorkerFrame(
    components,
    wires,
    workerEpoch,
    simChanged,
    simTime,
    oscillationTickTimer,
    transfers
  );
  workerScope.postMessage({ type: 'FRAME', frame }, transfers);
}

workerScope.onmessage = (ev: MessageEvent<SimWorkerRequest>) => {
  const msg = ev.data;
  if (!msg) return;

  try {
    if (msg.type === 'PING') {
      workerScope.postMessage({ type: 'READY' });
      return;
    }

    if (msg.type === 'INIT_GRAPH') {
      workerEpoch = msg.epoch;
      simTime = msg.simTime;
      oscillationTickTimer = 0;
      const unpacked = unpackWorkerGraph(msg.graphJson);
      components = unpacked.components;
      wires = unpacked.wires;
      customICs = unpacked.customICs;
      if (msg.evaluate) {
        evaluateCircuitDeterministic(components, wires, 0, msg.globalClockHz, customICs);
        emitFrame(true);
      }
      return;
    }

    if (msg.type === 'PATCH_INPUTS') {
      if (msg.epoch !== workerEpoch) return;
      if (applyWorkerInputPatch(components, msg.patches)) {
        evaluateCircuitDeterministic(components, wires, 0, msg.globalClockHz, customICs);
        emitFrame(true);
      }
      return;
    }

    if (msg.type === 'STEP') {
      if (msg.epoch !== workerEpoch) return;

      const dt = msg.dt;
      if (msg.forceManualPulse) {
        for (const c of components) {
          if (c.type === 'CLOCK') {
            c.internalState.clockOut = c.internalState.clockOut === 1 ? 0 : 1;
          }
        }
        evaluateCircuitDeterministic(components, wires, 0, msg.globalClockHz, customICs);
        emitFrame(true);
        return;
      }

      simTime += dt;
      let simChanged = false;
      const mult = msg.clockMultiplier || 1;

      if (mult >= 1000) {
        const clocks = components.filter(c => c.type === 'CLOCK');
        const hasRaster = components.some(
          c => c.type === 'RAYCAST_CORE' || c.type === 'VGA_SCREEN' || c.type === 'ANIM32_GPU'
        );
        const maxCyc = Math.max(64, msg.turboMaxCycles || (hasRaster ? 512 : 256));
        const targetCycles = msg.eco ? Math.min(maxCyc, hasRaster ? 256 : 128) : maxCyc;
        const budgetMs = msg.eco ? 6 : 11;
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
          if (advanceClocks(components, subDt, msg.globalClockHz)) simChanged = true;
          solveNetwork(components, wires, false, customICs);
          if (evaluateSequentialEdges(components)) {
            simChanged = true;
            solveNetwork(components, wires, false, customICs);
          }
        }
      } else {
        simChanged = evaluateCircuitDeterministic(components, wires, dt, msg.globalClockHz, customICs);
      }

      oscillationTickTimer += dt;
      if (oscillationTickTimer >= 0.08) {
        oscillationTickTimer = 0;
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

      emitFrame(simChanged);
    }
  } catch (err) {
    workerScope.postMessage({
      type: 'ERROR',
      epoch: workerEpoch,
      message: err instanceof Error ? err.message : String(err)
    });
  }
};
