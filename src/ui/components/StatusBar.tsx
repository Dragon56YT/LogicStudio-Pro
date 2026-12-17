import React from 'react';
import { t, translateThemeLabel } from '../i18n';
import { THEME_LABELS, nextTheme } from '../studioHelpers';
import { StudioActions, StudioUIState } from '../studioTypes';

interface StatusBarProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const StatusBar: React.FC<StatusBarProps> = ({ state, actions }) => {
  const nextT = nextTheme(state.theme);
  const lang = state.language;
  const conflictCount = state.conflicts.length;
  const firstConflict = state.conflicts[0];

  return (
    <footer className="statusbar">
      <div className="status-group">
        <span>
          <span
            id="status-sim-dot"
            className="status-dot"
            style={{ background: state.simRunning ? 'var(--accent)' : 'var(--warn)' }}
          />
          <strong id="status-sim-text">
            {state.simRunning ? t(lang, 'status.active') : t(lang, 'status.paused')}
          </strong>
        </span>

        <span id="status-worker-mode" className="status-worker-text mono">
          <span
            className="status-dot"
            style={{
              background: state.workerActive ? '#10b981' : 'var(--text-muted)',
              marginRight: 4
            }}
          />
          {state.workerActive ? t(lang, 'status.workerOn') : t(lang, 'status.workerSync')}
        </span>

        {state.activeProjectName && (
          <span id="status-project-name" className="status-project-label" title={state.activeProjectName}>
            {state.activeProjectName}
            {state.hasUnsavedProjectChanges ? '*' : ''}
          </span>
        )}

        <span id="status-counts" className="mono">
          {t(lang, 'status.comps', {
            n: state.componentCount,
            s: state.componentCount === 1 ? '' : 's',
            w: state.wireCount
          })}
        </span>

        <span id="status-coords" className="mono">
          {state.coordsText}
        </span>

        {state.settings.showFpsCounter && (
          <span id="status-fps" className="mono">
            {state.fpsText}
          </span>
        )}

        <span key={state.autosaveFlashKey} id="autosave-pill" className="mono flash">
          {state.autosaveText}
        </span>

        {state.hasUnexportedChanges && (
          <button
            id="unexported-pill"
            type="button"
            className="status-pill-warn mono"
            title={t(lang, 'status.unexportedTitle')}
            onClick={() => actions.openExportModal('lspro')}
          >
            {t(lang, 'status.unexported')}
          </button>
        )}

        {conflictCount > 0 && firstConflict && (
          <button
            id="conflict-indicator"
            type="button"
            className="status-pill-danger mono"
            title={`${firstConflict.label} (${
              firstConflict.reason === 'osc' ? t(lang, 'status.conflictOsc') : t(lang, 'status.conflictErr')
            })`}
            onClick={actions.jumpToNextConflict}
          >
            ⚠ {conflictCount}{' '}
            {firstConflict.reason === 'osc' ? t(lang, 'status.conflictOsc') : t(lang, 'status.conflictErr')}
            {conflictCount > 1 ? 's' : ''} · {t(lang, 'status.conflictJump')}
          </button>
        )}
      </div>

      <div className="status-group">
        <button
          id="btn-statusbar-theme"
          type="button"
          className="status-theme-btn"
          aria-label={`${THEME_LABELS[state.theme].full} → ${THEME_LABELS[nextT].full}`}
          title={`→ ${translateThemeLabel(nextT, lang)}`}
          onClick={actions.cycleTheme}
        >
          🎨 {translateThemeLabel(state.theme, lang)}
        </button>

        <span className="status-brand-credit">
          LogicStudio Pro <strong>1.0</strong> · <strong>Alejandro Arbós Gómez</strong>
        </span>
      </div>
    </footer>
  );
};
