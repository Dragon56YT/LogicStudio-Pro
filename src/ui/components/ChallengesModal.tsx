import React, { useEffect, useRef } from 'react';
import { CHALLENGES } from '../../engine/challenges';
import { t, translateChallengeGroup } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface ChallengesModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const ChallengesModal: React.FC<ChallengesModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'challenges-modal';
  const lang = state.language;
  const detailRef = useRef<HTMLDivElement | null>(null);
  const doneCount = CHALLENGES.filter(c => state.challengeDone[c.id]).length;
  const activeChal = CHALLENGES.find(c => c.id === state.challengeActiveId) || null;
  const result = state.challengeResult;

  useEffect(() => {
    if (open && activeChal && !result && detailRef.current) {
      detailRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [open, activeChal?.id, result]);

  let lastGroup = '';

  const rows = result && !result.missing.length
    ? result.rows.slice().sort((a, b) => (a.ok === b.ok ? 0 : a.ok ? 1 : -1))
    : [];
  const shownRows = rows.slice(0, 16);

  return (
    <ModalShell
      id="challenges-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>{t(lang, 'chal.title')}</span>}
      closeLabel={t(lang, 'common.close')}
      maxWidth={640}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '11.5px', color: 'var(--text-secondary)' }}>
        <span id="chal-progress-text" className="mono" style={{ fontWeight: 800, color: 'var(--accent)' }}>
          {doneCount}/{CHALLENGES.length}
        </span>
        <div style={{ flex: 1, height: 6, borderRadius: 99, background: 'var(--bg-input)', overflow: 'hidden' }}>
          <div
            id="chal-progress-fill"
            style={{
              height: '100%',
              width: `${(doneCount / CHALLENGES.length) * 100}%`,
              background: 'linear-gradient(90deg,var(--accent),var(--accent-secondary))',
              transition: 'width 0.4s ease'
            }}
          />
        </div>
      </div>

      <p style={{ fontSize: '11.5px', color: 'var(--text-secondary)' }}>
        {lang === 'en'
          ? 'Build the circuit using labeled Switches for inputs and labeled LEDs for outputs. Click Prepare canvas to place them automatically.'
          : 'Construye el circuito en el lienzo usando Interruptores con la etiqueta de cada entrada y LEDs con la etiqueta de cada salida. Pulsa Preparar lienzo para colocarlos automáticamente.'}
      </p>

      <div id="chal-list" className="chal-list">
        {CHALLENGES.map((c, i) => {
          const showHead = c.group !== lastGroup;
          lastGroup = c.group;
          const groupTotal = CHALLENGES.filter(x => x.group === c.group).length;
          const groupDone = CHALLENGES.filter(x => x.group === c.group && state.challengeDone[x.id]).length;
          const isDone = Boolean(state.challengeDone[c.id]);
          const isActive = activeChal?.id === c.id;
          return (
            <React.Fragment key={c.id}>
              {showHead && (
                <div className="chal-group">
                  {translateChallengeGroup(c.group, lang)} · {groupDone}/{groupTotal}
                </div>
              )}
              <button
                type="button"
                className={`chal-card${isDone ? ' done' : ''}${isActive ? ' active' : ''}`}
                onClick={() => actions.selectChallenge(c.id)}
              >
                <span className="chal-num">{isDone ? '✓' : i + 1}</span>
                <span className="chal-meta">
                  <strong>{c.title}</strong>
                  <span>
                    {c.inputs.length} {lang === 'en' ? 'inputs' : 'entradas'} · {c.outputs.length}{' '}
                    {lang === 'en' ? 'outputs' : 'salidas'}
                    {c.steps ? (lang === 'en' ? ' · clocked' : ' · con reloj') : ''}
                  </span>
                </span>
                <span className="chal-stars">
                  {'★'.repeat(c.level)}
                  {'☆'.repeat(3 - c.level)}
                </span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      <div ref={detailRef} id="chal-detail">
        {activeChal && (
          <div className="chal-detail">
            <strong style={{ fontSize: 13 }}>{activeChal.title}</strong>
            <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{activeChal.desc}</p>
            {activeChal.hint && (
              <div className="chal-hint-box">
                💡 <strong>{lang === 'en' ? 'Hint:' : 'Pista:'}</strong> {activeChal.hint}
              </div>
            )}
            <div className="chal-io">
              <span>{lang === 'en' ? 'Inputs:' : 'Entradas:'}</span>
              {activeChal.inputs.map(n => (
                <span key={n} className="chal-pill in">
                  {n}
                </span>
              ))}
              <span style={{ marginLeft: 8 }}>{lang === 'en' ? 'Outputs:' : 'Salidas:'}</span>
              {activeChal.outputs.map(n => (
                <span key={n} className="chal-pill out">
                  {n}
                </span>
              ))}
            </div>
            {activeChal.steps && (
              <p style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                {lang === 'en'
                  ? 'Wire the CLK switch to your flip-flop clock pins; it pulses automatically during validation.'
                  : 'Conecta el interruptor CLK a los relojes de tus flip-flops: se pulsa solo al validar.'}
              </p>
            )}
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <button id="chal-prepare" type="button" className="btn" onClick={actions.prepareChallenge}>
                {t(lang, 'chal.prepare')}
              </button>
              <button id="chal-validate" type="button" className="btn btn-accent" onClick={actions.validateActiveChallenge}>
                {t(lang, 'chal.validate')}
              </button>
              <button id="chal-close-go" type="button" className="btn" onClick={actions.closeModal}>
                {t(lang, 'chal.toCanvas')}
              </button>
            </div>
            {result && result.missing.length > 0 && (
              <p style={{ color: 'var(--danger)', fontSize: '11.5px' }}>
                {lang === 'en' ? 'Missing on canvas:' : 'Faltan en el lienzo:'} {result.missing.join(', ')}.
              </p>
            )}
            {result && !result.missing.length && (
              <>
                <table className="chal-table mono">
                  <thead>
                    <tr>
                      <th>{activeChal.steps ? (lang === 'en' ? 'Step' : 'Paso') : lang === 'en' ? 'Inputs' : 'Entradas'}</th>
                      <th>{lang === 'en' ? 'Expected' : 'Esperado'}</th>
                      <th>{lang === 'en' ? 'Got' : 'Obtenido'}</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {shownRows.map((r, idx) => (
                      <tr key={idx} className={r.ok ? '' : 'bad'}>
                        <td>{r.label || '—'}</td>
                        <td>{r.exp}</td>
                        <td>{r.got}</td>
                        <td>{r.ok ? '✔' : '✖'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > shownRows.length && (
                  <p style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                    {lang === 'en'
                      ? `Showing 16 of ${rows.length} rows (failures first).`
                      : `Mostrando 16 de ${rows.length} filas (primero las que fallan).`}
                  </p>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </ModalShell>
  );
};
