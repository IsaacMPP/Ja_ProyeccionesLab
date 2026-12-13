# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.29.1` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v34`):** `release-v34\JA-Proyecciones-Lab-Portable-1.29.1-x64.exe` (`163,216,351` bytes · SHA-256: `9BF4E0C154195F8830D9B6EB1E1948E819B184384556FABA594F44C83AF3868C`)  
**Instalador Windows x64 (`release-v34`):** `release-v34\JA-Proyecciones-Lab-Setup-1.29.1-x64.exe` (`186,351,975` bytes · SHA-256: `BFEA48F5335C145BE9A1B34BF210E2B76AEA4728EFD302EE7F16C3704D67759D`)  
**Ejecutable desempaquetado Portable (`release-v34`):** `release-v34\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `0D1D0858763B692BD7B2F424CDA60F42B65638FB8D075C72E4B6E2A9A062F3E2`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v34\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v34-mac-source\JA-Proyecciones-Lab-1.29.1-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **10 suites, 47/47 pruebas aprobadas** (incluyendo `T33` Control Remoto Wi-Fi, `T34` regresión anti-bloqueo de fundido y `T35` persistencia de tema/BG de Biblia y Plantillas tras reinicio + proyección desde móvil).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v34`: **OK** (`v1.29.1`, persistencia completa de temas/BG de Biblia y Plantillas en escritorio y móvil).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
