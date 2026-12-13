# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.27.0` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v29`):** `release-v29\JA-Proyecciones-Lab-Portable-1.27.0-x64.exe` (`162,895,060` bytes · SHA-256: `AC95782B706121DD0AAEF247B7A4618E0025DD8C046D53B6F9C62840DF53BB03`)  
**Instalador Windows x64 (`release-v29`):** `release-v29\JA-Proyecciones-Lab-Setup-1.27.0-x64.exe` (`185,950,070` bytes · SHA-256: `FFDD60687862E5E6A31B60B6BF29A3224725A38A664B3B8BBCED2EA418B3A431`)  
**Ejecutable desempaquetado Portable (`release-v29`):** `release-v29\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `0DF09F99911976F2BFB18FA340B219C70AD0C4A36399781F18D2E6E269814AF0`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v29\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v29-mac-source\JA-Proyecciones-Lab-1.27.0-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **8 suites, 44/44 pruebas aprobadas** (incluyendo `T30` búsqueda bíblica con nombres completos/rangos, `T31` deduplicación exacta por contenido entre carpetas y `T32` Congelar profesional con reproducción y audio controlable detrás).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v29`: **OK** (`v1.27.0`, Freeze profesional con captura exacta `capturePage`, audio activo/muteable detrás, PiP `"Público ve"` y fundido al descongelar).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
