# JA Proyecciones Lab

Consola audiovisual de escritorio para proyección en vivo de culto y Ministerio Juvenil Adventista (Windows 11 x64), construida en entorno aislado de laboratorio según `JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Rev. 1.0) y el **Manual de Ceremonias de Clubes JA — UMSE (Edición 2026)**.

## Identidad y aislamiento
- **Producto:** `JA Proyecciones Lab`
- **App ID:** `mx.japroyecciones.lab`
- **Versión:** `1.0.0-lab.1`
- **Datos de usuario aislados:** `%APPDATA%\JA Proyecciones Lab` (no sobreescribe instalaciones previas de `JA Studio` ni `JA_Proyecciones2`).

## Capacidades principales
- **Multipantalla real (1:1 por pantalla):** Pantalla principal del operador protegida (`role: 'operator'`), Salida Principal JA con audio (`muted: false`), y Salidas Auxiliares silenciosas por defecto (`muted: true`) con transferencia B→A, identificación temporal y sincronización de sesión compartida sin reiniciar Principal (T05).
- **Separación estricta Vista Previa / Programa (T03):** El monitor de Vista Previa tiene controles locales propios (play/pause, seek y escucha local) que nunca alteran la salida al público.
- **Canal único global Solo Audio (T16):** Barra inferior persistente capaz de reproducir MP3/WAV o la pista de audio de videos/himnos locales encima de Biblia, diapositivas o fondos sin cambiar la visual en vivo, con atenuación automática configurable.
- **Biblia offline y Editor Visual (T08–T10):** Importación local de versiones autorizadas (JSON/CSV/FSB), búsqueda por citas abreviadas en español (`Gn 1:1`, `Rt 2:1`) o texto completo, plantillas visuales y modo Preparación vs. Seguimiento en vivo cruzando capítulos.
- **Himnario Adventista y Cantos Juveniles independientes (T11–T12):** Dos colecciones separadas, múltiples carpetas, selección directa de archivos, orden numérico natural para 613+ pistas paginadas y Panel de Diagnóstico transparente en caso de 0 archivos detectados.
- **Multimedia general sin duplicados (T13–T14):** Múltiples carpetas con exclusión automática por ruta normalizada de las carpetas ya vinculadas en Himnario/Cantos/Fondos. Desvincular nunca elimina archivos del disco.
- **YouTube oficial visible (T20):** Validación estricta de dominio oficial e ID de 11 caracteres; solo reproductor oficial embebido visible (sin descarga ni audio oculto).
- **Listas de reproducción separadas del Programa de culto (T17–T19):** 4 modos excluyentes (Normal, Aleatorio, Repetir lista, Repetir canción) sin reiniciar la pista actual, `autoPublish` desactivado por defecto (opt-in) y protección `runToken` contra condiciones de carrera.
- **Suite Ministerio Juvenil UMSE 2026 (T23–T27):** Emblemas e ideales con 22 recursos de inventario + 12 ranuras pendientes, Consola de Honores (dentro/fuera de iglesia, LJ y GM), 5 ceremonias oficiales con discrepancias explícitas y suma real de tiempos, Aspirantes (CSV y fotos), Presentaciones PDF/16:9, Fondos/Logos y Visor integrado del Manual UMSE 2026.

## Comandos de desarrollo y compilación
```powershell
npm install
npm run typecheck
npm test
npm run build
npx electron-builder --win nsis --x64
```

## Documentación técnica
- [docs/ALCANCE.md](docs/ALCANCE.md)
- [docs/ARQUITECTURA.md](docs/ARQUITECTURA.md)
- [docs/PLAN_FASES.md](docs/PLAN_FASES.md)
- [docs/MATRIZ_CONTROLES.md](docs/MATRIZ_CONTROLES.md)
- [docs/REGISTRO_MAESTRO.md](docs/REGISTRO_MAESTRO.md)
- [docs/CONTINUIDAD.md](docs/CONTINUIDAD.md)
- [docs/GUIA-OPERADOR.md](docs/GUIA-OPERADOR.md)
