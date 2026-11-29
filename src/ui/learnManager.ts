import { LEARNING_LESSONS, LearningLesson } from '../engine/lessons';
import { CustomICDef, LogicComponent, Wire } from '../engine/types';
import { LEARN_KEY, readStorageWithFallback } from './studioHelpers';

export interface LearnManagerHost {
  getCircuit: () => {
    components: LogicComponent[];
    wires: Wire[];
    customICs: CustomICDef[];
  };
  loadLessonCircuit: (built: { components: LogicComponent[]; wires: Wire[] }, lessonNum: number) => void;
  evaluateDeterministic: () => void;
  playResultSound: (ok: boolean) => void;
  onChange: () => void;
}

export class LearnManager {
  private done: Record<string, boolean> = {};
  private activeLesson: LearningLesson = LEARNING_LESSONS[0];
  private result: { ok: boolean; feedback: string } | null = null;
  private host: LearnManagerHost;

  constructor(host: LearnManagerHost) {
    this.host = host;
    try {
      this.done = JSON.parse(readStorageWithFallback(LEARN_KEY) || '{}') || {};
    } catch {
      this.done = {};
    }
  }

  getSnapshot() {
    return {
      activeId: this.activeLesson.id,
      done: { ...this.done },
      result: this.result
    };
  }

  selectLesson(id: string): void {
    const found = LEARNING_LESSONS.find(x => x.id === id);
    if (!found) return;
    this.activeLesson = found;
    this.result = null;
    this.host.onChange();
  }

  resetResult(): void {
    this.result = null;
    this.host.onChange();
  }

  loadStarter(): void {
    const built = this.activeLesson.buildStarter();
    this.result = null;
    this.host.loadLessonCircuit(built, this.activeLesson.num);
    this.host.onChange();
  }

  checkActive(): void {
    this.host.evaluateDeterministic();
    const { components, wires } = this.host.getCircuit();
    this.result = this.activeLesson.check(components, wires);
    if (this.result.ok) {
      this.done[this.activeLesson.id] = true;
      try {
        localStorage.setItem(LEARN_KEY, JSON.stringify(this.done));
      } catch {
        // ignore quota errors
      }
      this.host.playResultSound(true);
    } else {
      this.host.playResultSound(false);
    }
    this.host.onChange();
  }
}
