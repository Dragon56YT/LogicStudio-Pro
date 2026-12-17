import React, { useEffect, useRef, useState } from 'react';
import { t } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface BoolSynthModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

const EXAMPLES = [
  { expr: '(A AND B) OR (NOT C)', label: '(A AND B) OR (NOT C)' },
  { expr: '(A XOR B) XOR C', label: '1-Bit Sum: (A XOR B) XOR C' },
  { expr: '(A AND B) OR (C AND (A XOR B))', label: 'Carry: Cout' },
  { expr: '(A XNOR B) AND (C XNOR D)', label: '2-Bit Equality' }
];

export const BoolSynthModal: React.FC<BoolSynthModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'bool-synth-modal';
  const lang = state.language;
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
      setErrorMsg((err as Error).message || (lang === 'en' ? 'Invalid boolean expression' : 'Expresión booleana inválida'));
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
          <span>{t(lang, 'bool.title')}</span>
        </>
      }
      closeLabel={t(lang, 'common.close')}
      initialFocusRef={inputRef}
      footer={
        <>
          <button type="button" className="btn" onClick={actions.closeModal}>
            {t(lang, 'common.cancel')}
          </button>
          <button id="btn-run-bool-synth" type="button" className="btn btn-accent" onClick={handleSubmit}>
            {t(lang, 'bool.run')}
          </button>
        </>
      }
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
        {lang === 'en'
          ? 'Enter a logic expression and LogicStudio Pro will automatically place and wire inputs, logic gates, and an output LED.'
          : 'Escribe una expresión lógica y LogicStudio Pro generará y cableará automáticamente las entradas, puertas lógicas y salida LED en el lienzo.'}
      </p>
      <div className="field-group">
        <label className="field-label" htmlFor="bool-expr-input">
          {lang === 'en'
            ? 'Boolean Expression (Vars: A-F, X-Z | Ops: AND, OR, NOT, NAND, NOR, XOR, XNOR, &, |, !, ^)'
            : 'Expresión Booleana (Variables: A-F, X-Z | Operadores: AND, OR, NOT, NAND, NOR, XOR, XNOR, &, |, !, ^)'}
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
