import React from 'react';
import { NavigationMode, PerfProfile, QualityMode, WireStyle, WireVisibilityMode } from '../../engine/types';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface SettingsModalProps {
  state: StudioUIState;
  actions: StudioActions;
}

const PERF_PROFILES: Array<{ id: PerfProfile; label: string }> = [
  { id: 'high', label: 'Alta Calidad' },
  { id: 'balanced', label: 'Balanceado' },
  { id: 'eco', label: 'Portátil Eco' },
  { id: 'potato', label: 'Ultra Ligero' }
];

export const SettingsModal: React.FC<SettingsModalProps> = ({ state, actions }) => {
  const open = state.activeModal === 'settings-modal';
  const s = state.settings;

  return (
    <ModalShell
      id="settings-modal"
      open={open}
      onClose={actions.closeModal}
      title={<span>⚙ Ajustes y Optimización (guardados automáticamente)</span>}
      closeLabel="Cerrar ajustes"
      maxWidth={590}
    >
      <div className="perf-profile-box">
        <div className="field-label" style={{ marginBottom: 6 }}>
          Perfil rápido de rendimiento (PC / Portátil bajos recursos)
        </div>
        <div className="perf-profile-grid">
          {PERF_PROFILES.map(p => (
            <button
              key={p.id}
              type="button"
              className={`btn perf-profile-btn${(s.perfProfile || 'balanced') === p.id ? ' btn-active' : ''}`}
              onClick={() => actions.applyPerfProfile(p.id)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      <div className="set-row">
        <div>
          <strong>Límite de FPS de pantalla</strong>
          <span>Limitar a 30 o 15 FPS ahorra mucha CPU/batería en portátiles o circuitos VGA grandes.</span>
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
          <strong>Presupuesto ciclos TURBO/frame</strong>
          <span>Ciclos máximos por fotograma en modo TURBO (VGA/DOOM/Anim32). Menor = UI más fluida.</span>
        </div>
        <select
          id="set-turbo-cycles"
          className="select-control mono"
          style={{ width: 132 }}
          value={s.turboMaxCycles || 512}
          onChange={e => actions.updateSettings({ turboMaxCycles: Number(e.target.value) || 512 })}
        >
          <option value={2048}>2048 (Máx)</option>
          <option value={1024}>1024</option>
          <option value={512}>512 (Def.)</option>
          <option value={256}>256 (Ligero)</option>
          <option value={128}>128 (Patata)</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>Doble clic para editar etiqueta</strong>
          <span>Desactivado por defecto para no interrumpir clics rápidos. Usa F2 o clic derecho.</span>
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
          <strong>Abrir Osciloscopio al iniciar</strong>
          <span>Si lo desactivas, el panel del analizador permanecerá cerrado al abrir la app.</span>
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
          <strong>Modo de navegación (Trackpad / Ratón)</strong>
          <span>Auto detecta gestos de 2 dedos (pan) y pinch (zoom) en trackpad; Ratón usa la rueda para zoom.</span>
        </div>
        <select
          id="set-nav"
          className="select-control"
          style={{ width: 132 }}
          value={s.navigationMode}
          onChange={e => actions.updateSettings({ navigationMode: e.target.value as NavigationMode })}
        >
          <option value="auto">Auto (Híbrido)</option>
          <option value="trackpad">Trackpad</option>
          <option value="mouse">Ratón</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>Ancho de bus predeterminado (1–64 bits)</strong>
          <span>Ancho inicial al añadir nuevos bloques escalables (ALU_N, Registros, RAM_N…).</span>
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
          <strong>Estilo de cables predeterminado</strong>
          <span>Ortogonal organiza los buses en carriles limpios con esquinas redondeadas.</span>
        </div>
        <select
          id="set-wire"
          className="select-control"
          style={{ width: 132 }}
          value={state.wireStyle}
          onChange={e => actions.updateSettings({ defaultWireStyle: e.target.value as WireStyle })}
        >
          <option value="bezier">Bézier</option>
          <option value="orthogonal">Ortogonal</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>Visibilidad de cables (Anti-lío)</strong>
          <span>Atenúa cables en 0 o muestra solo los conectados al componente seleccionado.</span>
        </div>
        <select
          id="set-wire-vis"
          className="select-control"
          style={{ width: 132 }}
          value={state.wireVisibility}
          onChange={e => actions.updateSettings({ wireVisibility: e.target.value as WireVisibilityMode })}
        >
          <option value="all">Todos visibles</option>
          <option value="dim_inactive">Atenuar inactivos</option>
          <option value="selected_only">Solo selección</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>Calidad gráfica</strong>
          <span>Auto ajusta sombras y brillo si bajan los FPS en circuitos enormes.</span>
        </div>
        <select
          id="set-quality"
          className="select-control"
          style={{ width: 132 }}
          value={s.quality}
          onChange={e => actions.updateSettings({ quality: e.target.value as QualityMode })}
        >
          <option value="auto">Auto</option>
          <option value="high">Alta</option>
          <option value="low">Baja</option>
          <option value="eco">Eco (PC lento)</option>
        </select>
      </div>

      <div className="set-row">
        <div>
          <strong>Modo Eco (PC / Portátiles bajos recursos)</strong>
          <span>Reduce DPR a 1×, limita FPS inactivos y desactiva brillos y partículas para ahorrar batería y CPU.</span>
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
          <strong>Partículas en los cables</strong>
          <span>Pulsos luminosos viajando por señales y buses activos.</span>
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
          <strong>Mostrar rejilla de puntos en el lienzo</strong>
          <span>Desactivarla acelera el renderizado en pantallas grandes o hardware antiguo.</span>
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
          <strong>Etiquetas de ancho (8b/64b) sobre cables</strong>
          <span>Desactivarlo limpia la vista y reduce dibujado de texto en buses densos.</span>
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
          <strong>Reducir animaciones de interfaz</strong>
          <span>Desactiva transiciones CSS y efectos de rebote para respuesta instantánea.</span>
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
          <strong>Mostrar contador FPS en barra inferior</strong>
          <span>Oculto por defecto para mantener la barra limpia.</span>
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
          <strong>Ajustar a la cuadrícula</strong>
          <span>Los componentes saltan de 10 en 10 px al moverlos.</span>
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
          <strong>Mostrar minimapa flotante</strong>
          <span>Vista rápida del circuito en la esquina inferior derecha.</span>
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
          <strong>Mostrar barra de ayuda rápida</strong>
          <span>Leyenda superior de atajos básicos sobre el lienzo.</span>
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
          Ordenar circuito automáticamente (O)
        </button>
        <button id="set-reset" type="button" className="btn" onClick={actions.resetSettings}>
          Restablecer ajustes
        </button>
      </div>
    </ModalShell>
  );
};
