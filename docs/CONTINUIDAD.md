# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Ejecutable Portable Windows x64 (`release-v22`):** `release-v22\JA-Proyecciones-Lab-Portable-1.0.0-lab.1-x64.exe` (`162,900,751` bytes · SHA-256: `AE81576270112DE226D9E66309BEFFC64A722A5FBDBE316112DDB374D4A2FF0F`)  
**Instalador Windows x64 (`release-v22`):** `release-v22\JA-Proyecciones-Lab-Setup-1.0.0-lab.1-x64.exe` (`185,858,760` bytes · SHA-256: `7F26B0BA0F3CC498F750C4C0D6438A2020EEB16673BCAA3E2D3134F61A157E45`)  
**Ejecutable desempaquetado Portable (`release-v22`):** `release-v22\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `1BADF747041609A625B72C951EFA20BDC8785870C980396A504E9404F557ED1A`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v22\BUILD_MANIFEST.json`  
**Kit de compilación macOS (MacBook M1-M4 / Intel):** `release-v20-mac-source\JA-Proyecciones-Lab-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **8 suites, 43/43 pruebas aprobadas** (incluyendo `T30` búsqueda bíblica con nombres completos/San Juan/rangos `Juan 3:15-18` y `T31` deduplicación exacta por contenido entre carpetas manteniendo `Luz canto` y `Luz canto 1` separados).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v22`: **OK**.
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
