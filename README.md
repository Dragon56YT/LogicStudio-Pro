![LogicStudio Pro Banner](docs/banner.svg)

# LogicStudio Pro 1.0

[![Licencia: MIT](https://img.shields.io/badge/Licencia-MIT-00f2fe.svg)](LICENSE)
[![Versión](https://img.shields.io/badge/Versi%C3%B3n-1.0.0-10b981.svg)](CHANGELOG.md)
[![Stack](https://img.shields.io/badge/Stack-React%2019%20%C2%B7%20TypeScript%20%C2%B7%20Vite-3b82f6.svg)](#stack-t%C3%A9cnico)

**Simulador lógico digital interactivo de 1 a 64 bits** en tiempo real directamente en el navegador con motor en **Web Worker**, **gestor de proyectos locales**, **Custom ICs editables en profundidad**, interfaz bilingüe **ES / EN**, CPUs RISC-16, sintetizador WebAudio, pantalla VGA RGB332 de `64×48`, **DOOM 3D Raycaster Hardware** y una **animación procedural de 32 escenas**.

- 🌐 **Demo online:** [https://logicstudio-pro.ai.studio](https://logicstudio-pro.ai.studio)
- 👨‍💻 **Autor:** Alejandro Arbós Gómez
- 📄 **Licencia:** [MIT License](LICENSE)

---

## Capturas

| DOOM 3D Raycaster Hardware | Animación 32 Escenas + VGA + LCD | Academia desde 0 (10 Lecciones) |
| :---: | :---: | :---: |
| ![DOOM 3D Raycaster en LogicStudio Pro](capturas/cover.png) | ![Animación 32 escenas Pepe el Bot vs El Bug](capturas/captura-2.png) | ![Academia LogicStudio desde 0](capturas/captura-3.png) |

---

## Características principales

- **Motor en Web Worker + Fallback Síncrono**: la simulación continua y el modo `TURBO` / `×100` se ejecutan en segundo plano sin bloquear la UI, transfiriendo el framebuffer VGA por `ArrayBuffer` transferibles e incluyendo watchdog ante bloqueos.
- **Arquitectura exacta de 1 a 64 bits (`BigInt`)**: **144 bloques digitales** organizados por categorías (puertas, aritmética/ALU de 16 operaciones, MUX/DEMUX hasta 32 vías, secuenciales, memorias RAM/ROM/DualRAM/FIFO/LIFO, sensores ADC/Encoder, UART 8N1, CRC-8/CRC-16, VGA `64×48`, LCD `16×2`, consola `24×8`, sintetizador `TONE_GEN`, `RAYCAST_CORE` y `ANIM32_GPU`).
- **Custom ICs Globales y Edición Interna**: empaqueta cualquier circuito en un chip reutilizable persistido globalmente, edita su esquema interno con doble clic o desde la biblioteca/inspector (barra *breadcrumb* superior) y resincroniza pines/cables al guardar.
- **Gestor de Proyectos Locales y Guardado Seguro**: crea, abre, renombra, duplica, elimina y exporta proyectos locales con protección ante cambios sin guardar (`beforeunload` + modal de confirmación), recuperación automática ante almacenamiento corrupto y `ErrorBoundary` con descarga de copia de emergencia `.lspro`.
- **Interfaz Bilingüe Completa (ES / EN)**: cambio instantáneo entre Español e Inglés desde la barra superior o Ajustes.
- **LogicScript v2 + Prompt IA**: crea o exporta circuitos completos por código con anchos `1..64` bits, macros (`macro..endmacro`), bucles (`for..end`/`endfor`), agrupación automática, diagnósticos detallados copiables para IA y prompt maestro integrado.
- **Programador Visual RAM / ROM**: editor multipestaña con vista **Hex / ASCII**, editor visual de **Mapa DOOM 16×16**, compositor de **Partitura `TONE_GEN`** y **Guía desde 0 + Desensamblador RISC-16**, además de importación/exportación `.hex`, `.csv` y `mem=`.
- **Academia desde 0 y 32 Retos**: 10 lecciones guiadas paso a paso (`🎓 Aprender`) y 32 desafíos interactivos (`🎯 Retos`) con pistas y verificación automática por tabla de verdad.
- **Formatos y exportación**: formato nativo `.lspro` v1.0 (100% retrocompatible con `.lspro` v0.3/v0.4 y `.json`), exportación XML para **Logisim-evolution (`.circ`)** y captura **PNG**.

---

## Instalación y uso local

Requisitos: **Node.js 20+** y **npm**.

```bash
# 1. Clonar el repositorio
git clone https://github.com/Dragon56YT/LogicStudio-Pro.git
cd LogicStudio-Pro

# 2. Instalar dependencias
npm install

# 3. Iniciar servidor de desarrollo (http://localhost:3000)
npm run dev
```

### Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor Vite en el puerto `3000` |
| `npm run lint` | Comprobación estática de tipos TypeScript (`tsc --noEmit`) |
| `npm test` | Ejecuta las pruebas unitarias del motor, helpers y módulos v1.0 (`src/engine/engine.test.ts`, `src/ui/studioHelpers.test.ts`, `src/ui/v1Modules.test.ts`) |
| `npm run test:e2e` | Ejecuta las suites E2E en Chromium con Playwright (`e2e/studio.spec.ts`) |
| `npm run build` | Genera la compilación de producción en `dist/` |
| `npm run preview` | Previsualiza la build de producción en local |

> **Nota sobre privacidad y entorno:** el simulador se ejecuta **100% en cliente (navegador)** y no requiere claves API ni servidor backend para funcionar. El archivo `.env.example` se conserva únicamente como plantilla estándar vacía.

---

## Atajos de teclado esenciales

| Atajo | Acción |
| --- | --- |
| `Espacio` / `P` | Pausar o reanudar la simulación (arrastrar con `Espacio` mueve el lienzo) |
| `F` | Centrar y ajustar la vista al circuito |
| `R` / `H` | Rotar `90°` / Voltear componente seleccionado |
| `F2` | Editar etiqueta o nota inline |
| `Ctrl+G` / `Ctrl+Shift+G` | Agrupar / Sacar del grupo los bloques seleccionados |
| `Ctrl+Z` / `Ctrl+Y` | Deshacer / Rehacer |
| `Ctrl+K` | Abrir Paleta de Comandos rápida (busca por nombre o ID como `ALU_N`) |
| `O` | Ordenar circuito automáticamente (DAG por grupos) |
| `W` / `A` / `S` / `D` + `E`/`J`/`Enter` | Control de Gamepad / DOOM 3D |

---

## Stack técnico

- **Frontend:** React 19 + TypeScript + Vite 8 + Tailwind CSS v4
- **Renderizado y Audio:** Canvas 2D optimizado + WebAudio API (`soundFX`)
- **Pruebas:** `node:test` (`tsx`) sobre el motor determinista + Playwright E2E

## Documentación adicional

- [Arquitectura del sistema (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md)
- [Referencia rápida de LogicScript v2 (`docs/LOGICSCRIPT.md`)](docs/LOGICSCRIPT.md)
- [Historial de cambios (`CHANGELOG.md`)](CHANGELOG.md)
- [Guía de contribución (`CONTRIBUTING.md`)](CONTRIBUTING.md)
- [Código de Conducta (`CODE_OF_CONDUCT.md`)](CODE_OF_CONDUCT.md)
- [Política de Seguridad (`SECURITY.md`)](SECURITY.md)

---

## Licencia

Distribuido bajo la **Licencia MIT** completa y abierta. Consulta el archivo [`LICENSE`](LICENSE) para conocer los términos legales de uso, modificación y distribución.
© 2026 **Alejandro Arbós Gómez**.
