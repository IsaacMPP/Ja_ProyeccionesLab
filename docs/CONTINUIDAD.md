# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.26.0` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v26`):** `release-v26\JA-Proyecciones-Lab-Portable-1.26.0-x64.exe` (`162,893,674` bytes · SHA-256: `5361034687F4A2D0BF0AE211EB4A21E1AA5A847A94B296C5468E2586A3BBC316`)  
**Instalador Windows x64 (`release-v26`):** `release-v26\JA-Proyecciones-Lab-Setup-1.26.0-x64.exe` (`185,944,044` bytes · SHA-256: `BF326EFB2BE267E21913031A975CDE7DFBB47EA33793DA2EE1B3501C477FF3B7`)  
**Ejecutable desempaquetado Portable (`release-v26`):** `release-v26\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `A62EF89589B91E132C7EA98C5D998213D3266442A95E6A22FB7D140DCDD3905E`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v26\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v26-mac-source\JA-Proyecciones-Lab-1.26.0-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **8 suites, 43/43 pruebas aprobadas** (incluyendo `T30` búsqueda bíblica con nombres completos/San Juan/rangos `Juan 3:15-18` y `T31` deduplicación exacta por contenido entre carpetas manteniendo `Luz canto` y `Luz canto 1` separados).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v26`: **OK** (`v1.26.0`, instalador NSIS personalizado con Bienvenida + Términos y Condiciones + banners JA).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
