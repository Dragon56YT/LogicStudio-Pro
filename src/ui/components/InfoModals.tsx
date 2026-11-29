import React from 'react';
import { StudioActions, StudioUIState } from '../studioTypes';
import { ModalShell } from './ModalShell';

interface InfoModalsProps {
  state: StudioUIState;
  actions: StudioActions;
}

const SHORTCUT_ITEMS: Array<[string, string]> = [
  ['Simular / pausar', 'Espacio'],
  ['Mover lienzo (Trackpad)', '2 Dedos'],
  ['Zoom (Trackpad)', 'Pinch / Ctrl+Rueda'],
  ['Paleta de comandos', 'Ctrl K'],
  ['Rotar / rotar inverso', 'R · Shift R'],
  ['Voltear', 'H'],
  ['Copiar / cortar / pegar', 'Ctrl C X V'],
  ['Duplicar', 'Ctrl D'],
  ['Deshacer / rehacer', 'Ctrl Z / Y'],
  ['Guardar proyecto (.lspro)', 'Ctrl S'],
  ['Borrar selección', 'Supr'],
  ['Mover selección', 'Flechas · Shift'],
  ['Centrar vista', 'F'],
  ['Modo sonda', 'P'],
  ['Ocultar biblioteca', 'B'],
  ['Construir script', 'Ctrl Enter'],
  ['Editar etiqueta', 'F2'],
  ['Ordenar circuito', 'O'],
  ['Agrupar / desagrupar', 'Ctrl G / ⇧Ctrl G'],
  ['Controles DOOM / Gamepad', 'WASD · E / J'],
  ['Esta ayuda', '?']
];

export const InfoModals: React.FC<InfoModalsProps> = ({ state, actions }) => {
  return (
    <>
      <ModalShell
        id="shortcuts-modal"
        open={state.activeModal === 'shortcuts-modal'}
        onClose={actions.closeModal}
        title={<span>⌨ Atajos de teclado y Trackpad</span>}
        closeLabel="Cerrar atajos"
        maxWidth={560}
      >
        <div className="kbd-grid">
          {SHORTCUT_ITEMS.map(([desc, key]) => (
            <div key={desc} className="kbd-row">
              <span>{desc}</span>
              <span className="kbd">{key}</span>
            </div>
          ))}
        </div>
      </ModalShell>

      <ModalShell
        id="credits-modal"
        open={state.activeModal === 'credits-modal'}
        onClose={actions.closeModal}
        title={<span>LogicStudio Pro — Versión Beta 0.4</span>}
        closeLabel="Cerrar créditos"
        footer={
          <>
            <span style={{ marginRight: 'auto', fontSize: 11, color: 'var(--text-muted)' }}>
              © 2026 Alejandro Arbós Gómez • Beta 0.4 • Licencia MIT
            </span>
            <button
              id="btn-reopen-onboarding"
              type="button"
              className="btn"
              onClick={actions.reopenOnboarding}
            >
              Ver guía rápida
            </button>
            <button type="button" className="btn btn-accent" onClick={actions.closeModal}>
              ¡Entendido!
            </button>
          </>
        }
      >
        <div
          style={{
            padding: 14,
            borderRadius: 12,
            background: 'var(--accent-soft)',
            border: '1px solid var(--border-strong)'
          }}
        >
          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--accent)', marginBottom: 4 }}>
            Creado y diseñado por Alejandro Arbós Gómez
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-primary)' }}>
            Simulador interactivo de electrónica digital y arquitectura de computadores de hasta 64 bits en tiempo real,
            con modo aprendizaje desde cero, cables articulados, agrupación de módulos, memorias visuales, pantallas VGA y
            motor 3D DOOM.
          </p>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, fontSize: '11.5px' }}>
          <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
            <span className="kbd">Espacio</span> Pausa / Arrastrar lienzo
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
            <span className="kbd">Ctrl+G</span> Agrupar selección
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
            <span className="kbd">2 Dedos / Pinch</span> Navegación Trackpad
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
            <span className="kbd">Ctrl+K</span> Paleta rápida de chips
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
            <span className="kbd">WASD · E / J</span> Controles Gamepad DOOM
          </div>
          <div style={{ padding: '8px 10px', borderRadius: 8, background: 'var(--bg-elevated)', border: '1px solid var(--border-subtle)' }}>
            <span className="kbd">F</span> Centrar circuito siempre
          </div>
        </div>
      </ModalShell>

      <ModalShell
        id="confirm-clear-modal"
        open={state.activeModal === 'confirm-clear-modal'}
        onClose={actions.closeModal}
        title={<span>Limpiar Lienzo</span>}
        closeLabel="Cerrar confirmación"
        maxWidth={400}
        footer={
          <>
            <button type="button" className="btn" onClick={actions.closeModal}>
              Cancelar
            </button>
            <button id="btn-confirm-clear" type="button" className="btn btn-danger-solid" onClick={actions.confirmClearCanvas}>
              Limpiar Todo
            </button>
          </>
        }
      >
        <p style={{ fontSize: '12.5px', color: 'var(--text-secondary)' }}>
          ¿Deseas eliminar todos los componentes y cables actuales del área de trabajo? Podrás revertirlo con{' '}
          <span className="kbd">Ctrl+Z</span>.
        </p>
      </ModalShell>
    </>
  );
};
