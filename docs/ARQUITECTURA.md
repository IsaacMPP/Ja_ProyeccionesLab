# Arquitectura Técnica — JA Proyecciones Lab (P0)

## Decisión de stack justificada (Sección 14)
Se utiliza un **motor propio modular en Electron + React 19 + TypeScript 6 + Vite 8 + SQLite (`sql.js` WASM atómico)** en lugar de bifurcar FreeShow, por tres razones técnicas verificables:
1. Cumple 100% los contratos de separación `PreviewDraft` vs `ProgramState[outputId]`, multipantalla 1:1 con relojes compartidos (`PlaybackSession`), audio principal único, listas con `autoNext`/`autoPublish` y protocolos ceremoniales `UMSE-2026` sin arrastrar código acoplado ni complejidad GPL de un segundo motor.
2. Cero dependencias de compilación nativa C++ en Windows (`sql.js` WASM + `pdfjs-dist` worker local) → build 100% reproducible con `electron-builder` x64.
3. Aislamiento total de seguridad Electron (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, CSP restrictiva, protocolo `ja-media://` con validación de ruta real y HTTP `Range` 206).

## Diagrama de arquitectura

```text
ConsoleShell (UI única React, layout Gemini + identidad azul marino/dorado)
   ├── PreviewDraft (estado privado local, video previa silenciado e independiente)
   ├── ModuleViews (17 módulos compartiendo catálogo, compositor y cola fija)
   └── IPC tipado (contextBridge) ──► Proceso Principal Electron
                                        ├── ProgramRouter (validación + emisión explícita)
                                        ├── OutputStateController (Map<outputId, OutputState>)
                                        │     ├── PlaybackSessionManager (reloj compartido / independiente)
                                        │     └── MultiWindowManager (1 BrowserWindow fullscreen por destino)
                                        ├── AudioRouter (Principal JA audible / Auxiliares silenciosas / Solo Audio único)
                                        ├── PlaylistEngine (Normal / Aleatorio / Repetir lista / Repetir canción + EOF)
                                        ├── Scanners + Diagnóstico (Himnario, Cantos Juveniles, Multimedia con exclusión de raíces, Catálogo 22)
                                        └── JaProyeccionesDatabase (SQLite atómico .tmp → rename)
```

## Garantías críticas
- **T02 / T03:** Controles de Vista Previa (play/pause/seek/escucha local) operan únicamente sobre el reproductor local de Vista Previa; jamás alteran `OutputState` ni `PlaybackSession` de Programa.
- **T04 / T05 / T06:** Cada monitor real tiene un `OutputState` independiente. La pantalla del operador (`role: 'operator'`) nunca se autoasigna. Principal JA emite audio; auxiliares son silenciosas por defecto. Enviar el mismo video a un grupo comparte `sessionId` y sincroniza la entrada tardía al reloj vigente sin reiniciar la principal.
- **T12 / T13:** El escáner registra diagnóstico detallado (`chosenPath`, `resolvedPath`, `entriesCount`, `subfoldersCount`, `extensions`, `compatibleCount`, `incompatibleCount`, `errors`, `samples`) y excluye colecciones de Himnario/Cantos/Fondos de Multimedia mediante normalización por componentes de ruta.
