import React, { useEffect, useRef, useState } from 'react';
import {
  LogicScriptDiagnostic,
  formatLogicScriptDiagnosticsForAI,
  generateLogicScriptAIPrompt
} from '../../engine/logicscript';
import { t } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface ScriptModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const ScriptModal: React.FC<ScriptModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'script-modal';
  const lang = state.language;
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  const [tab, setTab] = useState<'ls' | 'circ'>('ls');
  const [scriptText, setScriptText] = useState('');
  const [replace, setReplace] = useState(true);
  const [errors, setErrors] = useState<LogicScriptDiagnostic[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ kind: '' | 'ok' | 'bad'; title: string; items?: string[] }>({
    kind: '',
    title: ''
  });

  const [logisimXml, setLogisimXml] = useState('');
  const [logisimMeta, setLogisimMeta] = useState<{ compCount: number; wireCount: number; warnings: string[] }>({
    compCount: 0,
    wireCount: 0,
    warnings: []
  });

  const refreshLogisim = () => {
    const res = actions.transcribeCircuitToLogisim();
    setLogisimXml(res.xml);
    setLogisimMeta({ compCount: res.compCount, wireCount: res.wireCount, warnings: res.warnings });
  };

  useEffect(() => {
    if (!open) return;
    setTab(state.scriptInitialTab || 'ls');
    setScriptText(state.scriptInitialText || '');
    setErrors([]);
    setWarnings([]);
    setStatusMsg({ kind: '', title: '' });
    refreshLogisim();
    requestAnimationFrame(() => {
      if (taRef.current && state.scriptInitialTab !== 'circ') {
        taRef.current.setSelectionRange(0, 0);
        taRef.current.scrollTop = 0;
      }
    });
  }, [open, state.scriptInitialText, state.scriptInitialTab]);

  const jumpToLine = (lineNo: number) => {
    const ta = taRef.current;
    if (!ta) return;
    const lines = scriptText.split(/\r?\n/);
    let offset = 0;
    const targetIdx = Math.max(0, Math.min(lines.length - 1, lineNo - 1));
    for (let i = 0; i < targetIdx; i++) {
      offset += lines[i].length + 1;
    }
    const lineLen = lines[targetIdx]?.length || 0;
    ta.focus();
    ta.setSelectionRange(offset, offset + lineLen);
  };

  const runBuild = () => {
    const res = actions.buildLogicScript(scriptText, replace);
    setErrors(res.errors);
    setWarnings(res.warnings);
    if (res.errors.length > 0) {
      setStatusMsg({ kind: 'bad', title: '' });
      return;
    }
    setStatusMsg({
      kind: 'ok',
      title:
        lang === 'en'
          ? `Circuit built: ${res.comps} components and ${res.wires} wires.`
          : `Circuito construido: ${res.comps} componentes y ${res.wires} cables.`,
      items: res.warnings.slice(0, 6)
    });
  };

  return (
    <ModalShell
      id="script-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>{t(lang, 'script.title')}</span>}
      closeLabel={t(lang, 'common.close')}
      maxWidth={880}
      initialFocusRef={tab === 'ls' ? taRef : undefined}
    >
      <div className="script-tabs">
        <button
          id="script-tab-ls"
          type="button"
          className={`script-tab${tab === 'ls' ? ' active' : ''}`}
          onClick={() => setTab('ls')}
        >
          {t(lang, 'script.tabLs')}
        </button>
        <button
          id="script-tab-circ"
          type="button"
          className={`script-tab${tab === 'circ' ? ' active' : ''}`}
          onClick={() => {
            setTab('circ');
            refreshLogisim();
          }}
        >
          {t(lang, 'script.tabCirc')}
        </button>
        <span style={{ flex: 1 }} />
        <button
          id="script-copy-prompt"
          type="button"
          className="btn btn-accent"
          title={
            lang === 'en'
              ? 'Copy the LogicStudio Pro 1.0 AI prompt with all 1–64 bit chips and anti-error rules'
              : 'Copia un prompt maestro LogicStudio Pro 1.0 con todos los chips de 1–64 bits y reglas anti-error'
          }
          onClick={() =>
            actions.copyText(
              generateLogicScriptAIPrompt(),
              lang === 'en'
                ? 'AI prompt copied: paste it in your chat and describe your circuit'
                : 'Prompt para IA copiado: pégalo en tu chat y añade tu petición'
            )
          }
        >
          {t(lang, 'script.copyPrompt')}
        </button>
      </div>

      {tab === 'ls' ? (
        <div id="script-panel-ls" className="script-panel">
          <textarea
            ref={taRef}
            id="script-input"
            className="script-editor"
            spellCheck={false}
            aria-label="LogicScript editor"
            value={scriptText}
            placeholder={
              'place a = CONST_N bits=64 value=0xDEAD_BEEF_CAFE_BABE label="A"\nplace alu = ALU_N bits=64\nconnect a.out -> alu.a'
            }
            onChange={e => setScriptText(e.target.value)}
            onKeyDown={e => {
              if (e.key === 'Tab') {
                e.preventDefault();
                const ta = e.currentTarget;
                const s = ta.selectionStart;
                const next = scriptText.slice(0, s) + '  ' + scriptText.slice(ta.selectionEnd);
                setScriptText(next);
                requestAnimationFrame(() => ta.setSelectionRange(s + 2, s + 2));
              }
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                e.preventDefault();
                runBuild();
              }
            }}
          />

          <div className="script-toolbar" style={{ marginTop: 8 }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, cursor: 'pointer' }}>
              <input
                id="script-replace"
                type="checkbox"
                checked={replace}
                style={{ accentColor: 'var(--accent)' }}
                onChange={e => setReplace(e.target.checked)}
              />{' '}
              {lang === 'en' ? 'Replace current circuit' : 'Reemplazar el circuito actual'}
            </label>
            <span style={{ flex: 1 }} />
            <button
              id="script-export"
              type="button"
              className="btn"
              onClick={() => {
                setScriptText(actions.transcribeCircuitToScript());
                setErrors([]);
                setWarnings([]);
                setStatusMsg({
                  kind: 'ok',
                  title:
                    lang === 'en'
                      ? 'Current circuit transcribed into LogicScript.'
                      : 'Circuito actual transcrito. Puedes editarlo, construirlo o pasárselo a una IA.'
                });
              }}
            >
              {lang === 'en' ? '↻ Transcribe canvas' : '↻ Transcribir circuito actual'}
            </button>
            <button
              id="script-copy"
              type="button"
              className="btn"
              onClick={() => actions.copyText(scriptText, lang === 'en' ? 'Script copied' : 'Script copiado')}
            >
              {lang === 'en' ? '📋 Copy script' : '📋 Copiar script'}
            </button>
            <button id="script-run" type="button" className="btn btn-accent" onClick={runBuild}>
              {lang === 'en' ? '▶ Build (Ctrl+Enter)' : '▶ Construir (Ctrl+Enter)'}
            </button>
          </div>

          {errors.length > 0 && (
            <div id="script-error-tools" className="script-error-tools" style={{ marginTop: 8 }}>
              <span style={{ fontSize: '11.5px', color: 'var(--danger)', fontWeight: 700 }}>
                {lang === 'en' ? 'AI-ready diagnostics:' : 'Diagnóstico listo para IA:'}
              </span>
              <span style={{ flex: 1 }} />
              <button
                id="script-copy-err"
                type="button"
                className="btn btn-danger"
                onClick={() =>
                  actions.copyText(
                    formatLogicScriptDiagnosticsForAI(scriptText, errors, warnings, false),
                    lang === 'en' ? 'Error diagnostics copied' : 'Diagnóstico de error copiado'
                  )
                }
              >
                {lang === 'en' ? '📋 Copy error for AI' : '📋 Copiar error para IA'}
              </button>
              <button
                id="script-copy-err-all"
                type="button"
                className="btn"
                onClick={() =>
                  actions.copyText(
                    formatLogicScriptDiagnosticsForAI(scriptText, errors, warnings, true),
                    lang === 'en' ? 'Diagnostics + script copied' : 'Diagnóstico + script completo copiados'
                  )
                }
              >
                {lang === 'en' ? '📋 Copy error + script' : '📋 Copiar error + script'}
              </button>
            </div>
          )}

          <div
            id="script-out"
            className={`script-out${errors.length > 0 ? ' bad' : statusMsg.kind ? ` ${statusMsg.kind}` : ''}`}
            style={{ marginTop: 8 }}
            aria-live="polite"
          >
            {errors.length > 0 ? (
              <>
                <strong>
                  ✖ {errors.length} {lang === 'en' ? 'error(s)' : `error${errors.length > 1 ? 'es' : ''}`}
                </strong>
                {errors.slice(0, 12).map((err, idx) => (
                  <button
                    key={`${err.line}-${idx}`}
                    type="button"
                    className="script-err-item"
                    onClick={() => jumpToLine(err.line)}
                  >
                    <span>
                      <strong>{lang === 'en' ? `Line ${err.line}:` : `Línea ${err.line}:`}</strong> {err.msg}
                    </span>
                    {err.sourceLine && <span className="script-err-code mono">{err.sourceLine.trim()}</span>}
                    {err.suggestion && <span className="script-err-hint">💡 {err.suggestion}</span>}
                  </button>
                ))}
                {errors.length > 12 && <div>… +{errors.length - 12}</div>}
              </>
            ) : (
              statusMsg.kind === 'ok' && (
                <>
                  <strong>✔ {statusMsg.title}</strong>
                  {statusMsg.items?.map((w, idx) => (
                    <div key={idx} className="warn">
                      ⚠ {w}
                    </div>
                  ))}
                </>
              )
            )}
          </div>
        </div>
      ) : (
        <div id="script-panel-circ" className="script-panel">
          <div className="script-toolbar" style={{ marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
              {lang === 'en' ? 'Standard' : 'Transcripción directa a'}{' '}
              <strong>Logisim-evolution (.circ XML)</strong>
            </span>
            <span style={{ flex: 1 }} />
            <button
              id="logisim-refresh"
              type="button"
              className="btn"
              onClick={() => {
                refreshLogisim();
                actions.showToast('XML Logisim-evolution actualizado');
              }}
            >
              {lang === 'en' ? '↻ Refresh XML' : '↻ Actualizar desde lienzo'}
            </button>
            <button
              id="logisim-copy"
              type="button"
              className="btn"
              onClick={() => actions.copyText(logisimXml, 'XML Logisim-evolution (.circ) copiado')}
            >
              {lang === 'en' ? '📋 Copy .circ XML' : '📋 Copiar XML .circ'}
            </button>
            <button
              id="logisim-download"
              type="button"
              className="btn btn-accent"
              onClick={() => actions.openExportModal('circ')}
            >
              {lang === 'en' ? '💾 Download .circ' : '💾 Descargar .circ'}
            </button>
          </div>
          <textarea
            id="logisim-output"
            className="script-editor"
            readOnly
            spellCheck={false}
            aria-label="Logisim-evolution XML"
            value={logisimXml}
          />
          <div id="logisim-out" className="script-out ok" style={{ marginTop: 8 }}>
            <strong>
              ✔{' '}
              {t(lang, 'script.logisimSummary', {
                comps: logisimMeta.compCount,
                wires: logisimMeta.wireCount,
                warns: logisimMeta.warnings.length
              })}
            </strong>
            {logisimMeta.warnings.slice(0, 6).map((w, idx) => (
              <div key={idx} className="warn">
                ℹ {w}
              </div>
            ))}
          </div>
        </div>
      )}

      <details className="script-help">
        <summary>
          {lang === 'en'
            ? 'LogicScript v2 quick reference & Logisim-evolution export'
            : 'Referencia rápida LogicScript v2 y compatibilidad Logisim-evolution'}
        </summary>
        <pre>{`const BITS = 64
let off = 10 + 20 * 2
macro bloque(idx, px, py)
  place k{idx} = CONST_N bits=8 value={idx*4} at {px},{py}
  place vu{idx} = VU_METER_N bits=8 at +160,+0
  connect k{idx}.out -> vu{idx}.in0
endmacro
call bloque(0, -100, 0)
place rom = ROM_N bits=8 addrBits=5 mem="HOLA",0x0A,0x00*4
connect cnt.q0..q3 -> mux.d0..d3`}</pre>
      </details>
    </ModalShell>
  );
};
