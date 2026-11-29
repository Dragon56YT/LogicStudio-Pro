import React, { useEffect, useMemo, useRef, useState } from 'react';
import { findDuplicateLabels } from '../studioHelpers';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface CustomICModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const CustomICModal: React.FC<CustomICModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'custom-ic-modal';
  const nameRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('MI_CHIP_01');

  useEffect(() => {
    if (open) setName('MI_CHIP_01');
  }, [open]);

  const inputs = useMemo(
    () => state.components.filter(c => ['SWITCH', 'BUTTON', 'HIGH', 'LOW', 'CONST_N'].includes(c.type)),
    [state.components]
  );
  const outputs = useMemo(
    () => state.components.filter(c => ['LED', 'PROBE', 'HEX_DISPLAY_N'].includes(c.type)),
    [state.components]
  );

  const dupInputs = useMemo(() => findDuplicateLabels(inputs, 'IN'), [inputs]);
  const dupOutputs = useMemo(() => findDuplicateLabels(outputs, 'OUT'), [outputs]);
  const hasDuplicates = dupInputs.length > 0 || dupOutputs.length > 0;
  const canBuild = inputs.length > 0 && outputs.length > 0;

  const submit = () => {
    if (!canBuild) return;
    actions.createCustomIC(name.trim() || 'CHIP_IC');
  };

  return (
    <ModalShell
      id="custom-ic-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>Empaquetar como Chip Integrado (Custom IC)</span>}
      closeLabel="Cerrar creador de IC"
      initialFocusRef={nameRef}
      footer={
        <>
          <button type="button" className="btn" onClick={actions.closeModal}>
            Cancelar
          </button>
          <button
            id="btn-confirm-custom-ic"
            type="button"
            className="btn btn-accent"
            disabled={!canBuild}
            title={canBuild ? '' : 'Necesitas al menos 1 entrada y 1 salida LED/Sonda/Display'}
            onClick={submit}
          >
            Guardar en Mis Chips (IC)
          </button>
        </>
      }
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
        Convierte el circuito actual del lienzo en un bloque integrado reutilizable. Las entradas (
        <span className="mono">SWITCH / BUTTON / HIGH / LOW / CONST_N</span>) serán los pines izquierdos y las salidas (
        <span className="mono">LED / PROBE / HEX_DISPLAY_N</span>) serán los pines derechos.
      </p>

      <div className="field-group">
        <label className="field-label" htmlFor="custom-ic-name">
          Nombre del Chip IC (máx. 14 caracteres)
        </label>
        <input
          ref={nameRef}
          id="custom-ic-name"
          type="text"
          maxLength={14}
          className="input-control mono"
          value={name}
          onChange={e => setName(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              submit();
            }
          }}
        />
      </div>

      <div
        id="custom-ic-summary"
        style={{
          padding: 10,
          borderRadius: 10,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border-subtle)',
          fontSize: 12
        }}
      >
        <div>
          • Pines de Entrada detectados: <strong>{inputs.length}</strong> (
          {inputs.map((c, i) => c.label || `IN${i}`).join(', ') || 'Ninguno'})
        </div>
        <div style={{ marginTop: 4 }}>
          • Pines de Salida detectados: <strong>{outputs.length}</strong> (
          {outputs.map((c, i) => c.label || `OUT${i}`).join(', ') || 'Ninguno'})
        </div>
      </div>

      {hasDuplicates && (
        <div id="custom-ic-dup-warning" className="custom-ic-dup-warn" role="alert">
          <strong>⚠ Etiquetas duplicadas detectadas</strong>
          <div>
            {dupInputs.length > 0 && <span>Entradas repetidas: {dupInputs.join(', ')}. </span>}
            {dupOutputs.length > 0 && <span>Salidas repetidas: {dupOutputs.join(', ')}. </span>}
            <span>Renómbralas con F2 o en el Inspector para evitar pines ambiguos en tu chip.</span>
          </div>
        </div>
      )}
    </ModalShell>
  );
};
