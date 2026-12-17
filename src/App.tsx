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
import { ProjectsModal } from './ui/components/ProjectsModal';
import { ScriptModal } from './ui/components/ScriptModal';
import { SelectionQuickBar } from './ui/components/SelectionQuickBar';
import { SettingsModal } from './ui/components/SettingsModal';
import { StatusBar } from './ui/components/StatusBar';
import { Topbar } from './ui/components/Topbar';
import { TouchToolbar } from './ui/components/TouchToolbar';
import { TruthTableModal } from './ui/components/TruthTableModal';
import { t } from './ui/i18n';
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
  const lang = ui?.language || 'es';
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
      ? t(lang, 'chal.passed')
      : t(lang, 'chal.failed')
    : t(lang, 'chal.pending');

  return (
    <>
      {ui && actions ? (
        <Topbar state={ui} actions={actions} />
      ) : (
        <header className="topbar" aria-hidden="true" />
      )}

      <main className="workspace">
        {ui && actions && ui.isCompactViewport && !ui.libHidden && (
          <div
            className="drawer-backdrop"
            aria-hidden="true"
            onClick={() => actions.setLibraryHidden(true)}
          />
        )}
        {ui && actions && <LibrarySidebar state={ui} actions={actions} />}

        <section className="center-column">
          {ui && actions && ui.storageRecoveryNotice && (
            <div id="storage-recovery-banner" className="storage-recovery-banner" role="status">
              <span>⚠ {ui.storageRecoveryNotice}</span>
              <button
                id="btn-dismiss-recovery"
                type="button"
                className="btn btn-icon"
                style={{ width: 22, height: 22 }}
                aria-label={t(lang, 'common.close')}
                onClick={actions.dismissRecoveryNotice}
              >
                ✕
              </button>
            </div>
          )}

          {ui && actions && ui.editingIC && (
            <div id="ic-edit-breadcrumb" className="ic-edit-breadcrumb" role="region" aria-label={t(lang, 'icEdit.editing')}>
              <div className="ic-edit-crumb-path">
                <span>{t(lang, 'icEdit.root')}</span>
                <span aria-hidden="true">›</span>
                <strong>
                  {t(lang, 'icEdit.editing')}: <span className="mono">{ui.editingIC.name}</span>
                </strong>
                <span className="ic-edit-crumb-hint">{t(lang, 'icEdit.hint')}</span>
              </div>
              <div className="ic-edit-crumb-actions">
                <button
                  id="btn-ic-discard-exit"
                  type="button"
                  className="btn"
                  style={{ height: 26 }}
                  onClick={actions.discardAndExitCustomICEditor}
                >
                  {t(lang, 'icEdit.discard')}
                </button>
                <button
                  id="btn-ic-save-exit"
                  type="button"
                  className="btn btn-accent"
                  style={{ height: 26 }}
                  onClick={actions.saveAndExitCustomICEditor}
                >
                  ✓ {t(lang, 'icEdit.save')}
                </button>
              </div>
            </div>
          )}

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
                  {t(lang, 'chal.barValidate')}
                </button>
                <button
                  id="chal-bar-open"
                  type="button"
                  className="btn"
                  style={{ height: 24 }}
                  title={t(lang, 'chal.barDetail')}
                  onClick={() => actions.openModal('challenges-modal')}
                >
                  {t(lang, 'chal.barDetail')}
                </button>
                <button
                  id="chal-bar-close"
                  type="button"
                  className="btn btn-icon"
                  aria-label={t(lang, 'chal.barClose')}
                  style={{ height: 24, width: 24 }}
                  title={t(lang, 'chal.barClose')}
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
                aria-label={t(lang, 'lib.show')}
                title={`${t(lang, 'lib.show')} (B)`}
                style={{ width: 30, height: 30, background: 'var(--bg-panel)' }}
                onClick={() => actions.setLibraryHidden(false)}
              >
                »
              </button>
            )}

            {(!ui || ui.settings.showFloatingHelp) && (
              <div className="floating-help">
                <span>
                  <strong>{t(lang, 'status.helpClick')}</strong> {t(lang, 'status.helpClickDesc')}
                </span>
                <span>•</span>
                <span>
                  <strong>{t(lang, 'status.helpDrag')}</strong> {t(lang, 'status.helpDragDesc')}
                </span>
                <span>•</span>
                <span>
                  <strong>{t(lang, 'status.helpTrackpad')}</strong> {t(lang, 'status.helpTrackpadDesc')}
                </span>
                <span>•</span>
                <span>
                  <strong>{t(lang, 'status.helpLabel')}</strong> {t(lang, 'status.helpLabelDesc')}
                </span>
                <span>•</span>
                <span>
                  <strong>{t(lang, 'status.helpSpace')}</strong> {t(lang, 'status.helpSpaceDesc')}
                </span>
              </div>
            )}

            <div id="probe-hud" className={`probe-hud${ui?.probeHud.active ? '' : ' hidden'}`}>
              <div className="probe-hud-header">
                <span>{t(lang, 'status.probeTitle')}</span>
                <span id="probe-target-name" className="mono">
                  {ui?.probeHud.targetName || t(lang, 'status.probeIdle')}
                </span>
              </div>
              <div className="probe-grid">
                <div className="probe-stat">
                  <div className="probe-stat-label">{t(lang, 'status.probeState')}</div>
                  <div id="probe-state-val" className="probe-stat-val mono">
                    {ui?.probeHud.stateVal || '--'}
                  </div>
                </div>
                <div className="probe-stat">
                  <div className="probe-stat-label">{t(lang, 'status.probeFreq')}</div>
                  <div id="probe-freq-val" className="probe-stat-val mono">
                    {ui?.probeHud.freqVal || '0.0 Hz'}
                  </div>
                </div>
                <div className="probe-stat">
                  <div className="probe-stat-label">{t(lang, 'status.probeDuty')}</div>
                  <div id="probe-duty-val" className="probe-stat-val mono">
                    {ui?.probeHud.dutyVal || '0%'}
                  </div>
                </div>
                <div className="probe-stat">
                  <div className="probe-stat-label">{t(lang, 'status.probeEdges')}</div>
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
            {ui && actions && <SelectionQuickBar state={ui} actions={actions} />}
            {ui && actions && <TouchToolbar state={ui} actions={actions} />}

            <div className="zoom-controls">
              <button
                id="btn-zoom-out"
                type="button"
                className="btn btn-icon"
                aria-label={t(lang, 'status.zoomOut')}
                title={t(lang, 'status.zoomOut')}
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
                aria-label={t(lang, 'status.zoomIn')}
                title={t(lang, 'status.zoomIn')}
                onClick={() => actions?.zoomIn()}
              >
                +
              </button>
              <button
                id="btn-zoom-fit"
                type="button"
                className="btn"
                title={t(lang, 'status.zoomFitTitle')}
                onClick={() => actions?.zoomFit()}
              >
                {t(lang, 'status.zoomFit')}
              </button>
              <button
                id="btn-zoom-sel"
                type="button"
                className="btn"
                title={t(lang, 'status.zoomSelTitle')}
                onClick={() => actions?.zoomSelection()}
              >
                {t(lang, 'status.zoomSel')}
              </button>
            </div>

            <div
              className={`minimap-box${ui && !ui.settings.showMinimap ? ' hidden' : ''}`}
              title={t(lang, 'status.minimapTitle')}
            >
              <span className="minimap-tag">{t(lang, 'status.minimap')}</span>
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
                  {t(lang, 'status.analyzerTitle')}
                </span>
                <span
                  id="analyzer-channel-count"
                  className="mono"
                  style={{ color: 'var(--text-muted)', fontSize: 10, whiteSpace: 'nowrap', flexShrink: 0 }}
                >
                  {t(lang, 'status.analyzerChannels', { n: ui?.analyzerChannelCount ?? 0 })}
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
                  {ui?.analyzerPaused ? t(lang, 'status.analyzerResume') : t(lang, 'status.analyzerPause')}
                </button>
                <button
                  id="btn-analyzer-clear"
                  type="button"
                  className="btn"
                  style={{ height: 22, fontSize: '10.5px' }}
                  onClick={() => actions?.clearAnalyzer()}
                >
                  {t(lang, 'status.analyzerClear')}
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
        aria-label={t(lang, 'status.helpLabelDesc')}
      />

      {ui && actions && <ContextMenu state={ui} actions={actions} />}

      <div id="toast-container" className="toast-container" role="status" aria-live="polite">
        {ui?.toasts.map(toast => (
          <div key={toast.id} className={`toast-msg${toast.type === 'warn' ? ' warn' : ''}`}>
            {toast.msg}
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
          <ProjectsModal state={ui} actions={actions} />
          <LearnModal state={ui} actions={actions} />
          <ChallengesModal state={ui} actions={actions} />
          <InfoModals state={ui} actions={actions} />
        </>
      )}
    </>
  );
}
