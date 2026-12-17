import { sanitizeCircuitGraph } from '../engine/catalog';
import {
  CustomICDef,
  LogicComponent,
  Wire,
  deserializeCircuitData,
  exportLsProData,
  genId,
  serializeCircuitData
} from '../engine/types';

export const PROJECTS_INDEX_KEY = 'logicstudio_pro_v1_projects_index';
export const PROJECT_DATA_PREFIX = 'logicstudio_pro_v1_project_';
export const ACTIVE_PROJECT_KEY = 'logicstudio_pro_v1_active_project';

export interface StorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface ProjectMeta {
  id: string;
  name: string;
  createdAt: string;
  updatedAt: string;
  componentCount: number;
  wireCount: number;
  customIcCount: number;
}

export interface CircuitSnapshotData {
  components: LogicComponent[];
  wires: Wire[];
  customICs: CustomICDef[];
}

export interface ProjectSaveResult {
  ok: boolean;
  project?: ProjectMeta;
  error?: 'quota' | 'unknown';
}

export interface ProjectLoadResult {
  ok: boolean;
  meta?: ProjectMeta;
  circuit?: CircuitSnapshotData;
  corrupted?: boolean;
}

function getDefaultStorage(): StorageAdapter {
  return {
    getItem: key => localStorage.getItem(key),
    setItem: (key, value) => localStorage.setItem(key, value),
    removeItem: key => localStorage.removeItem(key)
  };
}

function isQuotaError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const name = (err as { name?: string }).name || '';
  return name === 'QuotaExceededError' || name === 'NS_ERROR_DOM_QUOTA_REACHED';
}

export function computeCircuitHash(circuit: CircuitSnapshotData): string {
  const canonicalComponents = circuit.components.map(c => {
    const st = c.internalState;
    return {
      id: c.id,
      type: c.type,
      x: c.x,
      y: c.y,
      rot: c.rot,
      flip: c.flip,
      bits: c.bits,
      addrBits: c.addrBits,
      inputCount: c.inputCount,
      tunnelTag: c.tunnelTag,
      tunnelDir: c.tunnelDir,
      splitWidths: c.splitWidths,
      sliceHi: c.sliceHi,
      sliceLo: c.sliceLo,
      signedMode: c.signedMode,
      modBase: c.modBase,
      rayConfig: c.rayConfig,
      groupId: c.groupId,
      groupName: c.groupName,
      groupColor: c.groupColor,
      label: c.label,
      noteText: c.noteText,
      color: c.color,
      freqHz: c.freqHz,
      buzzerHz: c.buzzerHz,
      probe: c.probe,
      icDefId: c.icDefId,
      icSnapshot: c.icSnapshot,
      userState: {
        value: st?.value ?? 0,
        hexVal: st?.hexVal ?? 0,
        encPos: st?.encPos ?? 0,
        adcVal: st?.adcVal ?? 0,
        seqBits: st?.seqBits,
        fsm: st?.fsm
      }
    };
  });

  const canonicalWires = circuit.wires.map(w => ({
    id: w.id,
    fromCompId: w.fromCompId,
    fromPinId: w.fromPinId,
    toCompId: w.toCompId,
    toPinId: w.toPinId,
    width: w.width,
    waypoints: w.waypoints,
    curveOffset: w.curveOffset,
    customColor: w.customColor
  }));

  return JSON.stringify(
    {
      components: canonicalComponents,
      wires: canonicalWires,
      customICs: circuit.customICs
    },
    (_k, val) => (typeof val === 'bigint' ? `__BIGINT__:${val.toString()}` : val)
  );
}

export class ProjectManager {
  private storage: StorageAdapter;
  private projects: ProjectMeta[] = [];
  private activeProjectId: string | null = null;
  private savedHash = '';
  public corruptionRecovered = false;

  constructor(storage?: StorageAdapter) {
    this.storage = storage || getDefaultStorage();
    this.reloadIndex();
  }

  reloadIndex(): { projects: ProjectMeta[]; corruptionRecovered: boolean } {
    this.corruptionRecovered = false;
    try {
      const raw = this.storage.getItem(PROJECTS_INDEX_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          this.projects = parsed.filter(
            (p): p is ProjectMeta =>
              Boolean(p && typeof p === 'object' && typeof p.id === 'string' && typeof p.name === 'string')
          );
        } else {
          this.projects = [];
          this.corruptionRecovered = true;
        }
      } else {
        this.projects = [];
      }
    } catch {
      this.projects = [];
      this.corruptionRecovered = true;
    }

    try {
      const activeRaw = this.storage.getItem(ACTIVE_PROJECT_KEY);
      if (activeRaw && this.projects.some(p => p.id === activeRaw)) {
        this.activeProjectId = activeRaw;
      } else {
        this.activeProjectId = null;
      }
    } catch {
      this.activeProjectId = null;
    }

    return {
      projects: this.listProjects(),
      corruptionRecovered: this.corruptionRecovered
    };
  }

  listProjects(): ProjectMeta[] {
    return [...this.projects].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  getActiveProjectId(): string | null {
    return this.activeProjectId;
  }

  getActiveProjectMeta(): ProjectMeta | null {
    if (!this.activeProjectId) return null;
    return this.projects.find(p => p.id === this.activeProjectId) || null;
  }

  setSavedBaseline(circuit: CircuitSnapshotData): void {
    this.savedHash = computeCircuitHash(circuit);
  }

  hasUnsavedChanges(circuit: CircuitSnapshotData): boolean {
    if (!this.savedHash) return false;
    return computeCircuitHash(circuit) !== this.savedHash;
  }

  clearActiveProjectBinding(): void {
    this.activeProjectId = null;
    try {
      this.storage.removeItem(ACTIVE_PROJECT_KEY);
    } catch {
      // ignore
    }
  }

  private persistIndex(): { ok: boolean; error?: 'quota' | 'unknown' } {
    try {
      this.storage.setItem(PROJECTS_INDEX_KEY, JSON.stringify(this.projects));
      if (this.activeProjectId) {
        this.storage.setItem(ACTIVE_PROJECT_KEY, this.activeProjectId);
      } else {
        this.storage.removeItem(ACTIVE_PROJECT_KEY);
      }
      return { ok: true };
    } catch (err) {
      return { ok: false, error: isQuotaError(err) ? 'quota' : 'unknown' };
    }
  }

  createProject(name: string, circuit: CircuitSnapshotData): ProjectSaveResult {
    const cleanName = (name || '').trim().slice(0, 48) || 'Proyecto sin título';
    const now = new Date().toISOString();
    const id = genId('proj');
    const meta: ProjectMeta = {
      id,
      name: cleanName,
      createdAt: now,
      updatedAt: now,
      componentCount: circuit.components.length,
      wireCount: circuit.wires.length,
      customIcCount: circuit.customICs.length
    };

    try {
      const payload = serializeCircuitData(
        {
          components: circuit.components,
          wires: circuit.wires,
          customICs: circuit.customICs
        },
        false
      );
      this.storage.setItem(`${PROJECT_DATA_PREFIX}${id}`, payload);
      this.projects.push(meta);
      this.activeProjectId = id;
      const idxRes = this.persistIndex();
      if (!idxRes.ok) {
        this.projects = this.projects.filter(p => p.id !== id);
        return { ok: false, error: idxRes.error };
      }
      this.setSavedBaseline(circuit);
      return { ok: true, project: meta };
    } catch (err) {
      return { ok: false, error: isQuotaError(err) ? 'quota' : 'unknown' };
    }
  }

  saveProject(id: string | null, circuit: CircuitSnapshotData, fallbackName?: string): ProjectSaveResult {
    const targetId = id || this.activeProjectId;
    if (!targetId) {
      return this.createProject(fallbackName || 'Proyecto Principal', circuit);
    }
    const existing = this.projects.find(p => p.id === targetId);
    if (!existing) {
      return this.createProject(fallbackName || 'Proyecto Principal', circuit);
    }

    const updated: ProjectMeta = {
      ...existing,
      updatedAt: new Date().toISOString(),
      componentCount: circuit.components.length,
      wireCount: circuit.wires.length,
      customIcCount: circuit.customICs.length
    };

    try {
      const payload = serializeCircuitData(
        {
          components: circuit.components,
          wires: circuit.wires,
          customICs: circuit.customICs
        },
        false
      );
      this.storage.setItem(`${PROJECT_DATA_PREFIX}${existing.id}`, payload);
      this.projects = this.projects.map(p => (p.id === existing.id ? updated : p));
      this.activeProjectId = existing.id;
      const idxRes = this.persistIndex();
      if (!idxRes.ok) return { ok: false, error: idxRes.error };
      this.setSavedBaseline(circuit);
      return { ok: true, project: updated };
    } catch (err) {
      return { ok: false, error: isQuotaError(err) ? 'quota' : 'unknown' };
    }
  }

  loadProject(id: string): ProjectLoadResult {
    const meta = this.projects.find(p => p.id === id);
    if (!meta) return { ok: false, corrupted: false };
    try {
      const raw = this.storage.getItem(`${PROJECT_DATA_PREFIX}${id}`);
      if (!raw) return { ok: false, corrupted: true };
      const parsed = deserializeCircuitData<{
        components?: unknown[];
        wires?: unknown[];
        customICs?: unknown[];
      }>(raw);
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || !Array.isArray(parsed.components)) {
        return { ok: false, corrupted: true };
      }
      const clean = sanitizeCircuitGraph(parsed);
      this.activeProjectId = id;
      this.persistIndex();
      this.setSavedBaseline(clean);
      return {
        ok: true,
        meta,
        circuit: clean
      };
    } catch {
      return { ok: false, corrupted: true };
    }
  }

  renameProject(id: string, newName: string): ProjectMeta | null {
    const clean = (newName || '').trim().slice(0, 48);
    if (!clean) return null;
    let updated: ProjectMeta | null = null;
    this.projects = this.projects.map(p => {
      if (p.id !== id) return p;
      updated = { ...p, name: clean, updatedAt: new Date().toISOString() };
      return updated;
    });
    if (updated) this.persistIndex();
    return updated;
  }

  duplicateProject(id: string, copySuffix = ' (Copia)'): ProjectSaveResult {
    const srcMeta = this.projects.find(p => p.id === id);
    if (!srcMeta) return { ok: false, error: 'unknown' };
    const loaded = this.loadProject(id);
    if (!loaded.ok || !loaded.circuit) {
      return { ok: false, error: 'unknown' };
    }
    const baseName = `${srcMeta.name}${copySuffix}`.slice(0, 48);
    return this.createProject(baseName, loaded.circuit);
  }

  deleteProject(id: string): boolean {
    const exists = this.projects.some(p => p.id === id);
    if (!exists) return false;
    this.projects = this.projects.filter(p => p.id !== id);
    if (this.activeProjectId === id) {
      this.activeProjectId = null;
    }
    try {
      this.storage.removeItem(`${PROJECT_DATA_PREFIX}${id}`);
    } catch {
      // ignore
    }
    this.persistIndex();
    return true;
  }

  exportProjectLsPro(id: string): { filename: string; payload: string } | null {
    const meta = this.projects.find(p => p.id === id);
    if (!meta) return null;
    const raw = this.storage.getItem(`${PROJECT_DATA_PREFIX}${id}`);
    if (!raw) return null;
    try {
      const parsed = deserializeCircuitData<{
        components?: unknown[];
        wires?: unknown[];
        customICs?: unknown[];
      }>(raw);
      const clean = sanitizeCircuitGraph(parsed);
      const safeName =
        meta.name
          .trim()
          .replace(/[\\/:*?"<>|]+/g, '_')
          .replace(/\s+/g, '_')
          .slice(0, 48) || 'proyecto';
      return {
        filename: `${safeName}.lspro`,
        payload: exportLsProData({
          components: clean.components,
          wires: clean.wires,
          customICs: clean.customICs
        })
      };
    } catch {
      return null;
    }
  }
}
