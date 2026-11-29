import React, { useEffect, useRef, useState } from 'react';
import {
  LogicScriptDiagnostic,
  formatLogicScriptDiagnosticsForAI,
  generateLogicScriptAIPrompt
} from '../../engine/logicscript';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface ScriptModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const ScriptModal: React.FC<ScriptModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'script-modal';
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
      title: `Circuito construido: ${res.comps} componentes y ${res.wires} cables.`,
      items: res.warnings.slice(0, 6)
    });
  };

  return (
    <ModalShell
      id="script-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>&lt;/&gt; Script del Circuito y Exportar a Logisim-evolution</span>}
      closeLabel="Cerrar LogicScript"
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
          &lt;/&gt; LogicScript (Circuito actual)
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
          ⬡ Logisim-evolution (.circ)
        </button>
        <span style={{ flex: 1 }} />
        <button
          id="script-copy-prompt"
          type="button"
          className="btn btn-accent"
          title="Copia un prompt maestro Beta 0.4 con todos los chips de 1–64 bits y reglas anti-error para cualquier IA"
          onClick={() =>
            actions.copyText(generateLogicScriptAIPrompt(), 'Prompt para IA copiado: pégalo en tu chat y añade tu petición')
          }
        >
          🤖 Copiar prompt IA
        </button>
      </div>

      {tab === 'ls' ? (
        <div id="script-panel-ls" className="script-panel">
          <textarea
            ref={taRef}
            id="script-input"
            className="script-editor"
            spellCheck={false}
            aria-label="Editor de LogicScript"
            value={scriptText}
            placeholder={
              'Transcripción LogicScript del circuito actual en tu lienzo.\n\nPuedes editar el código aquí o pegar código generado por una IA y pulsar "Construir":\nplace a = CONST_N bits=64 value=0xDEAD_BEEF_CAFE_BABE label="A"\nplace alu = ALU_N bits=64\nconnect a.out -> alu.a'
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
              Reemplazar el circuito actual
            </label>
            <span style={{ flex: 1 }} />
            <button
              id="script-export"
              type="button"
              className="btn"
              title="Transcribe en tiempo real tu circuito actual del lienzo a LogicScript"
              onClick={() => {
                setScriptText(actions.transcribeCircuitToScript());
                setErrors([]);
                setWarnings([]);
                setStatusMsg({
                  kind: 'ok',
                  title: 'Circuito actual transcrito. Puedes editarlo, construirlo o pasárselo a una IA.'
                });
              }}
            >
              ↻ Transcribir circuito actual
            </button>
            <button id="script-copy" type="button" className="btn" onClick={() => actions.copyText(scriptText, 'Script copiado')}>
              📋 Copiar script
            </button>
            <button id="script-run" type="button" className="btn btn-accent" onClick={runBuild}>
              ▶ Construir (Ctrl+Enter)
            </button>
          </div>

          {errors.length > 0 && (
            <div id="script-error-tools" className="script-error-tools" style={{ marginTop: 8 }}>
              <span style={{ fontSize: '11.5px', color: 'var(--danger)', fontWeight: 700 }}>
                Diagnóstico listo para IA:
              </span>
              <span style={{ flex: 1 }} />
              <button
                id="script-copy-err"
                type="button"
                className="btn btn-danger"
                title="Copia el error exacto, línea y sugerencia para que una IA lo corrija"
                onClick={() =>
                  actions.copyText(
                    formatLogicScriptDiagnosticsForAI(scriptText, errors, warnings, false),
                    'Diagnóstico de error copiado para pegar a una IA'
                  )
                }
              >
                📋 Copiar error para IA
              </button>
              <button
                id="script-copy-err-all"
                type="button"
                className="btn"
                title="Copia el diagnóstico junto con todo el script actual"
                onClick={() =>
                  actions.copyText(
                    formatLogicScriptDiagnosticsForAI(scriptText, errors, warnings, true),
                    'Diagnóstico + script completo copiados para IA'
                  )
                }
              >
                📋 Copiar error + script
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
                  ✖ {errors.length} error{errors.length > 1 ? 'es' : ''} (clic en un error para ir a la línea)
                </strong>
                {errors.slice(0, 12).map((err, idx) => (
                  <button
                    key={`${err.line}-${idx}`}
                    type="button"
                    className="script-err-item"
                    onClick={() => jumpToLine(err.line)}
                  >
                    <span>
                      <strong>Línea {err.line}:</strong> {err.msg}
                    </span>
                    {err.sourceLine && <span className="script-err-code mono">{err.sourceLine.trim()}</span>}
                    {err.suggestion && <span className="script-err-hint">💡 {err.suggestion}</span>}
                  </button>
                ))}
                {errors.length > 12 && <div>… y {errors.length - 12} más</div>}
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
              Transcripción directa de tu circuito abierto a formato estándar <strong>Logisim-evolution (.circ XML)</strong>:
            </span>
            <span style={{ flex: 1 }} />
            <button
              id="logisim-refresh"
              type="button"
              className="btn"
              onClick={() => {
                refreshLogisim();
                actions.showToast('XML Logisim-evolution actualizado desde tu lienzo');
              }}
            >
              ↻ Actualizar desde lienzo
            </button>
            <button
              id="logisim-copy"
              type="button"
              className="btn"
              onClick={() => actions.copyText(logisimXml, 'XML Logisim-evolution (.circ) copiado')}
            >
              📋 Copiar XML .circ
            </button>
            <button
              id="logisim-download"
              type="button"
              className="btn btn-accent"
              onClick={() => actions.openExportModal('circ')}
            >
              💾 Descargar .circ
            </button>
          </div>
          <textarea
            id="logisim-output"
            className="script-editor"
            readOnly
            spellCheck={false}
            aria-label="XML Logisim-evolution del circuito actual"
            value={logisimXml}
          />
          <div id="logisim-out" className="script-out ok" style={{ marginTop: 8 }}>
            <strong>✔ Transcrito a Logisim-evolution (.circ):</strong> {logisimMeta.compCount} componente(s) y{' '}
            {logisimMeta.wireCount} conexión(es) desde tu circuito actual.
            {logisimMeta.warnings.slice(0, 6).map((w, idx) => (
              <div key={idx} className="warn">
                ℹ {w}
              </div>
            ))}
          </div>
        </div>
      )}

      <details className="script-help">
        <summary>Referencia rápida LogicScript v2 y compatibilidad Logisim-evolution</summary>
        <pre>{`# Sintaxis LogicScript v2 (1–64 bits):
const BITS = 64
let off = 10 + 20 * 2
macro bloque(idx, px, py)
  place k{idx} = CONST_N bits=8 value={idx*4} at {px},{py}
  place vu{idx} = VU_METER_N bits=8 at +160,+0
  connect k{idx}.out -> vu{idx}.in0
endmacro
call bloque(0, -100, 0)
place rom = ROM_N bits=8 addrBits=5 mem="HOLA",0x0A,0x00*4
connect cnt.q0..q3 -> mux.d0..d3
for i in 0..7 ... end  # Soporta bucles anidados y aritmética {i*2+1}`}</pre>
      </details>
    </ModalShell>
  );
};
