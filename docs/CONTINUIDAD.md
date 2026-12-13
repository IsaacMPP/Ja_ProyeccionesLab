# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.29.0` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v33`):** `release-v33\JA-Proyecciones-Lab-Portable-1.29.0-x64.exe` (`163,212,138` bytes · SHA-256: `6B4F8B40AB338B3BE8CC9BE2AAF74D786D8822F9DED5830DD58160133B2751BE`)  
**Instalador Windows x64 (`release-v33`):** `release-v33\JA-Proyecciones-Lab-Setup-1.29.0-x64.exe` (`186,351,504` bytes · SHA-256: `07EC03FDBA18214D869B9AB0B288015391831F6F0E434F14E88A6A06AA66D63A`)  
**Ejecutable desempaquetado Portable (`release-v33`):** `release-v33\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `C0172F4B4F2D6F05A605E302A1221529147A8B497A60A2ADC8008E2F39E19FC5`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v33\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v33-mac-source\JA-Proyecciones-Lab-1.29.0-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **10 suites, 46/46 pruebas aprobadas** (incluyendo `T32` Congelar profesional, `T33` Control Remoto Wi-Fi y `T34` regresión anti-bloqueo de fundido con video de fondo).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v33`: **OK** (`v1.29.0`, interfaz web móvil/tablet rediseñada vertical+horizontal, Medios y Honores separados, Cuadrícula/Lista y Biblia mejorada).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
