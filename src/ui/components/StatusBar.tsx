import React from 'react';
import { THEME_LABELS, nextTheme } from '../studioHelpers';
import { StudioActions, StudioUIState } from '../studioTypes';

interface StatusBarProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const StatusBar: React.FC<StatusBarProps> = ({ state, actions }) => {
  const nextT = nextTheme(state.theme);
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
            {state.simRunning ? 'SIMULACIÓN ACTIVA' : 'SIMULACIÓN EN PAUSA'}
          </strong>
        </span>

        <span id="status-counts" className="mono">
          {state.componentCount} comp{state.componentCount === 1 ? '' : 's'} • {state.wireCount} cables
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
            title="Has hecho cambios desde la última exportación .lspro. Haz clic para exportar."
            onClick={() => actions.openExportModal('lspro')}
          >
            ● Cambios sin exportar
          </button>
        )}

        {conflictCount > 0 && firstConflict && (
          <button
            id="conflict-indicator"
            type="button"
            className="status-pill-danger mono"
            title={`Centrar vista en ${firstConflict.label} (${firstConflict.reason === 'osc' ? 'oscilación' : 'error de señal'})`}
            onClick={actions.jumpToNextConflict}
          >
            ⚠ {conflictCount} {firstConflict.reason === 'osc' ? 'oscilación' : 'conflicto'}
            {conflictCount > 1 ? 's' : ''} · Centrar
          </button>
        )}
      </div>

      <div className="status-group">
        <button
          id="btn-statusbar-theme"
          type="button"
          className="status-theme-btn"
          aria-label={`Cambiar tema visual (actual: ${THEME_LABELS[state.theme].full}, siguiente: ${THEME_LABELS[nextT].full})`}
          title={`Alternar tema rápido → ${THEME_LABELS[nextT].full}`}
          onClick={actions.cycleTheme}
        >
          🎨 {THEME_LABELS[state.theme].short}
        </button>

        <span className="status-brand-credit">
          LogicStudio Pro <strong>Beta 0.4</strong> • <strong>Alejandro Arbós Gómez</strong>
        </span>
      </div>
    </footer>
  );
};
