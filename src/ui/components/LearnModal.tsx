import React, { useMemo, useState } from 'react';
import { LEARNING_LESSONS, LessonTrack, getLocalizedLesson } from '../../engine/lessons';
import { t, translateLessonLevel } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';
import { LearnVisualAid } from './LearnVisualAid';
import { ModalShell } from './ModalShell';

interface LearnModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

type TrackFilter = 'ALL' | LessonTrack;

export const LearnModal: React.FC<LearnModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'learn-modal';
  const lang = state.language;
  const [trackFilter, setTrackFilter] = useState<TrackFilter>('ALL');

  const doneCount = LEARNING_LESSONS.filter(l => state.learnDone[l.id]).length;
  const filteredLessons = useMemo(
    () => (trackFilter === 'ALL' ? LEARNING_LESSONS : LEARNING_LESSONS.filter(l => l.track === trackFilter)),
    [trackFilter]
  );

  const activeIdx = Math.max(0, LEARNING_LESSONS.findIndex(l => l.id === state.learnActiveId));
  const rawLesson = LEARNING_LESSONS[activeIdx] || LEARNING_LESSONS[0];
  const lesson = getLocalizedLesson(rawLesson, lang);
  const nextRaw = activeIdx + 1 < LEARNING_LESSONS.length ? LEARNING_LESSONS[activeIdx + 1] : null;

  const trackTabs: Array<{ id: TrackFilter; label: string }> = [
    { id: 'ALL', label: t(lang, 'learn.trackAll') },
    { id: 'fundamentos', label: t(lang, 'learn.trackFund') },
    { id: 'combinacional', label: t(lang, 'learn.trackComb') },
    { id: 'secuencial', label: t(lang, 'learn.trackSeq') },
    { id: 'sistemas', label: t(lang, 'learn.trackSys') }
  ];

  return (
    <ModalShell
      id="learn-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>{t(lang, 'learn.title')}</span>}
      closeLabel={t(lang, 'common.close')}
      wide
      maxWidth={880}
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

      <div id="learn-tracks" className="learn-track-bar" role="tablist">
        {trackTabs.map(tab => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={trackFilter === tab.id}
            className={`learn-track-pill${trackFilter === tab.id ? ' active' : ''}`}
            onClick={() => {
              setTrackFilter(tab.id);
              const matching = tab.id === 'ALL' ? LEARNING_LESSONS : LEARNING_LESSONS.filter(l => l.track === tab.id);
              if (matching.length > 0 && !matching.some(l => l.id === rawLesson.id)) {
                actions.selectLesson(matching[0].id);
              }
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="learn-layout">
        <div id="learn-list" className="learn-sidebar">
          {filteredLessons.map(raw => {
            const loc = getLocalizedLesson(raw, lang);
            const isDone = Boolean(state.learnDone[raw.id]);
            const isActive = rawLesson.id === raw.id;
            return (
              <button
                key={raw.id}
                type="button"
                className={`learn-step-btn${isDone ? ' done' : ''}${isActive ? ' active' : ''}`}
                onClick={() => actions.selectLesson(raw.id)}
              >
                <span className="learn-step-num">{isDone ? '✓' : raw.num}</span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 0 }}>
                  <strong style={{ fontSize: '11.5px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {loc.title}
                  </strong>
                  <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                    {translateLessonLevel(raw.level, lang)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div id="learn-detail" className="learn-content">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <strong style={{ fontSize: '14.5px', color: 'var(--text-primary)' }}>
              {lang === 'en' ? `Lesson ${lesson.num}` : `Lección ${lesson.num}`}: {lesson.title}
            </strong>
            <span className="beta-badge">{translateLessonLevel(lesson.level, lang)}</span>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-secondary)', margin: 0 }}>{lesson.summary}</p>

          <LearnVisualAid lesson={rawLesson} lang={lang} />

          <div className="learn-theory">
            {lesson.theory.map((p, idx) => (
              <p key={idx} style={{ margin: '0 0 6px 0' }}>
                • {p}
              </p>
            ))}
          </div>
          <div className="learn-goal-box">
            <strong>{lang === 'en' ? '🎯 Practical Goal:' : '🎯 Objetivo práctico:'}</strong> {lesson.goalText}
          </div>
          <div className="learn-tip-box">
            💡 <strong>{lang === 'en' ? 'Hint:' : 'Pista:'}</strong> {lesson.tip}
          </div>

          {state.learnResult && (
            <div className={`learn-status-banner ${state.learnResult.ok ? 'ok' : 'bad'}`}>
              {state.learnResult.ok ? '✔ ' : '✖ '}
              {state.learnResult.feedback}
            </div>
          )}

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 'auto' }}>
            <button id="learn-load-starter" type="button" className="btn" onClick={actions.loadActiveLessonStarter}>
              {t(lang, 'learn.loadStarter')}
            </button>
            <button id="learn-check-btn" type="button" className="btn btn-accent" onClick={actions.checkActiveLesson}>
              {t(lang, 'learn.check')}
            </button>
            <button id="learn-go-canvas" type="button" className="btn" onClick={actions.closeModal}>
              {t(lang, 'learn.toCanvas')}
            </button>
            {nextRaw && (
              <button
                id="learn-next-btn"
                type="button"
                className="btn"
                onClick={() => actions.selectLesson(nextRaw.id)}
              >
                {lang === 'en' ? `Next (${nextRaw.num}) →` : `Siguiente (${nextRaw.num}) →`}
              </button>
            )}
          </div>
        </div>
      </div>
    </ModalShell>
  );
};
