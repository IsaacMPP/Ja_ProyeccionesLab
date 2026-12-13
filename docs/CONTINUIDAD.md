# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.26.1` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v27`):** `release-v27\JA-Proyecciones-Lab-Portable-1.26.1-x64.exe` (`162,906,950` bytes · SHA-256: `C57F17185AF992482CC76EA379DF5D4949146C6FDAAFBA2D01EAD653CA3C240F`)  
**Instalador Windows x64 (`release-v27`):** `release-v27\JA-Proyecciones-Lab-Setup-1.26.1-x64.exe` (`185,944,177` bytes · SHA-256: `24ADBAFA3A633AFCAD464A26562397E025E67E68D6C4A16A14E494C309B5E8CF`)  
**Ejecutable desempaquetado Portable (`release-v27`):** `release-v27\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `C7595A3AE224AF323802F72209908D66C87CEC0C99C3990164DCF2F4E864912E`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v27\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v27-mac-source\JA-Proyecciones-Lab-1.26.1-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **8 suites, 43/43 pruebas aprobadas** (incluyendo `T30` búsqueda bíblica con nombres completos/San Juan/rangos `Juan 3:15-18` y `T31` deduplicación exacta por contenido entre carpetas manteniendo `Luz canto` y `Luz canto 1` separados).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v27`: **OK** (`v1.26.1`, cabecera limpia en Configuración sin botón redundante `Cerrar` + instalador NSIS personalizado).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
