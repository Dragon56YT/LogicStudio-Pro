import React, { useEffect, useRef, useState } from 'react';
import { PRESET_LIST } from '../../presets/circuits';
import { ThemeId } from '../../engine/types';
import { t, translatePresetLabel } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';

interface TopbarProps {
  state: StudioUIState;
  actions: StudioActions;
}

export const Topbar: React.FC<TopbarProps> = ({ state, actions }) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const moreBtnRef = useRef<HTMLButtonElement | null>(null);
  const lang = state.language;

  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 1360px), (max-height: 540px)').matches
      : false
  );
  const [isNarrow, setIsNarrow] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 960px), (max-height: 540px)').matches
      : false
  );
  const [moreOpen, setMoreOpen] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(max-width: 1360px), (max-height: 540px)');
    const mqNarrow = window.matchMedia('(max-width: 960px), (max-height: 540px)');
    const sync = () => {
      setIsCompact(mq.matches);
      setIsNarrow(mqNarrow.matches);
      if (!mq.matches) setMoreOpen(false);
    };
    sync();
    mq.addEventListener('change', sync);
    mqNarrow.addEventListener('change', sync);
    return () => {
      mq.removeEventListener('change', sync);
      mqNarrow.removeEventListener('change', sync);
    };
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(target) &&
        moreBtnRef.current &&
        !moreBtnRef.current.contains(target)
      ) {
        setMoreOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMoreOpen(false);
        moreBtnRef.current?.focus();
      }
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [moreOpen]);

  const wireVisLabel =
    state.wireVisibility === 'all'
      ? t(lang, 'topbar.wireVisAll')
      : state.wireVisibility === 'dim_inactive'
      ? t(lang, 'topbar.wireVisDim')
      : t(lang, 'topbar.wireVisFocus');

  const runMore = (fn: () => void) => {
    setMoreOpen(false);
    fn();
  };

  const secondaryItems = (inMenu: boolean) => (
    <>
      <button
        id="btn-bool-synth"
        type="button"
        className={inMenu ? 'topbar-menu-item' : 'btn'}
        style={inMenu ? undefined : { padding: '0 6px' }}
        aria-label={t(lang, 'topbar.boolSynthAria')}
        title={t(lang, 'topbar.boolSynthTitle')}
        onClick={() => (inMenu ? runMore(() => actions.openModal('bool-synth-modal')) : actions.openModal('bool-synth-modal'))}
      >
        <span className="mono" style={{ fontWeight: 800, color: 'var(--accent)' }}>ƒ(x)</span>
        {inMenu && <span>{t(lang, 'topbar.boolSynthMenu')}</span>}
      </button>

      <button
        id="btn-custom-ic"
        type="button"
        className={inMenu ? 'topbar-menu-item' : 'btn btn-icon'}
        aria-label={t(lang, 'topbar.customIcAria')}
        title={t(lang, 'topbar.customIcTitle')}
        onClick={() => (inMenu ? runMore(() => actions.openModal('custom-ic-modal')) : actions.openModal('custom-ic-modal'))}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="9" y="9" width="6" height="6" />
          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3" />
        </svg>
        {inMenu && <span>{t(lang, 'topbar.customIcMenu')}</span>}
      </button>

      <button
        id="btn-truth-table"
        type="button"
        className={inMenu ? 'topbar-menu-item' : 'btn btn-icon'}
        aria-label={t(lang, 'topbar.truthTableAria')}
        title={t(lang, 'topbar.truthTableTitle')}
        onClick={() => (inMenu ? runMore(actions.openTruthTable) : actions.openTruthTable())}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
        </svg>
        {inMenu && <span>{t(lang, 'topbar.truthTableMenu')}</span>}
      </button>

      <button
        id="btn-toggle-analyzer"
        type="button"
        className={
          inMenu
            ? `topbar-menu-item${state.analyzerOpen ? ' active' : ''}`
            : `btn${state.analyzerOpen ? ' btn-active' : ''}`
        }
        title={t(lang, 'topbar.analyzerTitle')}
        onClick={() => (inMenu ? runMore(actions.toggleAnalyzer) : actions.toggleAnalyzer())}
      >
        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <polyline points="3 17 9 17 9 7 15 7 15 17 21 17" />
        </svg>
        <span>{inMenu ? t(lang, 'topbar.analyzerMenu') : t(lang, 'topbar.analyzer')}</span>
      </button>

      {inMenu && <div className="topbar-menu-sep" />}

      <button
        id="btn-group"
        type="button"
        className={
          inMenu
            ? `topbar-menu-item${state.hasGroupInSelection ? ' active' : ''}`
            : `btn${state.hasGroupInSelection ? ' btn-active' : ''}`
        }
        title={t(lang, 'topbar.groupMenu')}
        onClick={() => (inMenu ? runMore(actions.toggleGroupFromTopbar) : actions.toggleGroupFromTopbar())}
      >
        <span>{inMenu ? t(lang, 'topbar.groupMenu') : t(lang, 'topbar.group')}</span>
      </button>

      <button
        id="btn-save-json"
        type="button"
        className={inMenu ? 'topbar-menu-item' : 'btn btn-icon'}
        aria-label={t(lang, 'topbar.saveLsproAria')}
        title={t(lang, 'topbar.saveLsproTitle')}
        onClick={() => (inMenu ? runMore(() => actions.openExportModal('lspro')) : actions.openExportModal('lspro'))}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="7 10 12 15 17 10" />
          <line x1="12" y1="15" x2="12" y2="3" />
        </svg>
        {inMenu && <span>{t(lang, 'topbar.saveLsproMenu')}</span>}
      </button>

      <button
        id="btn-load-json"
        type="button"
        className={inMenu ? 'topbar-menu-item' : 'btn btn-icon'}
        aria-label={t(lang, 'topbar.openFileAria')}
        title={t(lang, 'topbar.openFileTitle')}
        onClick={() => {
          if (inMenu) setMoreOpen(false);
          fileInputRef.current?.click();
        }}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
          <polyline points="17 8 12 3 7 8" />
          <line x1="12" y1="3" x2="12" y2="15" />
        </svg>
        {inMenu && <span>{t(lang, 'topbar.openFileMenu')}</span>}
      </button>

      <button
        id="btn-export-png"
        type="button"
        className={inMenu ? 'topbar-menu-item' : 'btn btn-icon'}
        aria-label={t(lang, 'topbar.exportPngAria')}
        title={t(lang, 'topbar.exportPngTitle')}
        onClick={() => (inMenu ? runMore(() => actions.openExportModal('png')) : actions.openExportModal('png'))}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
        {inMenu && <span>{t(lang, 'topbar.exportPngMenu')}</span>}
      </button>

      {inMenu && (
        <>
          <button
            id="btn-wire-style"
            type="button"
            className="topbar-menu-item"
            title={t(lang, 'topbar.wireStyleTitle')}
            onClick={() => runMore(actions.toggleWireStyle)}
          >
            <span>〰 {state.wireStyle === 'bezier' ? t(lang, 'topbar.wireBezier') : t(lang, 'topbar.wireOrtho')}</span>
          </button>

          <button
            id="btn-wire-vis"
            type="button"
            className={`topbar-menu-item${state.wireVisibility !== 'all' ? ' active' : ''}`}
            title={t(lang, 'topbar.wireVisTitle')}
            onClick={() => runMore(actions.cycleWireVisibility)}
          >
            <span>👁 {wireVisLabel}</span>
          </button>

          <button
            id="btn-probe-mode"
            type="button"
            className={`topbar-menu-item${state.probeMode ? ' active' : ''}`}
            aria-label={t(lang, 'topbar.probeAria')}
            onClick={() => runMore(actions.toggleProbeMode)}
          >
            <span>⚡ {t(lang, 'topbar.probeAria')} (P)</span>
          </button>

          <button
            id="btn-sound-toggle"
            type="button"
            className={`topbar-menu-item${state.soundEnabled ? ' active' : ''}`}
            aria-label={t(lang, 'topbar.soundAria')}
            onClick={() => runMore(actions.toggleSound)}
          >
            <span>{state.soundEnabled ? '🔊 Sound ON' : '🔇 Sound OFF'}</span>
          </button>

          <button
            id="btn-lang-toggle"
            type="button"
            className="topbar-menu-item"
            aria-label={t(lang, 'topbar.langAria')}
            onClick={() => runMore(actions.toggleLanguage)}
          >
            <span>🌐 {lang === 'es' ? 'English (EN)' : 'Español (ES)'}</span>
          </button>
        </>
      )}

      {inMenu && isNarrow && (
        <>
          <div className="topbar-menu-sep" />
          <button
            id="btn-script"
            type="button"
            className="topbar-menu-item"
            title={t(lang, 'topbar.scriptTitle')}
            onClick={() => runMore(() => actions.openModal('script-modal'))}
          >
            <span>{t(lang, 'topbar.scriptBtn')}</span>
          </button>
          <button
            id="btn-learn"
            type="button"
            className="topbar-menu-item"
            title={t(lang, 'topbar.learnTitle')}
            onClick={() => runMore(() => actions.openModal('learn-modal'))}
          >
            <span>{t(lang, 'topbar.learnBtn')}</span>
          </button>
          <button
            id="btn-challenges"
            type="button"
            className="topbar-menu-item"
            title={t(lang, 'topbar.challengesTitle')}
            onClick={() => runMore(() => actions.openModal('challenges-modal'))}
          >
            <span>{t(lang, 'topbar.challengesBtn')}</span>
          </button>
          <button
            id="btn-cmd-palette"
            type="button"
            className="topbar-menu-item"
            title={t(lang, 'topbar.cmdTitle')}
            onClick={() => runMore(() => actions.openModal('cmd-palette-modal'))}
          >
            <span className="mono">⌘K · {t(lang, 'topbar.cmdTitle')}</span>
          </button>
        </>
      )}

      {inMenu && <div className="topbar-menu-sep" />}

      <button
        id="btn-settings"
        type="button"
        className={inMenu ? 'topbar-menu-item' : 'btn btn-icon'}
        aria-label={t(lang, 'topbar.settingsAria')}
        title={t(lang, 'topbar.settingsTitle')}
        onClick={() => (inMenu ? runMore(() => actions.openModal('settings-modal')) : actions.openModal('settings-modal'))}
      >
        <span>⚙{inMenu ? ` ${t(lang, 'topbar.settingsMenu')}` : ''}</span>
      </button>

      <button
        id="btn-shortcuts"
        type="button"
        className={inMenu ? 'topbar-menu-item' : 'btn btn-icon'}
        aria-label={t(lang, 'topbar.shortcutsAria')}
        title={t(lang, 'topbar.shortcutsTitle')}
        onClick={() => (inMenu ? runMore(() => actions.openModal('shortcuts-modal')) : actions.openModal('shortcuts-modal'))}
      >
        <span>⌨{inMenu ? ` ${t(lang, 'topbar.shortcutsMenu')}` : ''}</span>
      </button>

      <button
        id="btn-credits"
        type="button"
        className={inMenu ? 'topbar-menu-item' : 'btn btn-icon'}
        aria-label={t(lang, 'topbar.creditsAria')}
        title={t(lang, 'topbar.creditsTitle')}
        onClick={() => (inMenu ? runMore(() => actions.openModal('credits-modal')) : actions.openModal('credits-modal'))}
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </svg>
        {inMenu && <span>{t(lang, 'topbar.creditsMenu')}</span>}
      </button>
    </>
  );

  return (
    <header className="topbar">
      <div className="topbar-group">
        <div className="brand-box">
          <div className="brand-logo" title={t(lang, 'brand.fullTitle')}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 6h6a6 6 0 0 1 0 12H4z" />
              <path d="M2 9h2M2 15h2M16 12h6" />
            </svg>
          </div>
          <div className="brand-title-wrap">
            <div className="brand-title-row">
              <span className="brand-name">LogicStudio</span>
              <span className="beta-badge">{t(lang, 'brand.versionLabel')}</span>
            </div>
            <span className="brand-credit">{t(lang, 'brand.subtitle')}</span>
          </div>
        </div>

        <div className="divider-v" />

        <button
          id="btn-projects"
          type="button"
          className="btn"
          title={t(lang, 'topbar.projectsTitle')}
          onClick={() => actions.openModal('projects-modal')}
        >
          <span>📁 {t(lang, 'topbar.projects')}</span>
        </button>

        {isCompact && (
          <button
            id="btn-topbar-lib"
            type="button"
            className={`btn btn-icon${!state.libHidden ? ' btn-active' : ''}`}
            aria-label={t(lang, 'touch.parts')}
            title={`${t(lang, 'touch.parts')} (B)`}
            onClick={() => actions.setLibraryHidden(!state.libHidden)}
          >
            ⊞
          </button>
        )}

        <select
          id="preset-selector"
          className="select-control"
          style={{ maxWidth: isCompact ? 106 : 114 }}
          value={state.presetId}
          aria-label={t(lang, 'topbar.presetAria')}
          title={t(lang, 'topbar.presetTitle')}
          onChange={e => {
            actions.loadPreset(e.target.value);
            e.currentTarget.blur();
          }}
        >
          {PRESET_LIST.map(p => (
            <option key={p.id} value={p.id}>
              {translatePresetLabel(p.id, p.label, lang)}
            </option>
          ))}
        </select>
      </div>

      {/* Main Simulation and Navigation Controls */}
      <div className="topbar-group">
        <button
          id="btn-sim-toggle"
          type="button"
          className={`btn${state.simRunning ? ' btn-accent' : ''}`}
          aria-pressed={state.simRunning}
          title={t(lang, 'topbar.simToggleTitle')}
          onClick={actions.toggleSim}
        >
          <svg id="sim-toggle-icon" width="11" height="11" viewBox="0 0 24 24" fill="currentColor">
            {state.simRunning ? (
              <>
                <rect x="6" y="4" width="4" height="16" />
                <rect x="14" y="4" width="4" height="16" />
              </>
            ) : (
              <polygon points="6 4 20 12 6 20 6 4" />
            )}
          </svg>
          <span id="sim-toggle-label">
            {state.simRunning ? t(lang, 'topbar.simRunning') : t(lang, 'topbar.simPaused')}
          </span>
        </button>

        <button
          id="btn-sim-step"
          type="button"
          className="btn btn-icon"
          aria-label={t(lang, 'topbar.stepAria')}
          title={t(lang, 'topbar.stepTitle')}
          onClick={actions.stepSim}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <polygon points="5 4 15 12 5 20 5 4" />
            <line x1="19" y1="5" x2="19" y2="19" />
          </svg>
        </button>

        <div className="clock-pill" title={t(lang, 'topbar.clockFreqTitle')}>
          <input
            id="global-clock-hz"
            type="range"
            min="0.5"
            max="15"
            step="0.5"
            value={state.globalClockHz}
            aria-label={t(lang, 'topbar.clockFreqAria')}
            onChange={e => actions.setGlobalClockHz(Number(e.target.value))}
          />
          <span id="global-clock-label" className="mono" style={{ fontWeight: 700, minWidth: 30 }}>
            {state.globalClockHz.toFixed(1)}Hz
          </span>
        </div>

        <select
          id="clock-mult-selector"
          className="select-control mono"
          style={{ width: 46 }}
          value={String(state.clockMultiplier >= 1000 ? 3000 : state.clockMultiplier)}
          aria-label={t(lang, 'topbar.clockMultAria')}
          title={t(lang, 'topbar.clockMultTitle')}
          onChange={e => {
            actions.setClockMultiplier(Number(e.target.value) || 1);
            e.currentTarget.blur();
          }}
        >
          <option value="1">×1</option>
          <option value="10">×10</option>
          <option value="100">×100</option>
          <option value="3000">TURBO</option>
        </select>

        {!isCompact && (
          <>
            <button
              id="btn-wire-style"
              type="button"
              className="btn"
              title={t(lang, 'topbar.wireStyleTitle')}
              onClick={actions.toggleWireStyle}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 18 C 12 18, 12 6, 20 6" />
              </svg>
              <span id="wire-style-label">
                {state.wireStyle === 'bezier' ? t(lang, 'topbar.wireBezier') : t(lang, 'topbar.wireOrtho')}
              </span>
            </button>

            <button
              id="btn-wire-vis"
              type="button"
              className={`btn${state.wireVisibility !== 'all' ? ' btn-active' : ''}`}
              title={t(lang, 'topbar.wireVisTitle')}
              onClick={actions.cycleWireVisibility}
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <span id="wire-vis-label">{wireVisLabel}</span>
            </button>

            <button
              id="btn-probe-mode"
              type="button"
              className={`btn btn-icon${state.probeMode ? ' btn-active' : ''}`}
              aria-label={t(lang, 'topbar.probeAria')}
              title={t(lang, 'topbar.probeTitle')}
              onClick={actions.toggleProbeMode}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </button>
          </>
        )}

        <select
          id="theme-selector"
          className="select-control"
          style={{ maxWidth: 88 }}
          value={state.theme}
          aria-label={t(lang, 'topbar.themeAria')}
          title={t(lang, 'topbar.themeTitle')}
          onChange={e => {
            actions.setTheme(e.target.value as ThemeId);
            e.currentTarget.blur();
          }}
        >
          <option value="cyber">Cyber Dark</option>
          <option value="blueprint">Blueprint</option>
          <option value="clean">Clean Lab</option>
        </select>

        {!isCompact && (
          <>
            <button
              id="btn-lang-toggle"
              type="button"
              className="btn lang-toggle-btn mono"
              aria-label={t(lang, 'topbar.langAria')}
              title={t(lang, 'topbar.langTitle')}
              onClick={actions.toggleLanguage}
            >
              {lang.toUpperCase()}
            </button>

            <button
              id="btn-sound-toggle"
              type="button"
              className={`btn btn-icon${state.soundEnabled ? ' btn-active' : ''}`}
              aria-label={t(lang, 'topbar.soundAria')}
              title={t(lang, 'topbar.soundTitle')}
              onClick={actions.toggleSound}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            </button>
          </>
        )}
      </div>

      {/* Tools and Modes */}
      <div className="topbar-group">
        <button
          id="btn-undo"
          type="button"
          className="btn btn-icon"
          aria-label={t(lang, 'topbar.undoAria')}
          title={t(lang, 'topbar.undoTitle')}
          disabled={!state.canUndo}
          onClick={actions.undo}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 7v6h6" />
            <path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13" />
          </svg>
        </button>

        <button
          id="btn-redo"
          type="button"
          className="btn btn-icon"
          aria-label={t(lang, 'topbar.redoAria')}
          title={t(lang, 'topbar.redoTitle')}
          disabled={!state.canRedo}
          onClick={actions.redo}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 7v6h-6" />
            <path d="M3 17a9 9 0 0 1 9-9 9 9 0 0 1 6 2.3l3 2.7" />
          </svg>
        </button>

        {!isNarrow && (
          <button
            id="btn-cmd-palette"
            type="button"
            className="btn"
            style={{ padding: '0 6px' }}
            title={t(lang, 'topbar.cmdTitle')}
            onClick={() => actions.openModal('cmd-palette-modal')}
          >
            <span className="mono">⌘K</span>
          </button>
        )}

        {!isCompact && secondaryItems(false)}

        <button
          id="btn-clear-canvas"
          type="button"
          className="btn btn-icon btn-danger"
          aria-label={t(lang, 'topbar.clearAria')}
          title={t(lang, 'topbar.clearTitle')}
          onClick={actions.requestClearCanvas}
        >
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="3 6 5 6 21 6" />
            <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
            <path d="M10 11v6M14 11v6" />
          </svg>
        </button>

        {!isNarrow && (
          <>
            <button
              id="btn-script"
              type="button"
              className="btn"
              title={t(lang, 'topbar.scriptTitle')}
              onClick={() => actions.openModal('script-modal')}
            >
              {t(lang, 'topbar.scriptBtn')}
            </button>

            <button
              id="btn-learn"
              type="button"
              className="btn"
              title={t(lang, 'topbar.learnTitle')}
              onClick={() => actions.openModal('learn-modal')}
            >
              {t(lang, 'topbar.learnBtn')}
            </button>

            <button
              id="btn-challenges"
              type="button"
              className="btn"
              title={t(lang, 'topbar.challengesTitle')}
              onClick={() => actions.openModal('challenges-modal')}
            >
              {t(lang, 'topbar.challengesBtn')}
            </button>
          </>
        )}

        {isCompact && (
          <div className="topbar-more-wrap">
            <button
              ref={moreBtnRef}
              id="btn-topbar-more"
              type="button"
              className={`btn${moreOpen ? ' btn-active' : ''}`}
              aria-expanded={moreOpen}
              aria-haspopup="menu"
              aria-label={t(lang, 'topbar.moreAria')}
              title={t(lang, 'topbar.moreTitle')}
              onClick={() => setMoreOpen(v => !v)}
            >
              <span>{t(lang, 'topbar.more')}</span>
            </button>
            {moreOpen && (
              <div
                ref={moreMenuRef}
                id="topbar-more-menu"
                className="topbar-more-menu"
                role="menu"
                aria-label={t(lang, 'topbar.moreMenuAria')}
              >
                {secondaryItems(true)}
              </div>
            )}
          </div>
        )}

        <input
          ref={fileInputRef}
          id="file-json-input"
          type="file"
          accept=".lspro,.json"
          className="hidden"
          onChange={e => {
            const file = e.target.files?.[0];
            if (file) actions.openFileImport(file);
            e.target.value = '';
          }}
        />
      </div>
    </header>
  );
};
