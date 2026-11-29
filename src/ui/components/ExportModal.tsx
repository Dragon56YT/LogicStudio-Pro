import React, { useEffect, useRef, useState } from 'react';
import { getDefaultExportName, sanitizeExportFilename } from '../studioHelpers';
import { ExportKind, StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface ExportModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

const KIND_META: Record<ExportKind, { title: string; desc: string; buttonLabel: string }> = {
  lspro: {
    title: 'Exportar Proyecto (.lspro)',
    desc: 'Guarda tu circuito completo, cables, memorias y Custom ICs en un archivo nativo .lspro.',
    buttonLabel: '💾 Descargar .lspro'
  },
  png: {
    title: 'Exportar Captura de Imagen (.png)',
    desc: 'Descarga una imagen PNG de alta nitidez del lienzo actual.',
    buttonLabel: '🖼 Descargar .png'
  },
  circ: {
    title: 'Exportar a Logisim-evolution (.circ)',
    desc: 'Guarda la transcripción XML compatible con Logisim-evolution.',
    buttonLabel: '💾 Descargar .circ'
  }
};

export const ExportModal: React.FC<ExportModalProps> = ({ state, actions }) => {
  const req = state.exportRequest;
  const open = state.activeModal === 'export-modal' && req !== null;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('');

  useEffect(() => {
    if (open && req) {
      setName(req.defaultName || getDefaultExportName(req.kind));
    }
  }, [open, req]);

  const kind: ExportKind = req?.kind || 'lspro';
  const meta = KIND_META[kind];
  const finalPreview = sanitizeExportFilename(name, kind);

  const handleConfirm = () => {
    actions.confirmExport(finalPreview);
  };

  return (
    <ModalShell
      id="export-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>{meta.title}</span>}
      closeLabel="Cerrar exportación"
      maxWidth={440}
      initialFocusRef={inputRef}
      footer={
        <>
          <button type="button" className="btn" onClick={actions.closeModal}>
            Cancelar
          </button>
          <button id="btn-confirm-export" type="button" className="btn btn-accent" onClick={handleConfirm}>
            {meta.buttonLabel}
          </button>
        </>
      }
    >
      <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{meta.desc}</p>
      <div className="field-group">
        <label className="field-label" htmlFor="export-filename-input">
          Nombre del archivo (sin extensión o con extensión)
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
          Se descargará como: <strong id="export-filename-preview" className="mono" style={{ color: 'var(--accent)' }}>{finalPreview}</strong>
        </div>
      </div>
    </ModalShell>
  );
};
