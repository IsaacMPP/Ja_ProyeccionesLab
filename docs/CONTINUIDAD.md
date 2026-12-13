# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Ejecutable Portable Windows x64 (`release-v21`):** `release-v21\JA-Proyecciones-Lab-Portable-1.0.0-lab.1-x64.exe` (`162,894,884` bytes · SHA-256: `8F0E1F3E109E556500252278F1A019CCC55AF0D1035DD3BBF7A0ADCEF5ABE7AB`)  
**Instalador Windows x64 (`release-v21`):** `release-v21\JA-Proyecciones-Lab-Setup-1.0.0-lab.1-x64.exe` (`185,852,249` bytes · SHA-256: `EEB2C232D8CB39477F0A6F4CAB5450DF98B17F47245DE9C80B23C0459881559D`)  
**Ejecutable desempaquetado Portable (`release-v21`):** `release-v21\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `D1ED3C857814FB07B4B467E6A46129919D65E84E4787C97487B5FD148F29311F`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v21\BUILD_MANIFEST.json`  
**Kit de compilación macOS (MacBook M1-M4 / Intel):** `release-v20-mac-source\JA-Proyecciones-Lab-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **8 suites, 41/41 pruebas aprobadas** (incluyendo `T28` conversión real `.avi` con FFmpeg integrado y `T29` continuidad al ocultar salida + fondo de reposo).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v21`: **OK** (`resources\ffmpeg\ffmpeg.exe` empaquetado sin duplicar).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
