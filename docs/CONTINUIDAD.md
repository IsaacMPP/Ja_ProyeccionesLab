# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.28.2` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v32`):** `release-v32\JA-Proyecciones-Lab-Portable-1.28.2-x64.exe` (`163,212,473` bytes · SHA-256: `088613E22DF1D20F7F115F84F45183AEC06B9CE502225620192E5E01DD1F7915`)  
**Instalador Windows x64 (`release-v32`):** `release-v32\JA-Proyecciones-Lab-Setup-1.28.2-x64.exe` (`186,342,069` bytes · SHA-256: `C4C1CB06BA62535362EDAF8846B6D0CB1D4E4D5A9A9D1B209F86DADD42AD72D4`)  
**Ejecutable desempaquetado Portable (`release-v32`):** `release-v32\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `198359E2559F7E3CD2E16AD07C99978E1777DC896DA22BE82C44C03D4E5DB8AD`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v32\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v32-mac-source\JA-Proyecciones-Lab-1.28.2-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **10 suites, 46/46 pruebas aprobadas** (incluyendo `T32` Congelar profesional, `T33` Control Remoto Wi-Fi y `T34` regresión anti-bloqueo de fundido con video de fondo).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v32`: **OK** (`v1.28.2`, corrección visual de QR contenido, alineación de cabecera y contraste en el panel de Control Remoto).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
