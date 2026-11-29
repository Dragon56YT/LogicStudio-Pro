# Guía de contribución a LogicStudio Pro

¡Gracias por tu interés en contribuir a **LogicStudio Pro**! Todo aporte —reportes de fallos, mejoras de usabilidad, nuevos componentes digitales, lecciones o documentación— es bienvenido.

## Cómo colaborar

1. **Reportar bugs o proponer ideas**
   - Abre un Issue usando las plantillas de `.github/ISSUE_TEMPLATE/` (*Reporte de Bug* o *Sugerencia / Nueva Función*).
   - Si el fallo ocurre al compilar **LogicScript**, incluye el bloque de diagnóstico generado por la propia app o el archivo `.lspro` / `.json`.

2. **Entorno de desarrollo local**
   ```bash
   git clone https://github.com/Dragon56YT/LogicStudio-Pro.git
   cd LogicStudio-Pro
   npm install
   npm run dev
   ```

3. **Comprobaciones obligatorias antes de enviar un Pull Request**
   Asegúrate de que todo compila y supera la batería completa de pruebas:
   ```bash
   npm run lint
   npm test
   npm run build
   npm run test:e2e
   ```

4. **Convenciones del proyecto**
   - El código del motor de simulación (`src/engine/`) es puro y determinista sobre `BigInt`, desacoplado de la interfaz (`src/ui/` y `src/App.tsx`).
   - Todo cambio en componentes, catálogo o LogicScript debe venir acompañado de pruebas en `src/engine/engine.test.ts` (o `src/ui/studioHelpers.test.ts` / `e2e/studio.spec.ts` para interfaz).
   - La interfaz y los textos dirigidos al usuario mantienen el idioma **español**.
   - Nunca subas claves privadas, tokens ni archivos `.env` reales.

## Licencia de las contribuciones

Al enviar un Pull Request a este repositorio aceptas que tu contribución quede publicada bajo la misma [Licencia MIT](LICENSE) del proyecto.
