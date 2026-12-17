import React, { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { getDefaultExportName, sanitizeExportFilename } from '../studioHelpers';
import { ExportKind, StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface ExportModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const ExportModal: React.FC<ExportModalProps> = ({ state, actions }) => {
  const req = state.exportRequest;
  const open = state.activeModal === 'export-modal' && req !== null;
  const lang = state.language;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');

  useEffect(() => {
    if (open && req) {
      setName(req.defaultName || getDefaultExportName(req.kind));
    }
  }, [open, req]);

  const kind: ExportKind = req?.kind || 'lspro';
  const title =
    kind === 'lspro'
      ? t(lang, 'export.lsproTitle')
      : kind === 'png'
      ? t(lang, 'export.pngTitle')
      : t(lang, 'export.circTitle');
  const desc =
    kind === 'lspro'
      ? t(lang, 'export.lsproDesc')
      : kind === 'png'
      ? t(lang, 'export.pngDesc')
      : t(lang, 'export.circDesc');
  const buttonLabel =
    kind === 'lspro'
      ? t(lang, 'export.lsproBtn')
      : kind === 'png'
      ? t(lang, 'export.pngBtn')
      : t(lang, 'export.circBtn');

  const finalPreview = sanitizeExportFilename(name, kind);

  const handleConfirm = () => {
    actions.confirmExport(finalPreview);
  };

  return (
    <ModalShell
      id="export-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>{title}</span>}
      closeLabel={t(lang, 'export.closeLabel')}
      maxWidth={440}
      initialFocusRef={inputRef}
      footer={
        <>
          <button type="button" className="btn" onClick={actions.closeModal}>
            {t(lang, 'common.cancel')}
          </button>
          <button id="btn-confirm-export" type="button" className="btn btn-accent" onClick={handleConfirm}>
            {buttonLabel}
          </button>
        </>
      }
    >
      <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{desc}</p>
      <div className="field-group">
        <label className="field-label" htmlFor="export-filename-input">
          {t(lang, 'export.nameLabel')}
        </label>
        <input
          ref={inputRef}
          id="export-filename-input"
          type="text"
          className="input-control mono"
          value={name}
          placeholder={getDefaultExportName(kind)}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleConfirm();
            }
          }}
        />
        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          {t(lang, 'export.previewLabel')}{' '}
          <strong id="export-filename-preview" className="mono" style={{ color: 'var(--accent)' }}>
            {finalPreview}
          </strong>
        </div>
      </div>
    </ModalShell>
  );
};
