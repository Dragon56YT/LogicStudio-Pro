import React from 'react';
import { StudioActions, StudioUIState } from '../studioTypes';

interface OnboardingTourProps {
  state: StudioUIState;
  actions: StudioActions;
}

const STEPS = [
  {
    title: '1. Menú contextual con clic derecho',
    desc: 'Haz clic derecho sobre cualquier chip, cable o fondo del lienzo para editar etiquetas, rotar, enviar al osciloscopio o limpiar cables huérfanos.'
  },
  {
    title: '2. Cableado y Túneles inalámbricos',
    desc: 'Arrastra desde un pin de salida hasta uno de entrada para cablear. Si un cable queda largo, arrastra su punto central o conviértelo en Túnel.'
  },
  {
    title: '3. Paleta rápida con Ctrl+K',
    desc: 'Pulsa Ctrl+K (o ⌘K) en cualquier momento para buscar y añadir cualquier chip de 1–64 bits o ejecutar acciones al instante con ↑/↓ y Enter.'
  }
];

export const OnboardingTour: React.FC<OnboardingTourProps> = ({ state, actions }) => {
  if (state.onboardingStep === null || state.activeModal !== null) return null;

  const idx = Math.max(0, Math.min(STEPS.length - 1, state.onboardingStep));
  const step = STEPS[idx];
  const isLast = idx === STEPS.length - 1;

  return (
    <aside
      id="onboarding-tour"
      className="onboarding-tour"
      role="region"
      aria-label="Guía rápida de 3 pasos"
    >
      <div className="onboarding-tour-head">
        <span className="beta-badge">Guía rápida · {idx + 1}/3</span>
        <button
          id="onboarding-close"
          type="button"
          className="btn btn-icon"
          style={{ width: 22, height: 22 }}
          aria-label="Cerrar guía rápida"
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
          Omitir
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
              ← Ant.
            </button>
          )}
          <button
            id="onboarding-next"
            type="button"
            className="btn btn-accent"
            style={{ height: 24, fontSize: 11 }}
            onClick={() => (isLast ? actions.dismissOnboarding() : actions.setOnboardingStep(idx + 1))}
          >
            {isLast ? '¡Listo!' : 'Siguiente →'}
          </button>
        </div>
      </div>
    </aside>
  );
};
