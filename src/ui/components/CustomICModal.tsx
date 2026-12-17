import React, { useEffect, useMemo, useRef, useState } from 'react';
import { t } from '../i18n';
import { findDuplicateLabels } from '../studioHelpers';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface CustomICModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const CustomICModal: React.FC<CustomICModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'custom-ic-modal';
  const lang = state.language;
  const nameRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState('MI_CHIP_01');

  useEffect(() => {
    if (open) setName(lang === 'en' ? 'MY_CHIP_01' : 'MI_CHIP_01');
  }, [open, lang]);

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
      title={<span>{t(lang, 'ic.modalTitle')}</span>}
      closeLabel={t(lang, 'ic.closeLabel')}
      initialFocusRef={nameRef}
      footer={
        <>
          <button type="button" className="btn" onClick={actions.closeModal}>
            {t(lang, 'common.cancel')}
          </button>
          <button
            id="btn-confirm-custom-ic"
            type="button"
            className="btn btn-accent"
            disabled={!canBuild}
            onClick={submit}
          >
            {t(lang, 'ic.saveBtn')}
          </button>
        </>
      }
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{t(lang, 'ic.desc')}</p>

      <div className="field-group">
        <label className="field-label" htmlFor="custom-ic-name">
          {t(lang, 'ic.nameLabel')}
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
          • {t(lang, 'ic.inputsDetected')} <strong>{inputs.length}</strong> (
          {inputs.map((c, i) => c.label || `IN${i}`).join(', ') || t(lang, 'ic.none')})
        </div>
        <div style={{ marginTop: 4 }}>
          • {t(lang, 'ic.outputsDetected')} <strong>{outputs.length}</strong> (
          {outputs.map((c, i) => c.label || `OUT${i}`).join(', ') || t(lang, 'ic.none')})
        </div>
      </div>

      {hasDuplicates && (
        <div id="custom-ic-dup-warning" className="custom-ic-dup-warn" role="alert">
          <strong>{t(lang, 'ic.dupTitle')}</strong>
          <div>
            {dupInputs.length > 0 && (
              <span>
                {t(lang, 'ic.dupIns')} {dupInputs.join(', ')}.{' '}
              </span>
            )}
            {dupOutputs.length > 0 && (
              <span>
                {t(lang, 'ic.dupOuts')} {dupOutputs.join(', ')}.{' '}
              </span>
            )}
            <span>{t(lang, 'ic.dupHelp')}</span>
          </div>
        </div>
      )}
    </ModalShell>
  );
};
