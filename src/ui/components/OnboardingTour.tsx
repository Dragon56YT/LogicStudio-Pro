import React from 'react';
import { t } from '../i18n';
import { StudioActions, StudioUIState } from '../studioTypes';

interface OnboardingTourProps {
  state: StudioUIState;
  actions: StudioActions;
}

const STEPS_ES = [
  {
    title: '1. Menú contextual con clic derecho',
    desc: 'Haz clic derecho sobre cualquier chip, cable o fondo del lienzo para editar etiquetas, rotar, enviar al osciloscopio o limpiar cables huérfanos.'
  },
  {
    title: '2. Cableado, Túneles e ICs editables',
    desc: 'Arrastra desde un pin de salida hasta uno de entrada para cablear. Doble clic en un Custom IC te permite abrir y editar su circuito interno.'
  },
  {
    title: '3. Paleta rápida con Ctrl+K y Proyectos',
    desc: 'Pulsa Ctrl+K (o ⌘K) para buscar chips de 1–64 bits y acciones, y guarda múltiples circuitos en Proyectos.'
  }
];

const STEPS_EN = [
  {
    title: '1. Right-click context menu',
    desc: 'Right-click any chip, wire, or the canvas background to edit labels, rotate, attach oscilloscope probes, or clean orphan wires.'
  },
  {
    title: '2. Wiring, Tunnels & Editable Custom ICs',
    desc: 'Drag from any output pin to an input pin to wire. Double-click a Custom IC to open and edit its internal subcircuit.'
  },
  {
    title: '3. Command Palette (Ctrl+K) & Projects',
    desc: 'Press Ctrl+K (or ⌘K) anytime to insert 1–64 bit chips or run commands, and organize circuits in Local Projects.'
  }
];

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ state, actions }) => {
  if (state.onboardingStep === null || state.activeModal !== null) return null;

  const lang = state.language;
  const steps = lang === 'en' ? STEPS_EN : STEPS_ES;
  const idx = Math.max(0, Math.min(steps.length - 1, state.onboardingStep));
  const step = steps[idx];
  const isLast = idx === steps.length - 1;

  return (
    <aside
      id="onboarding-tour"
      className="onboarding-tour"
      role="region"
      aria-label={t(lang, 'tour.badge', { step: idx + 1 })}
    >
      <div className="onboarding-tour-head">
        <span className="beta-badge">{t(lang, 'tour.badge', { step: idx + 1 })}</span>
        <button
          id="onboarding-close"
          type="button"
          className="btn btn-icon"
          style={{ width: 22, height: 22 }}
          aria-label={t(lang, 'common.close')}
          onClick={actions.dismissOnboarding}
        >
          ✕
        </button>
      </div>
      <strong className="onboarding-tour-title">{step.title}</strong>
      <p className="onboarding-tour-desc">{step.desc}</p>
      <div className="onboarding-tour-foot">
        <button
          id="onboarding-skip"
          type="button"
          className="btn"
          style={{ height: 24, fontSize: 11 }}
          onClick={actions.dismissOnboarding}
        >
          {t(lang, 'tour.skip')}
        </button>
        <div style={{ display: 'flex', gap: 5 }}>
          {idx > 0 && (
            <button
              id="onboarding-prev"
              type="button"
              className="btn"
              style={{ height: 24, fontSize: 11 }}
              onClick={() => actions.setOnboardingStep(idx - 1)}
            >
              {t(lang, 'tour.prev')}
            </button>
          )}
          <button
            id="onboarding-next"
            type="button"
            className="btn btn-accent"
            style={{ height: 24, fontSize: 11 }}
            onClick={() => (isLast ? actions.dismissOnboarding() : actions.setOnboardingStep(idx + 1))}
          >
            {isLast ? t(lang, 'tour.done') : t(lang, 'tour.next')}
          </button>
        </div>
      </div>
    </aside>
  );
};
