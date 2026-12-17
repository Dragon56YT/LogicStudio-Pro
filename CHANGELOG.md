# Registro de cambios (Changelog)

Todos los cambios notables de **LogicStudio Pro** se documentan en este archivo.
El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/).

## [1.0.0] - 2026-12-03

### Añadido
- **Motor de simulación en Web Worker**: protocolo tipado (`sim.worker.ts` + `SimulationBridge`) con soporte completo de `BigInt`, transferencia cero-copia del framebuffer VGA, sincronización parcial de entradas, watchdog ante bloqueos y respaldo síncrono automático.
- **Gestor de Proyectos Locales y Guardado Seguro**: administración multi-proyecto (`ProjectsModal`) con creación, apertura, renombrado inline, duplicación, eliminación, exportación `.lspro`, aviso ante cambios sin guardar (`confirm-unsaved-modal` + `beforeunload`), tolerancia a `QuotaExceededError` y recuperación ante autoguardado corrupto.
- **Biblioteca Global y Edición Interna de Custom ICs**: persistencia global de Custom ICs (`logicstudio_pro_v1_custom_ics`), entrada al editor interno con doble clic / Inspector / Biblioteca, barra de navegación *breadcrumb* (`Guardar y volver` / `Descartar`) y resincronización automática de pines y cables en todas las instancias del circuito.
- **Interfaz Bilingüe Completa (ES / EN)**: cambio instantáneo desde la barra superior (`ES`/`EN`) y Ajustes, sincronizado con `<html lang>`.
- **ErrorBoundary con Rescate de Circuito**: pantalla de recuperación ante fallos de renderizado con descarga directa de copia `.lspro` desde el autoguardado local.

### Mejorado
- **Modularización progresiva del controlador**: extracción de comandos de lienzo a `src/ui/canvasCommands.ts`, gestión de proyectos en `src/ui/projectManager.ts` y gestión de subcircuitos en `src/ui/customIcManager.ts`.
- **Formato `.lspro` v1.0 y Accesibilidad**: cabecera `version: "1.0"` 100% retrocompatible con `.lspro` `0.3` y `0.4`, y anillos `:focus-visible` consistentes en los tres temas visuales.

## [Beta 0.4] - 2026-11-27

### Añadido
- **LogicScript v2**: soporte completo de ancho de bits arbitrario (`bits=1..64`), `val=` junto a `value=`, cierre de bucles con `end` / `endfor`, alias ergonómicos (`HEX_N`, `DEC_N`, `BAR_N`), expansión inteligente de pines `p0..pK` en `SPLITTER` y `MERGER`, atributos `group=` / `groupcolor=`, auto-layout DAG agrupado, supresión de errores en cascada y Prompt IA Beta 0.4 ampliado.
- **Agrupación visual en lienzo**: creación y gestión de módulos con marco translúcido y etiqueta (`Ctrl+G` / `Ctrl+Shift+G`, botón `⊞ Grupo`, menú contextual e inspector lateral).
- **Cables articulados y personalizables**: ajuste de curvatura (`curveOffset`) arrastrando el manejador, reinicio con doble clic/menú, color personalizado por cable e Inspector de Cable dedicado.
- **Academia LogicStudio (Modo Aprendizaje desde 0)**: 10 lecciones interactivas guiadas con teoría, pistas, plantilla inicial cargable, comprobación automática y barra de progreso.
- **Programador Visual RAM / ROM mejorado**: 4 pestañas especializadas (`Editor Hex / ASCII`, `Mapa DOOM 16×16`, `Partitura TONE_GEN`, `Guía desde 0 & Desensamblador RISC-16`), búsqueda Hex/ASCII, patrones de relleno e importación/exportación `.hex`, `.csv` y `mem=`.
- **Formato nativo `.lspro`**: guardado y apertura preservando enteros `BigInt`, grupos y geometría/color de cables (manteniendo compatibilidad con `.json` heredados).
- **Retos ampliados (32 en total)**: 5 nuevos desafíos, cajas de pista integradas y barra de reto superior sin solapamientos.
- **Demo 13 (`Túnel 3D Infinito`)**: renderizado en tiempo real RGB332 sobre VGA `64×48`.
- **Demo 16 (`Animación 32 Escenas: Pepe el Bot vs El Bug`)**: reproducción fluida de 32 escenas sincronizadas en VGA `64×48`, LCD `16×2` ASCII y sintetizador `TONE_GEN`.

### Mejorado
- **Rendimiento para equipos de bajos recursos**: tabla precalculada `RGB332_ABGR`, delta-skipping en animación de 32 escenas, modos configurables de bajo consumo y barra superior compacta/responsive (`1360px` / `1440px` / móvil).
- **Controles DOOM 3D**: disparo reubicado a `E`, `J` o `Enter` para que `F` ejecute siempre *Centrar y Ajustar Vista*.

### Corregido
- **Motor e importación segura**: desbloqueo de `ANIM32_GPU` en modo escena manual (`use_ext = 1`), validación `BigInt` en retos (`validateChallenge`) y saneamiento completo (`sanitizeCircuitGraph`) al importar `.lspro`/`.json`, restaurar historial o cargar autoguardado de `localStorage`.
- **LogicScript v2 y Paleta `⌘K`**: pines reales (`COUNTER_N.load`, `RAM_N`/`ROM_N` `d`/`q`, `VGA_SCREEN` `x`/`y`, `GAMEPAD.bus`) y opcodes `ALU_N` alineados en el prompt IA; búsqueda por ID técnico (`[ALU_N]`, etc.) en `⌘K`.
- **Interacción y UI**: aislamiento de atajos globales al escribir en `KEYBOARD_ASCII`, conservación de selección en `ROTARY_ENC` con `Shift+Click`, exclusión mutua entre paneles laterales en móvil (`<= 720px`) y liberación de Blob URLs / temporizadores.

## [Beta 0.3] - 2026-11-26

### Añadido
- Arquitectura escalable `BigInt` hasta 64 bits (`ALU_N`, `ADDER_N`, `REG_N`, `COUNTER_N`, `RAM_N`, `ROM_N`, `DUAL_RAM_N`, `FIFO_N`, `STACK_LIFO`).
- Núcleo `RAYCAST_CORE` para DOOM 3D hardware, pantalla `VGA_SCREEN` `64×48`, `LCD_TEXT` `16×2`, `TEXT_CONSOLE` `24×8`, `TONE_GEN` WebAudio y exportación `.circ` a Logisim-evolution.
- Sintetizador booleano `ƒ(x)`, generador de tabla de verdad con exportación CSV, analizador lógico multicanal y chips encapsulados (`CUSTOM_IC`).
