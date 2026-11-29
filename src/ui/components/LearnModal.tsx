import React from 'react';
import { LEARNING_LESSONS } from '../../engine/lessons';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface LearnModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const LearnModal: React.FC<LearnModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'learn-modal';
  const doneCount = LEARNING_LESSONS.filter(l => state.learnDone[l.id]).length;
  const activeIdx = Math.max(0, LEARNING_LESSONS.findIndex(l => l.id === state.learnActiveId));
  const lesson = LEARNING_LESSONS[activeIdx] || LEARNING_LESSONS[0];
  const nextLesson = activeIdx + 1 < LEARNING_LESSONS.length ? LEARNING_LESSONS[activeIdx + 1] : null;

  return (
    <ModalShell
      id="learn-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>🎓 Academia LogicStudio — Aprende desde 0</span>}
      closeLabel="Cerrar aprendizaje"
      wide
      maxWidth={820}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '11.5px', color: 'var(--text-secondary)' }}>
        <span id="learn-progress-text" className="mono" style={{ fontWeight: 800, color: 'var(--accent)' }}>
          {doneCount}/{LEARNING_LESSONS.length}
        </span>
        <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'var(--bg-input)', overflow: 'hidden' }}>
          <div
            id="learn-progress-fill"
            style={{
              height: '100%',
              width: `${(doneCount / LEARNING_LESSONS.length) * 100}%`,
              background: 'linear-gradient(90deg,var(--accent),var(--accent-secondary))',
              transition: 'width 0.35s ease'
            }}
          />
        </div>
      </div>

      <div className="learn-layout">
        <div id="learn-list" className="learn-sidebar">
          {LEARNING_LESSONS.map(l => {
            const isDone = Boolean(state.learnDone[l.id]);
            const isActive = lesson.id === l.id;
            return (
              <button
                key={l.id}
                type="button"
                className={`learn-step-btn${isDone ? ' done' : ''}${isActive ? ' active' : ''}`}
                onClick={() => actions.selectLesson(l.id)}
              >
                <span className="learn-step-num">{isDone ? '✓' : l.num}</span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                  <strong style={{ fontSize: '11.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {l.title}
                  </strong>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>{l.level}</span>
                </span>
              </button>
            );
          })}
        </div>

        <div id="learn-detail" className="learn-content">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <strong style={{ fontSize: '14.5px', color: 'var(--text-primary)' }}>
              Lección {lesson.num}: {lesson.title}
            </strong>
            <span className="beta-badge">{lesson.level}</span>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{lesson.summary}</p>
          <div className="learn-theory">
            {lesson.theory.map((p, idx) => (
              <p key={idx} style={{ margin: '0 0 6px 0' }}>
                • {p}
              </p>
            ))}
          </div>
          <div className="learn-goal-box">
            <strong>🎯 Objetivo práctico:</strong> {lesson.goalText}
          </div>
          <div className="learn-tip-box">
            💡 <strong>Pista:</strong> {lesson.tip}
          </div>

          {state.learnResult && (
            <div className={`learn-status-banner ${state.learnResult.ok ? 'ok' : 'bad'}`}>
              {state.learnResult.ok ? '✔ ' : '✖ '}
              {state.learnResult.feedback}
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>
            <button id="learn-load-starter" type="button" className="btn" onClick={actions.loadActiveLessonStarter}>
              📂 Cargar Plantilla
            </button>
            <button id="learn-check-btn" type="button" className="btn btn-accent" onClick={actions.checkActiveLesson}>
              ✓ Comprobar Lección
            </button>
            <button id="learn-go-canvas" type="button" className="btn" onClick={actions.closeModal}>
              Ir al Lienzo
            </button>
            {nextLesson && (
              <button
                id="learn-next-btn"
                type="button"
                className="btn"
                onClick={() => actions.selectLesson(nextLesson.id)}
              >
                Siguiente ({nextLesson.num}) →
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
