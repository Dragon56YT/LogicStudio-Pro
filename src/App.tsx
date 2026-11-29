import { useEffect, useRef, useState } from 'react';
import { CHALLENGES } from './engine/challenges';
import { BoolSynthModal } from './ui/components/BoolSynthModal';
import { ChallengesModal } from './ui/components/ChallengesModal';
import { CommandPaletteModal } from './ui/components/CommandPaletteModal';
import { ContextMenu } from './ui/components/ContextMenu';
import { CustomICModal } from './ui/components/CustomICModal';
import { ExportModal } from './ui/components/ExportModal';
import { InfoModals } from './ui/components/InfoModals';
import { InspectorPanel } from './ui/components/InspectorPanel';
import { LearnModal } from './ui/components/LearnModal';
import { LibrarySidebar } from './ui/components/LibrarySidebar';
import { MemModal } from './ui/components/MemModal';
import { OnboardingTour } from './ui/components/OnboardingTour';
import { ScriptModal } from './ui/components/ScriptModal';
import { SettingsModal } from './ui/components/SettingsModal';
import { StatusBar } from './ui/components/StatusBar';
import { Topbar } from './ui/components/Topbar';
import { TruthTableModal } from './ui/components/TruthTableModal';
import { createStudioController } from './ui/studioController';
import type { StudioControllerHandle, StudioUIState } from './ui/studioTypes';

export default function App() {
  const mainCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const minimapCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const analyzerCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const probeMiniCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);
  const inlineInputRef = useRef<HTMLInputElement | null>(null);

  const [ctrl, setCtrl] = useState<StudioControllerHandle | null>(null);
  const [ui, setUi] = useState<StudioUIState | null>(null);

  useEffect(() => {
    const mainCanvas = mainCanvasRef.current;
    const minimapCanvas = minimapCanvasRef.current;
    const analyzerCanvas = analyzerCanvasRef.current;
    const canvasWrap = canvasWrapRef.current;
    if (!mainCanvas || !minimapCanvas || !analyzerCanvas || !canvasWrap) return;

    const handle = createStudioController({
      mainCanvas,
      minimapCanvas,
      analyzerCanvas,
      probeMiniCanvas: probeMiniCanvasRef.current,
      canvasWrap,
      inlineInput: inlineInputRef.current
    });

    setCtrl(handle);
    setUi(handle.getState());

    const unsub = handle.subscribe(() => {
      setUi(handle.getState());
    });

    return () => {
      unsub();
      handle.dispose();
      setCtrl(null);
    };
  }, []);

  const actions = ctrl?.actions;
  const activeChallenge = ui?.challengeActiveId
    ? CHALLENGES.find(c => c.id === ui.challengeActiveId) || null
    : null;
  const chalStatusClass = ui?.challengeResult
    ? ui.challengeResult.ok
      ? 'chal-status ok'
      : 'chal-status bad'
    : 'chal-status';
  const chalStatusText = ui?.challengeResult
    ? ui.challengeResult.ok
      ? '✓ ¡Superado!'
      : '✗ Hay fallos'
    : 'Sin validar';

  return (
    <>
      {ui && actions ? (
        <Topbar state={ui} actions={actions} />
      ) : (
        <header className="topbar" aria-hidden="true" />
      )}

      <main className="workspace">
        {ui && actions && <LibrarySidebar state={ui} actions={actions} />}

        <section className="center-column">
          <div id="canvas-wrapper" ref={canvasWrapRef} className="canvas-wrapper">
            <canvas id="main-canvas" ref={mainCanvasRef} data-testid="main-canvas" />

            {ui && actions && activeChallenge && (
              <div id="challenge-bar" className="chal-bar">
                <span>
                  🎯 <strong id="chal-bar-title">{activeChallenge.title}</strong>
                </span>
                <span id="chal-bar-status" className={chalStatusClass}>
                  {chalStatusText}
                </span>
                <button
                  id="chal-bar-validate"
                  type="button"
                  className="btn btn-accent"
                  style={{ height: 24 }}
                  onClick={actions.validateActiveChallenge}
                >
                  Validar
                </button>
                <button
                  id="chal-bar-open"
                  type="button"
                  className="btn"
                  style={{ height: 24 }}
                  title="Ver detalle"
                  onClick={() => actions.openModal('challenges-modal')}
                >
                  Detalle
                </button>
                <button
                  id="chal-bar-close"
                  type="button"
                  className="btn btn-icon"
                  aria-label="Salir del reto"
                  style={{ height: 24, width: 24 }}
                  title="Salir del reto"
                  onClick={actions.clearActiveChallenge}
                >
                  ✕
                </button>
              </div>
            )}

            {ui && actions && (
              <button
                id="btn-lib-show"
                type="button"
                className={`sidebar-mini-btn lib-fab${ui.libHidden ? ' show' : ''}`}
                aria-label="Mostrar biblioteca"
                title="Mostrar biblioteca (tecla B)"
                style={{ width: 30, height: 30, background: 'var(--bg-panel)' }}
                onClick={() => actions.setLibraryHidden(false)}
              >
                »
              </button>
            )}

            {(!ui || ui.settings.showFloatingHelp) && (
              <div className="floating-help">
                <span>
                  <strong>Clic</strong> Switch/Hex
                </span>
                <span>•</span>
                <span>
                  <strong>Arrastrar Pin</strong> Cablear
                </span>
                <span>•</span>
                <span>
                  <strong>Trackpad</strong> Mover/Pinch
                </span>
                <span>•</span>
                <span>
                  <strong>F2 / Der.</strong> Etiqueta
                </span>
                <span>•</span>
                <span>
                  <strong>Espacio</strong> Pausa/Mover
                </span>
              </div>
            )}

            <div id="probe-hud" className={`probe-hud${ui?.probeHud.active ? '' : ' hidden'}`}>
              <div className="probe-hud-header">
                <span>SONDA LÓGICA EN VIVO</span>
                <span id="probe-target-name" className="mono">
                  {ui?.probeHud.targetName || 'Sin señal'}
                </span>
              </div>
              <div className="probe-grid">
                <div className="probe-stat">
                  <div className="probe-stat-label">Estado Lógico</div>
                  <div id="probe-state-val" className="probe-stat-val mono">
                    {ui?.probeHud.stateVal || '--'}
                  </div>
                </div>
                <div className="probe-stat">
                  <div className="probe-stat-label">Frecuencia</div>
                  <div id="probe-freq-val" className="probe-stat-val mono">
                    {ui?.probeHud.freqVal || '0.0 Hz'}
                  </div>
                </div>
                <div className="probe-stat">
                  <div className="probe-stat-label">Ciclo Trabajo</div>
                  <div id="probe-duty-val" className="probe-stat-val mono">
                    {ui?.probeHud.dutyVal || '0%'}
                  </div>
                </div>
                <div className="probe-stat">
                  <div className="probe-stat-label">Flancos</div>
                  <div id="probe-edges-val" className="probe-stat-val mono">
                    {ui?.probeHud.edgesVal || '0'}
                  </div>
                </div>
              </div>
              <canvas
                id="probe-mini-canvas"
                ref={probeMiniCanvasRef}
                width={198}
                height={44}
                style={{
                  width: '100%',
                  height: 44,
                  borderRadius: 7,
                  background: 'var(--bg-input)',
                  border: '1px solid var(--border-subtle)',
                  display: 'block'
                }}
              />
            </div>

            {ui && actions && <OnboardingTour state={ui} actions={actions} />}

            <div className="zoom-controls">
              <button
                id="btn-zoom-out"
                type="button"
                className="btn btn-icon"
                aria-label="Alejar"
                title="Alejar"
                onClick={() => actions?.zoomOut()}
              >
                −
              </button>
              <span id="zoom-readout" className="zoom-readout mono">
                {ui?.zoomPercent ?? 100}%
              </span>
              <button
                id="btn-zoom-in"
                type="button"
                className="btn btn-icon"
                aria-label="Acercar"
                title="Acercar"
                onClick={() => actions?.zoomIn()}
              >
                +
              </button>
              <button
                id="btn-zoom-fit"
                type="button"
                className="btn"
                title="Centrar y ajustar circuito (Tecla F)"
                onClick={() => actions?.zoomFit()}
              >
                Centrar (F)
              </button>
              <button
                id="btn-zoom-sel"
                type="button"
                className="btn"
                title="Acercar a la selección (Shift+F)"
                onClick={() => actions?.zoomSelection()}
              >
                Sel.
              </button>
            </div>

            <div
              className={`minimap-box${ui && !ui.settings.showMinimap ? ' hidden' : ''}`}
              title="Clic o arrastra para navegar por el lienzo"
            >
              <span className="minimap-tag">Minimapa</span>
              <canvas id="minimap-canvas" ref={minimapCanvasRef} width={168} height={108} />
            </div>
          </div>

          <div
            id="analyzer-panel"
            className={`analyzer-panel${ui && !ui.analyzerOpen ? ' hidden' : ''}`}
          >
            <div className="analyzer-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: '1 1 auto' }}>
                <span style={{ color: 'var(--accent)', flexShrink: 0 }}>●</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  ANALIZADOR LÓGICO MULTICANAL (OSCILOSCOPIO DIGITAL)
                </span>
                <span
                  id="analyzer-channel-count"
                  className="mono"
                  style={{ color: 'var(--text-muted)', fontSize: 10, whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {ui?.analyzerChannelCount ?? 0} canales
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  id="btn-analyzer-pause"
                  type="button"
                  className="btn"
                  style={{ height: 22, fontSize: '10.5px' }}
                  onClick={() => actions?.toggleAnalyzerPause()}
                >
                  {ui?.analyzerPaused ? 'Reanudar Traza' : 'Pausar Traza'}
                </button>
                <button
                  id="btn-analyzer-clear"
                  type="button"
                  className="btn"
                  style={{ height: 22, fontSize: '10.5px' }}
                  onClick={() => actions?.clearAnalyzer()}
                >
                  Limpiar
                </button>
              </div>
            </div>
            <div className="analyzer-body">
              <canvas id="analyzer-canvas" ref={analyzerCanvasRef} />
            </div>
          </div>
        </section>

        {ui && actions && <InspectorPanel state={ui} actions={actions} />}
      </main>

      {ui && actions ? (
        <StatusBar state={ui} actions={actions} />
      ) : (
        <footer className="statusbar" aria-hidden="true" />
      )}

      <input
        id="inline-edit-input"
        ref={inlineInputRef}
        type="text"
        className="inline-editor hidden"
        aria-label="Editar etiqueta"
      />

      {ui && actions && <ContextMenu state={ui} actions={actions} />}

      <div id="toast-container" className="toast-container" role="status" aria-live="polite">
        {ui?.toasts.map(t => (
          <div key={t.id} className={`toast-msg${t.type === 'warn' ? ' warn' : ''}`}>
            {t.msg}
          </div>
        ))}
      </div>

      {ui && actions && (
        <>
          <BoolSynthModal state={ui} actions={actions} />
          <CustomICModal state={ui} actions={actions} />
          <TruthTableModal state={ui} actions={actions} />
          <CommandPaletteModal state={ui} actions={actions} />
          <ScriptModal state={ui} actions={actions} />
          <MemModal state={ui} actions={actions} />
          <SettingsModal state={ui} actions={actions} />
          <ExportModal state={ui} actions={actions} />
          <LearnModal state={ui} actions={actions} />
          <ChallengesModal state={ui} actions={actions} />
          <InfoModals state={ui} actions={actions} />
        </>
      )}
    </>
  );
}
