import React from 'react';
import { NavigationMode, PerfProfile, QualityMode, WireStyle, WireVisibilityMode } from '../../engine/types';
import { LanguageCode, t, translatePerfProfile } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface SettingsModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

const PERF_PROFILES: PerfProfile[] = ['high', 'balanced', 'eco', 'potato'];

export const SettingsModal: React.FC<SettingsModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'settings-modal';
  const s = state.settings;
  const lang = state.language;

  return (
    <ModalShell
      id="settings-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>{t(lang, 'settings.title')}</span>}
      closeLabel={t(lang, 'settings.close')}
      maxWidth={590}
    >
      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.languageLabel')}</strong>
          <span>{t(lang, 'settings.languageDesc')}</span>
        </div>
        <select
          id="set-language"
          className="select-control"
          style={{ width: 132 }}
          value={lang}
          aria-label={t(lang, 'settings.languageLabel')}
          onChange={e => actions.setLanguage(e.target.value as LanguageCode)}
        >
          <option value="es">Español (ES)</option>
          <option value="en">English (EN)</option>
        </select>
      </div>

      <div className="perf-profile-box">
        <div className="field-label" style={{ marginBottom: 6 }}>
          {t(lang, 'settings.perfLabel')}
        </div>
        <div className="perf-profile-grid">
          {PERF_PROFILES.map(id => (
            <button
              key={id}
              type="button"
              className={`btn perf-profile-btn${(s.perfProfile || 'balanced') === id ? ' btn-active' : ''}`}
              onClick={() => actions.applyPerfProfile(id)}
            >
              {translatePerfProfile(id, lang)}
            </button>
          ))}
        </div>
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.fpsTitle')}</strong>
          <span>{t(lang, 'settings.fpsDesc')}</span>
        </div>
        <select
          id="set-fps"
          className="select-control mono"
          style={{ width: 132 }}
          value={s.fpsCap || 60}
          onChange={e => actions.updateSettings({ fpsCap: (Number(e.target.value) || 60) as 60 | 30 | 15 | 10 })}
        >
          <option value={60}>60 FPS</option>
          <option value={30}>30 FPS</option>
          <option value={15}>15 FPS (Eco)</option>
          <option value={10}>10 FPS (Ultra)</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.turboTitle')}</strong>
          <span>{t(lang, 'settings.turboDesc')}</span>
        </div>
        <select
          id="set-turbo-cycles"
          className="select-control mono"
          style={{ width: 132 }}
          value={s.turboMaxCycles || 512}
          onChange={e => actions.updateSettings({ turboMaxCycles: Number(e.target.value) || 512 })}
        >
          <option value={2048}>2048</option>
          <option value={1024}>1024</option>
          <option value={512}>512</option>
          <option value={256}>256</option>
          <option value={128}>128</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.dblTitle')}</strong>
          <span>{t(lang, 'settings.dblDesc')}</span>
        </div>
        <input
          id="set-dbl"
          type="checkbox"
          className="set-check"
          checked={s.dblclickEdit}
          onChange={e => actions.updateSettings({ dblclickEdit: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.analyzerTitle')}</strong>
          <span>{t(lang, 'settings.analyzerDesc')}</span>
        </div>
        <input
          id="set-analyzer-start"
          type="checkbox"
          className="set-check"
          checked={s.openAnalyzerOnStart}
          onChange={e => actions.updateSettings({ openAnalyzerOnStart: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.navTitle')}</strong>
          <span>{t(lang, 'settings.navDesc')}</span>
        </div>
        <select
          id="set-nav"
          className="select-control"
          style={{ width: 132 }}
          value={s.navigationMode}
          onChange={e => actions.updateSettings({ navigationMode: e.target.value as NavigationMode })}
        >
          <option value="auto">Auto</option>
          <option value="trackpad">Trackpad</option>
          <option value="mouse">{lang === 'en' ? 'Mouse' : 'Ratón'}</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.bitsTitle')}</strong>
          <span>{t(lang, 'settings.bitsDesc')}</span>
        </div>
        <select
          id="set-def-bits"
          className="select-control mono"
          style={{ width: 132 }}
          value={s.defaultBitWidth}
          onChange={e => actions.setDefaultBitWidth(Number(e.target.value) || 8)}
        >
          <option value={4}>4 bits</option>
          <option value={8}>8 bits</option>
          <option value={16}>16 bits</option>
          <option value={32}>32 bits</option>
          <option value={64}>64 bits</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.wireTitle')}</strong>
          <span>{t(lang, 'settings.wireDesc')}</span>
        </div>
        <select
          id="set-wire"
          className="select-control"
          style={{ width: 132 }}
          value={state.wireStyle}
          onChange={e => actions.updateSettings({ defaultWireStyle: e.target.value as WireStyle })}
        >
          <option value="bezier">{t(lang, 'topbar.wireBezier')}</option>
          <option value="orthogonal">{t(lang, 'topbar.wireOrtho')}</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.wireVisTitle')}</strong>
          <span>{t(lang, 'settings.wireVisDesc')}</span>
        </div>
        <select
          id="set-wire-vis"
          className="select-control"
          style={{ width: 132 }}
          value={state.wireVisibility}
          onChange={e => actions.updateSettings({ wireVisibility: e.target.value as WireVisibilityMode })}
        >
          <option value="all">{t(lang, 'topbar.wireVisAll')}</option>
          <option value="dim_inactive">{t(lang, 'topbar.wireVisDim')}</option>
          <option value="selected_only">{t(lang, 'topbar.wireVisFocus')}</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.qualityTitle')}</strong>
          <span>{t(lang, 'settings.qualityDesc')}</span>
        </div>
        <select
          id="set-quality"
          className="select-control"
          style={{ width: 132 }}
          value={s.quality}
          onChange={e => actions.updateSettings({ quality: e.target.value as QualityMode })}
        >
          <option value="auto">Auto</option>
          <option value="high">{lang === 'en' ? 'High' : 'Alta'}</option>
          <option value="low">{lang === 'en' ? 'Low' : 'Baja'}</option>
          <option value="eco">Eco</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.ecoTitle')}</strong>
          <span>{t(lang, 'settings.ecoDesc')}</span>
        </div>
        <input
          id="set-eco"
          type="checkbox"
          className="set-check"
          checked={Boolean(s.ecoMode)}
          onChange={e => actions.updateSettings({ ecoMode: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.particlesTitle')}</strong>
          <span>{t(lang, 'settings.particlesDesc')}</span>
        </div>
        <input
          id="set-particles"
          type="checkbox"
          className="set-check"
          checked={s.particles}
          onChange={e => actions.updateSettings({ particles: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.gridTitle')}</strong>
          <span>{t(lang, 'settings.gridDesc')}</span>
        </div>
        <input
          id="set-grid"
          type="checkbox"
          className="set-check"
          checked={s.showGrid !== false}
          onChange={e => actions.updateSettings({ showGrid: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.wireLabelsTitle')}</strong>
          <span>{t(lang, 'settings.wireLabelsDesc')}</span>
        </div>
        <input
          id="set-wire-labels"
          type="checkbox"
          className="set-check"
          checked={s.showWireLabels !== false}
          onChange={e => actions.updateSettings({ showWireLabels: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.reduceAnimTitle')}</strong>
          <span>{t(lang, 'settings.reduceAnimDesc')}</span>
        </div>
        <input
          id="set-reduce-anim"
          type="checkbox"
          className="set-check"
          checked={Boolean(s.reduceAnimations)}
          onChange={e => actions.updateSettings({ reduceAnimations: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.fpsHudTitle')}</strong>
          <span>{t(lang, 'settings.fpsHudDesc')}</span>
        </div>
        <input
          id="set-fps-hud"
          type="checkbox"
          className="set-check"
          checked={Boolean(s.showFpsCounter)}
          onChange={e => actions.updateSettings({ showFpsCounter: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.snapTitle')}</strong>
          <span>{t(lang, 'settings.snapDesc')}</span>
        </div>
        <input
          id="set-snap"
          type="checkbox"
          className="set-check"
          checked={s.snap}
          onChange={e => actions.updateSettings({ snap: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.minimapTitle')}</strong>
          <span>{t(lang, 'settings.minimapDesc')}</span>
        </div>
        <input
          id="set-minimap"
          type="checkbox"
          className="set-check"
          checked={s.showMinimap}
          onChange={e => actions.updateSettings({ showMinimap: e.target.checked })}
        />
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.touchDockLabel')}</strong>
          <span>{t(lang, 'settings.touchDockDesc')}</span>
        </div>
        <select
          id="set-touch-dock"
          className="select-control"
          style={{ width: 132 }}
          value={s.showTouchDock || 'auto'}
          onChange={e => actions.updateSettings({ showTouchDock: e.target.value as 'auto' | 'always' | 'off' })}
        >
          <option value="auto">{t(lang, 'settings.touchDockAuto')}</option>
          <option value="always">{t(lang, 'settings.touchDockAlways')}</option>
          <option value="off">{t(lang, 'settings.touchDockOff')}</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>{t(lang, 'settings.helpbarTitle')}</strong>
          <span>{t(lang, 'settings.helpbarDesc')}</span>
        </div>
        <input
          id="set-helpbar"
          type="checkbox"
          className="set-check"
          checked={s.showFloatingHelp}
          onChange={e => actions.updateSettings({ showFloatingHelp: e.target.checked })}
        />
      </div>

      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
        <button
          id="set-tidy"
          type="button"
          className="btn btn-accent"
          onClick={() => {
            actions.closeModal();
            actions.autoTidy();
          }}
        >
          {t(lang, 'settings.tidyBtn')}
        </button>
        <button id="set-reset" type="button" className="btn" onClick={actions.resetSettings}>
          {t(lang, 'settings.resetBtn')}
        </button>
      </div>
    </ModalShell>
  );
};
