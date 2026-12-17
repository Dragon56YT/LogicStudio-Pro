import React from 'react';
import { TouchTool } from '../../engine/types';
import { t } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';

interface TouchToolbarProps {
  state: StudioUIState;
  actions: StudioActions;
}

const TOOL_ORDER: Array<{ id: TouchTool; icon: string; labelKey: 'touch.select' | 'touch.pan' | 'touch.wire' | 'touch.erase' }> = [
  { id: 'select', icon: '↖', labelKey: 'touch.select' },
  { id: 'pan', icon: '✋', labelKey: 'touch.pan' },
  { id: 'wire', icon: '🔌', labelKey: 'touch.wire' },
  { id: 'erase', icon: '✂', labelKey: 'touch.erase' }
];

export const TouchToolbar: React.FC<TouchToolbarProps> = ({ state, actions }) => {
  const lang = state.language;
  const dockPref = state.settings.showTouchDock || 'auto';
  const showDock =
    dockPref === 'always' ||
    (dockPref !== 'off' && (state.isTouchViewport || state.isCompactViewport));

  return (
    <>
      {state.isWiringPending && (
        <div id="wire-pending-banner" className="wire-pending-banner" role="status">
          <span>🔌 {t(lang, 'touch.wiringHint')}</span>
          <button
            id="btn-cancel-wiring"
            type="button"
            className="btn btn-danger"
            style={{ height: 24, padding: '0 8px', fontSize: 11 }}
            onClick={actions.cancelWiring}
          >
            {t(lang, 'touch.cancelWire')}
          </button>
        </div>
      )}

      {showDock && (
        <div id="touch-dock" className="touch-dock" role="toolbar" aria-label={t(lang, 'touch.dockAria')}>
          <div className="touch-dock-tools">
            {TOOL_ORDER.map(item => (
              <button
                key={item.id}
                id={`btn-touch-${item.id}`}
                type="button"
                className={`touch-btn${state.touchTool === item.id ? ' active' : ''}`}
                aria-pressed={state.touchTool === item.id}
                title={t(lang, item.labelKey)}
                onClick={() => actions.setTouchTool(item.id)}
              >
                <span className="touch-btn-ico">{item.icon}</span>
                <span className="touch-btn-lbl">{t(lang, item.labelKey)}</span>
              </button>
            ))}
          </div>

          <div className="touch-dock-sep" />

          <div className="touch-dock-actions">
            <button
              id="btn-touch-undo"
              type="button"
              className="touch-btn"
              disabled={!state.canUndo}
              aria-label={t(lang, 'topbar.undoAria')}
              title={t(lang, 'topbar.undoTitle')}
              onClick={actions.undo}
            >
              <span className="touch-btn-ico">↶</span>
            </button>
            <button
              id="btn-touch-redo"
              type="button"
              className="touch-btn"
              disabled={!state.canRedo}
              aria-label={t(lang, 'topbar.redoAria')}
              title={t(lang, 'topbar.redoTitle')}
              onClick={actions.redo}
            >
              <span className="touch-btn-ico">↷</span>
            </button>
            <button
              id="btn-touch-lib"
              type="button"
              className={`touch-btn${!state.libHidden ? ' active' : ''}`}
              aria-pressed={!state.libHidden}
              aria-label={t(lang, 'touch.parts')}
              title={t(lang, 'touch.parts')}
              onClick={() => actions.setLibraryHidden(!state.libHidden)}
            >
              <span className="touch-btn-ico">⊞</span>
              <span className="touch-btn-lbl">{t(lang, 'touch.parts')}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
};
