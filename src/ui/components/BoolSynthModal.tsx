import React, { useEffect, useRef, useState } from 'react';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface BoolSynthModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

const EXAMPLES = [
  { expr: '(A AND B) OR (NOT C)', label: '(A AND B) OR (NOT C)' },
  { expr: '(A XOR B) XOR C', label: 'Suma 1-Bit: (A XOR B) XOR C' },
  { expr: '(A AND B) OR (C AND (A XOR B))', label: 'Acarreo: Cout' },
  { expr: '(A XNOR B) AND (C XNOR D)', label: 'Igualdad 2-Bit' }
];

export const BoolSynthModal: React.FC<BoolSynthModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'bool-synth-modal';
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [expr, setExpr] = useState('(A AND B) OR (NOT C)');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (open) {
      setErrorMsg('');
    }
  }, [open]);

  const handleSubmit = () => {
    try {
      setErrorMsg('');
      actions.synthesizeBoolean(expr);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Expresión booleana inválida');
    }
  };

  return (
    <ModalShell
      id="bool-synth-modal"
      open={open}
      onClose={actions.closeModal}
      title={
        <>
          <span className="mono" style={{ color: 'var(--accent)' }}>ƒ(x)</span>
          <span>Sintetizador Booleano Automático</span>
        </>
      }
      closeLabel="Cerrar sintetizador"
      initialFocusRef={inputRef}
      footer={
        <>
          <button type="button" className="btn" onClick={actions.closeModal}>
            Cancelar
          </button>
          <button id="btn-run-bool-synth" type="button" className="btn btn-accent" onClick={handleSubmit}>
            Sintetizar Circuito
          </button>
        </>
      }
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
        Escribe una expresión lógica y LogicStudio Pro generará y cableará automáticamente las entradas, puertas lógicas y
        salida LED en el lienzo.
      </p>
      <div className="field-group">
        <label className="field-label" htmlFor="bool-expr-input">
          Expresión Booleana (Variables: A-F, X-Z | Operadores: AND, OR, NOT, NAND, NOR, XOR, XNOR, &amp;, |, !, ^)
        </label>
        <input
          ref={inputRef}
          id="bool-expr-input"
          type="text"
          className="input-control mono"
          style={{ height: 36, fontSize: 13 }}
          value={expr}
          placeholder="Ej: (A XOR B) AND C"
          onChange={e => setExpr(e.target.value)}
          onKeyDown={e => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleSubmit();
            }
          }}
        />
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {EXAMPLES.map(ex => (
          <button
            key={ex.expr}
            type="button"
            className="btn bool-example"
            onClick={() => {
              setExpr(ex.expr);
              setErrorMsg('');
            }}
          >
            {ex.label}
          </button>
        ))}
      </div>
      {errorMsg && (
        <div id="bool-synth-error" style={{ color: 'var(--danger)', fontSize: '11.5px', fontWeight: 600 }} role="alert">
          {errorMsg}
        </div>
      )}
    </ModalShell>
  );
};
