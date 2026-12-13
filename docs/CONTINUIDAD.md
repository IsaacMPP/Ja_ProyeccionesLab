# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.28.1` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v31`):** `release-v31\JA-Proyecciones-Lab-Portable-1.28.1-x64.exe` (`163,210,695` bytes · SHA-256: `4CDA555F63D1C1B7B5BA8C01954A77B4B144C8382AB9C272852487BF8907DBE9`)  
**Instalador Windows x64 (`release-v31`):** `release-v31\JA-Proyecciones-Lab-Setup-1.28.1-x64.exe` (`186,342,244` bytes · SHA-256: `EB2B96E2E5A28AF0927B5D46FBE39680B644779E48BCCEC8A57CDD67CA3BAF4C`)  
**Ejecutable desempaquetado Portable (`release-v31`):** `release-v31\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `D239675B796FECCDC67306B7F35D7E94061DF8E987511C1BD96FDC5CEDBD3D0C`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v31\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v31-mac-source\JA-Proyecciones-Lab-1.28.1-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **10 suites, 46/46 pruebas aprobadas** (incluyendo `T32` Congelar profesional, `T33` Control Remoto Wi-Fi y `T34` regresión anti-bloqueo de fundido con video de fondo).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v31`: **OK** (`v1.28.1`, corrección raíz de crossfade y arranque de video sobre fondo de reposo).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
