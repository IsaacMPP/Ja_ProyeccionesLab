# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.26.2` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v28`):** `release-v28\JA-Proyecciones-Lab-Portable-1.26.2-x64.exe` (`162,907,352` bytes · SHA-256: `B5A4BD4167ECDC6C9F10BEF9896A7938826EB3B26A67E9DE98E4FC63468B95A3`)  
**Instalador Windows x64 (`release-v28`):** `release-v28\JA-Proyecciones-Lab-Setup-1.26.2-x64.exe` (`185,948,809` bytes · SHA-256: `41AFB79202561A3519BA89AD015BC122826FF042CB5A999E435F2F4E63F0958E`)  
**Ejecutable desempaquetado Portable (`release-v28`):** `release-v28\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `C3D27226E60A74F2144636BCCA24771F31C5E4AEE21B531C418F28F92C5196AB`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v28\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v28-mac-source\JA-Proyecciones-Lab-1.26.2-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **8 suites, 43/43 pruebas aprobadas** (incluyendo `T30` búsqueda bíblica con nombres completos/San Juan/rangos `Juan 3:15-18` y `T31` deduplicación exacta por contenido entre carpetas manteniendo `Luz canto` y `Luz canto 1` separados).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v28`: **OK** (`v1.26.2`, corrección UAC en instalador NSIS para no repetir Bienvenida ni Términos).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
