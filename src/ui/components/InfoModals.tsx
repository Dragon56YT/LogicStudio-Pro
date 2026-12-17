import React from 'react';
import { getShortcutItems, t } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface InfoModalsProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const InfoModals: React.FC<InfoModalsProps> = ({ state, actions }) => {
  const lang = state.language;
  const shortcuts = getShortcutItems(lang);
  const pendingProjName = state.pendingUnsavedConfirm?.projectName || state.activeProjectName;

  return (
    <>
      <ModalShell
        id="shortcuts-modal"
        open={state.activeModal === 'shortcuts-modal'}
        onClose={actions.closeModal}
        title={<span>{t(lang, 'shortcuts.title')}</span>}
        closeLabel={t(lang, 'shortcuts.close')}
        maxWidth={560}
      >
        <div className="kbd-grid">
          {shortcuts.map(([desc, key]) => (
            <div key={desc} className="kbd-row">
              <span>{desc}</span>
              <span className="kbd">{key}</span>
            </div>
          ))}
        </div>
      </ModalShell>

      <ModalShell
        id="credits-modal"
        open={state.activeModal === 'credits-modal'}
        onClose={actions.closeModal}
        title={<span>{t(lang, 'credits.title')}</span>}
        closeLabel={t(lang, 'credits.close')}
        footer={
          <>
            <span style={{ marginRight: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
              {t(lang, 'credits.footer')}
            </span>
            <button
              id="btn-reopen-onboarding"
              type="button"
              className="btn"
              onClick={actions.reopenOnboarding}
            >
              {t(lang, 'credits.reopenTour')}
            </button>
            <button type="button" className="btn btn-accent" onClick={actions.closeModal}>
              {t(lang, 'common.understood')}
            </button>
          </>
        }
      >
        <div
          style={{
            padding: 14,
            borderRadius: 12,
            background: 'var(--accent-soft)',
            border: '1px solid var(--border-strong)'
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--accent)', marginBottom: 4 }}>
            {t(lang, 'credits.heroTitle')}
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-primary)' }}>
            {t(lang, 'credits.heroDesc')}
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, fontSize: '11.5px' }}>
          {shortcuts.slice(0, 6).map(([desc, key]) => (
            <div
              key={desc}
              style={{
                padding: '8px 10px',
                borderRadius: 8,
                background: 'var(--bg-elevated)',
                border: '1px solid var(--border-subtle)'
              }}
            >
              <span className="kbd">{key}</span> {desc}
            </div>
          ))}
        </div>
      </ModalShell>

      <ModalShell
        id="confirm-clear-modal"
        open={state.activeModal === 'confirm-clear-modal'}
        onClose={actions.closeModal}
        title={<span>{t(lang, 'common.clearTitle')}</span>}
        closeLabel={t(lang, 'common.clearClose')}
        maxWidth={400}
        footer={
          <>
            <button type="button" className="btn" onClick={actions.closeModal}>
              {t(lang, 'common.cancel')}
            </button>
            <button id="btn-confirm-clear" type="button" className="btn btn-danger-solid" onClick={actions.confirmClearCanvas}>
              {t(lang, 'common.clearConfirm')}
            </button>
          </>
        }
      >
        <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
          {t(lang, 'common.clearDesc')}
        </p>
      </ModalShell>

      <ModalShell
        id="confirm-unsaved-modal"
        open={state.activeModal === 'confirm-unsaved-modal'}
        onClose={() => actions.resolveUnsavedConfirm('cancel')}
        title={<span>{t(lang, 'proj.confirmSwitchTitle', { name: pendingProjName })}</span>}
        closeLabel={t(lang, 'proj.confirmCancel')}
        maxWidth={430}
        footer={
          <>
            <button
              id="btn-unsaved-cancel"
              type="button"
              className="btn"
              onClick={() => actions.resolveUnsavedConfirm('cancel')}
            >
              {t(lang, 'proj.confirmCancel')}
            </button>
            <button
              id="btn-unsaved-discard"
              type="button"
              className="btn btn-danger"
              onClick={() => actions.resolveUnsavedConfirm('discard')}
            >
              {t(lang, 'proj.confirmDiscardContinue')}
            </button>
            <button
              id="btn-unsaved-save"
              type="button"
              className="btn btn-accent"
              onClick={() => actions.resolveUnsavedConfirm('save')}
            >
              {t(lang, 'proj.confirmSaveContinue')}
            </button>
          </>
        }
      >
        <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
          {t(lang, 'proj.confirmSwitchDesc')}
        </p>
      </ModalShell>
    </>
  );
};
