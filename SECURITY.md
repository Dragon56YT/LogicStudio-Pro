# Política de Seguridad

## Arquitectura y privacidad

**LogicStudio Pro** se ejecuta íntegramente en el navegador del usuario (React + TypeScript + Canvas 2D). No requiere servidor propio, base de datos ni credenciales/claves API externas para simular circuitos, guardar proyectos `.lspro` o exportar a Logisim `.circ`.

El almacenamiento local se realiza exclusivamente mediante `localStorage` en el propio navegador del usuario y descargas locales de archivos.

## Versiones soportadas

| Versión | Estado de soporte |
| --- | --- |
| Beta 0.4 (`main`) | ✅ Mantenida activamente |
| < 0.4 | ❌ Sin soporte |

## Cómo reportar una vulnerabilidad

Si detectas un problema de seguridad (por ejemplo, ejecución de código no deseado al importar archivos `.lspro`/`.json`/LogicScript o fallos graves de validación):

1. **No publiques detalles explotables en un Issue abierto.**
2. Envía un reporte privado a **`arbosjandro@gmail.com`** (o usa *Private Vulnerability Reporting* en la pestaña **Security** de GitHub) con:
   - Descripción del problema y pasos mínimos para reproducirlo.
   - Archivo de ejemplo o entrada que desencadena el fallo.
   - Impacto estimado.

Se confirmará la recepción lo antes posible para preparar un parche en la rama principal.
