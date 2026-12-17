import React from 'react';
import { t } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';

interface SelectionQuickBarProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const SelectionQuickBar: React.FC<SelectionQuickBarProps> = ({ state, actions }) => {
  const isCompactOrTouch = state.isCompactViewport || state.isTouchViewport || state.settings.showTouchDock === 'always';
  const hasSelection = state.selectedIds.length > 0 || state.selectedWireId !== null;
  if (!isCompactOrTouch || !hasSelection || state.activeModal !== null || state.isWiringPending) {
    return null;
  }

  const lang = state.language;
  const isWireOnly = state.selectedIds.length === 0 && state.selectedWireId !== null;

  return (
    <div id="sel-quickbar" className="sel-quickbar" role="toolbar" aria-label={t(lang, 'touch.quickBarAria')}>
      {!isWireOnly && (
        <>
          <button
            id="btn-qbar-rot"
            type="button"
            className="btn btn-icon"
            title={t(lang, 'touch.rotate')}
            aria-label={t(lang, 'touch.rotate')}
            onClick={() => actions.rotateSelection(1)}
          >
            ⟳
          </button>
          <button
            id="btn-qbar-flip"
            type="button"
            className="btn btn-icon"
            title={t(lang, 'touch.flip')}
            aria-label={t(lang, 'touch.flip')}
            onClick={actions.flipSelection}
          >
            ⇋
          </button>
          <button
            id="btn-qbar-dup"
            type="button"
            className="btn btn-icon"
            title={t(lang, 'touch.dup')}
            aria-label={t(lang, 'touch.dup')}
            onClick={actions.duplicateSelection}
          >
            ⎘
          </button>
        </>
      )}
      <button
        id="btn-qbar-fit"
        type="button"
        className="btn btn-icon"
        title={t(lang, 'status.zoomSelTitle')}
        aria-label={t(lang, 'status.zoomSel')}
        onClick={actions.zoomSelection}
      >
        🔍
      </button>
      <button
        id="btn-qbar-del"
        type="button"
        className="btn btn-icon btn-danger"
        title={t(lang, 'touch.del')}
        aria-label={t(lang, 'touch.del')}
        onClick={actions.deleteSelection}
      >
        🗑
      </button>
    </div>
  );
};
