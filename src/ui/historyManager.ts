import {
  CustomICDef,
  LogicComponent,
  Wire,
  deserializeCircuitData,
  serializeCircuitData
} from '../engine/types';
import { AUTOSAVE_KEY } from './studioHelpers';

export interface HistoryHost {
  getCircuit: () => {
    components: LogicComponent[];
    wires: Wire[];
    customICs: CustomICDef[];
  };
  applyRestoredCircuit: (data: {
    components: LogicComponent[];
    wires: Wire[];
    customICs: CustomICDef[];
  }) => void;
  isEcoMode: () => boolean;
  onStatusChanged: () => void;
}

export class HistoryManager {
  private history: string[] = [];
  private historyIndex = -1;
  private exportedIndex = 0;
  private autosaveTimer: ReturnType<typeof setTimeout> | null = null;
  private autosaveText = '💾 Autoguardado activo';
  private autosaveFlashKey = 0;
  private host: HistoryHost;

  constructor(host: HistoryHost) {
    this.host = host;
  }

  canUndo(): boolean {
    return this.historyIndex > 0;
  }

  canRedo(): boolean {
    return this.historyIndex < this.history.length - 1;
  }

  hasUnexportedChanges(): boolean {
    if (this.history.length === 0) return false;
    return this.historyIndex !== this.exportedIndex;
  }

  getAutosaveInfo(): { text: string; flashKey: number } {
    return { text: this.autosaveText, flashKey: this.autosaveFlashKey };
  }

  markExported(): void {
    this.exportedIndex = this.historyIndex;
    this.host.onStatusChanged();
  }

  reset(initialSnap?: string): void {
    this.history = [];
    this.historyIndex = -1;
    this.exportedIndex = 0;
    if (initialSnap !== undefined) {
      this.history.push(initialSnap);
      this.historyIndex = 0;
      this.exportedIndex = 0;
    }
    this.host.onStatusChanged();
  }

  saveSnapshot(markAsBaseline = false): void {
    const { components, wires, customICs } = this.host.getCircuit();
    const snap = serializeCircuitData({ components, wires, customICs });
    if (this.history[this.historyIndex] === snap) {
      this.host.onStatusChanged();
      return;
    }
    this.history = this.history.slice(0, this.historyIndex + 1);
    this.history.push(snap);
    if (this.history.length > 50) {
      this.history.shift();
      this.exportedIndex = Math.max(-1, this.exportedIndex - 1);
    }
    this.historyIndex = this.history.length - 1;
    if (markAsBaseline) {
      this.exportedIndex = this.historyIndex;
    }
    this.scheduleAutosave(snap);
    this.host.onStatusChanged();
  }

  restoreSnapshot(snapStr: string): boolean {
    try {
      const data = deserializeCircuitData<{
        components?: LogicComponent[];
        wires?: Wire[];
        customICs?: CustomICDef[];
      }>(snapStr);
      if (!data || typeof data !== 'object' || Array.isArray(data) || !Array.isArray(data.components)) {
        return false;
      }
      this.host.applyRestoredCircuit({
        components: data.components,
        wires: Array.isArray(data.wires) ? data.wires : [],
        customICs: Array.isArray(data.customICs) ? data.customICs : []
      });
      this.scheduleAutosave(snapStr);
      this.host.onStatusChanged();
      return true;
    } catch {
      return false;
    }
  }

  undo(): boolean {
    if (!this.canUndo()) return false;
    this.historyIndex--;
    this.restoreSnapshot(this.history[this.historyIndex]);
    return true;
  }

  redo(): boolean {
    if (!this.canRedo()) return false;
    this.historyIndex++;
    this.restoreSnapshot(this.history[this.historyIndex]);
    return true;
  }

  flushNow(): void {
    try {
      const { components, wires, customICs } = this.host.getCircuit();
      localStorage.setItem(
        AUTOSAVE_KEY,
        serializeCircuitData({ components, wires, customICs })
      );
    } catch {
      // ignore storage quota errors
    }
  }

  dispose(): void {
    if (this.autosaveTimer) {
      clearTimeout(this.autosaveTimer);
      this.autosaveTimer = null;
    }
  }

  private scheduleAutosave(snap: string): void {
    if (this.autosaveTimer) clearTimeout(this.autosaveTimer);
    this.autosaveTimer = setTimeout(() => {
      let saved = true;
      try {
        localStorage.setItem(AUTOSAVE_KEY, snap);
      } catch {
        saved = false;
      }
      this.autosaveText = saved
        ? `💾 Guardado ${new Date().toLocaleTimeString()}`
        : '⚠ Sin autoguardado';
      this.autosaveFlashKey += 1;
      this.host.onStatusChanged();
    }, this.host.isEcoMode() ? 1600 : 600);
  }
}
