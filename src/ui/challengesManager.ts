import { createComponent } from '../engine/catalog';
import { CHALLENGES, ChallengeDef, ChallengeValidationResult, validateChallenge } from '../engine/challenges';
import { CustomICDef, LogicComponent, Wire } from '../engine/types';
import { CHAL_KEY, LEGACY_CHAL_KEY, readStorageWithFallback } from './studioHelpers';

export interface ChallengesManagerHost {
  getCircuit: () => {
    components: LogicComponent[];
    wires: Wire[];
    customICs: CustomICDef[];
  };
  getCanvasCenterWorld: () => { x: number; y: number };
  evaluateAndSave: () => void;
  onCelebrate: () => void;
  onFailSound: () => void;
  showToast: (msg: string, type?: 'info' | 'warn') => void;
  onChange: () => void;
}

export class ChallengesManager {
  private done: Record<string, boolean> = {};
  private activeChal: ChallengeDef | null = null;
  private result: ChallengeValidationResult | null = null;
  private host: ChallengesManagerHost;

  constructor(host: ChallengesManagerHost) {
    this.host = host;
    try {
      this.done = JSON.parse(readStorageWithFallback(CHAL_KEY, LEGACY_CHAL_KEY) || '{}') || {};
    } catch {
      this.done = {};
    }
  }

  getSnapshot() {
    return {
      activeId: this.activeChal ? this.activeChal.id : null,
      done: { ...this.done },
      result: this.result
    };
  }

  selectChallenge(id: string): void {
    this.activeChal = CHALLENGES.find(c => c.id === id) || null;
    this.result = null;
    this.host.onChange();
  }

  clearActive(): void {
    this.activeChal = null;
    this.result = null;
    this.host.onChange();
  }

  prepareCanvas(ch?: ChallengeDef): void {
    const target = ch || this.activeChal;
    if (!target) return;
    const { components } = this.host.getCircuit();
    const findLabeled = (name: string, types: string[]) =>
      components.find(c => types.includes(c.type) && (c.label || '').trim().toUpperCase() === name.toUpperCase());

    let added = 0;
    const make = (type: string, label: string, x: number, y: number) => {
      components.push(createComponent(type, x, y, { label }));
      added++;
    };
    const center = this.host.getCanvasCenterWorld();
    target.inputs.forEach((n, i) => {
      if (!findLabeled(n, ['SWITCH'])) {
        make('SWITCH', n, center.x - 220, center.y + (i - (target.inputs.length - 1) / 2) * 60);
      }
    });
    target.outputs.forEach((n, i) => {
      if (!findLabeled(n, ['LED', 'PROBE'])) {
        make('LED', n, center.x + 220, center.y + (i - (target.outputs.length - 1) / 2) * 60);
      }
    });

    if (added) {
      this.host.evaluateAndSave();
      this.host.showToast(`Lienzo preparado (${added} componentes)`);
    } else {
      this.host.showToast('Ya tienes todas las entradas y salidas');
    }
    this.host.onChange();
  }

  runValidation(): void {
    if (!this.activeChal) return;
    const { components, wires, customICs } = this.host.getCircuit();
    this.result = validateChallenge(this.activeChal, components, wires, customICs);

    if (this.result.ok) {
      const first = !this.done[this.activeChal.id];
      this.done[this.activeChal.id] = true;
      try {
        localStorage.setItem(CHAL_KEY, JSON.stringify(this.done));
      } catch {
        // ignore quota errors
      }
      this.host.onCelebrate();
      this.host.showToast(first ? '🎉 ¡Reto superado!' : '✔ Circuito correcto');
    } else if (!this.result.missing.length) {
      this.host.onFailSound();
      this.host.showToast('El circuito aún no cumple la tabla', 'warn');
    } else {
      this.host.showToast('Faltan entradas o salidas etiquetadas', 'warn');
    }
    this.host.onChange();
  }
}
