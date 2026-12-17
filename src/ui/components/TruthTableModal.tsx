import React from 'react';
import { t } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface TruthTableModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const TruthTableModal: React.FC<TruthTableModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'truth-table-modal';
  const lang = state.language;
  const tt = state.truthTable;

  return (
    <ModalShell
      id="truth-table-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>{t(lang, 'tt.title')}</span>}
      closeLabel={t(lang, 'common.close')}
      wide
      footer={
        <button type="button" className="btn btn-accent" onClick={actions.closeModal}>
          {t(lang, 'common.close')}
        </button>
      }
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <span id="tt-info-text" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
          {lang === 'en'
            ? 'Click any row to inject that input combination directly into the live circuit.'
            : 'Haz clic en cualquier fila para inyectar esa combinación directamente en el circuito.'}
        </span>
        <button
          id="btn-export-tt-csv"
          type="button"
          className="btn"
          disabled={!tt}
          onClick={actions.exportTruthTableCsv}
        >
          {t(lang, 'tt.csv')}
        </button>
      </div>

      <div id="tt-container" className="tt-table-wrap">
        {!tt ? (
          <div style={{ padding: 20, textAlign: 'center', color: 'var(--text-secondary)' }}>
            {lang === 'en'
              ? 'Add at least one input (SWITCH/BUTTON) and one output (LED/PROBE) to the canvas.'
              : 'Necesitas al menos una entrada (SWITCH/BUTTON) y una salida (LED/PROBE) en el lienzo.'}
          </div>
        ) : (
          <table className="tt-table">
            <thead>
              <tr>
                {tt.inHeaders.map((h, i) => (
                  <th key={`in-${i}`}>{h}</th>
                ))}
                {tt.outHeaders.map((h, i) => (
                  <th key={`out-${i}`} style={{ color: 'var(--accent)' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tt.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  onClick={() => actions.injectTruthTableRow(tt.usedInputIds, row.inBits)}
                >
                  {row.inBits.map((bv, idx) => (
                    <td key={`ib-${idx}`} className="mono">
                      <span className={`bit-pill-${bv}`}>{bv}</span>
                    </td>
                  ))}
                  {row.outBits.map((bv, idx) => (
                    <td key={`ob-${idx}`} className="mono">
                      <span className={`bit-pill-${bv}`}>{bv}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </ModalShell>
  );
};
