# Arquitectura de LogicStudio Pro

## Visión general

**LogicStudio Pro** separa estrictamente el **motor lógico determinista** (`src/engine/`) de la **capa de renderizado e interacción** (`src/ui/`, `src/App.tsx`, `src/index.css`). Esto permite probar toda la aritmética `BigInt`, memorias, compilación LogicScript y exportación Logisim sin depender del DOM.

```text
src/
├── App.tsx                     # Estructura JSX principal, área de lienzo y modales React
├── main.tsx                    # Punto de entrada React 19 + montaje del controlador
├── index.css                   # Sistema visual (Cyber Dark, Blueprint, Clean Lab) y responsive
├── engine/
│   ├── types.ts                # Tipos de componentes, pines, cables (.lspro), validación y estado
│   ├── catalog.ts              # Catálogo de 144 bloques, geometría de pines y sanitizeCircuitGraph
│   ├── simulator.ts            # Evaluador combinacional/secuencial 1..64 bits (BigInt) + GPU/Raycast
│   ├── logicscript.ts          # Compilador/exportador LogicScript v2 + Prompt IA Beta 0.4
│   ├── lessons.ts              # Academia LogicStudio (10 lecciones guiadas desde 0)
│   ├── challenges.ts           # 32 retos con pistas y validadores por tabla de verdad
│   ├── booleanSynth.ts         # Sintetizador booleano ƒ(x) y generador de tabla de verdad/CSV
│   ├── logisimExport.ts        # Exportador XML compatible con Logisim-evolution (.circ)
│   └── engine.test.ts          # Suite unitaria node:test (26 pruebas deterministas del motor)
├── presets/
│   ├── circuits.ts             # 19 circuitos demo precargados
│   └── funnyAnimation32.ts     # Motor procedural de 32 escenas para ANIM32_GPU
└── ui/
    ├── studioController.ts     # Controlador central del estudio, autosave y comandos
    ├── studioTypes.ts          # Contratos de estado y acciones UI entre controlador y React
    ├── studioHelpers.ts        # Utilidades puras de formateo/saneamiento de UI
    ├── studioHelpers.test.ts   # Suite unitaria node:test (7 pruebas de helpers UI)
    ├── canvasInteraction.ts    # Interacción de ratón/trackpad, cableado y teclado en lienzo
    ├── canvasRenderer.ts       # Renderizador Canvas 2D + LUT RGB332_ABGR + caché minimapa
    ├── historyManager.ts       # Pila Deshacer/Rehacer con restauración segura de snapshots
    ├── challengesManager.ts    # Estado y validación interactiva de los 32 retos
    ├── learnManager.ts         # Estado y avance de la Academia desde 0
    ├── sound.ts                # Sintetizador WebAudio para zumbador y TONE_GEN
    └── components/             # Modales, Topbar, LibrarySidebar, InspectorPanel, MemModal, etc.
e2e/
└── studio.spec.ts              # 4 suites E2E Playwright (temas, desktop/móvil, ⌘K, Custom IC)
```

## Flujo de simulación y rendimiento

1. **Evaluación determinista (`evaluateCircuitDeterministic`)**: propaga señales `bigint | number` por orden topológico combinacional y actualiza flancos secuenciales (`clk`, `rst`, memorias, FIFO, `RAYCAST_CORE`, `ANIM32_GPU`), devolviendo si hubo cambios visibles para evitar repintados inútiles.
2. **Aceleración VGA RGB332**: la tabla precalculada `RGB332_ABGR` convierte bytes RGB332 en píxeles ABGR32 listos para `ImageData`, evitando cálculos por canal en cada frame.
3. **Formato nativo `.lspro`**: almacena `format: "logicstudio-pro"` junto a versiones, bloques, grupos (`groupId`/`groupName`/`groupColor`), curvatura/color personalizado de cables y memorias serializadas con precisión `BigInt` (`"123n"`). Mantiene retrocompatibilidad completa al abrir archivos `.json`.
