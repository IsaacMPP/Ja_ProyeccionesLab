# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.25.0` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v25`):** `release-v25\JA-Proyecciones-Lab-Portable-1.25.0-x64.exe` (`162,909,487` bytes · SHA-256: `9BF1EBDD1DD8418C926395EBED4B6D6BA1920C0F4A57965F87935DB0A15FCFBC`)  
**Instalador Windows x64 (`release-v25`):** `release-v25\JA-Proyecciones-Lab-Setup-1.25.0-x64.exe` (`185,863,527` bytes · SHA-256: `479CB9DB0FAEF92D29CFE43DF92321469028DD0C362473B93F1E43477192A68E`)  
**Ejecutable desempaquetado Portable (`release-v25`):** `release-v25\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `2D1CA7DF1B8713459331C52F3CFFCEC015775879EA0668B7B1F48A0ED5DF85C2`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v25\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v25-mac-source\JA-Proyecciones-Lab-1.25.0-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **8 suites, 43/43 pruebas aprobadas** (incluyendo `T30` búsqueda bíblica con nombres completos/San Juan/rangos `Juan 3:15-18` y `T31` deduplicación exacta por contenido entre carpetas manteniendo `Luz canto` y `Luz canto 1` separados).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v25`: **OK** (`v1.25.0`).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
