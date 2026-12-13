# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-13  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Versión SemVer actual (`package.json`):** `1.28.0` (incrementar `PATCH` en correcciones y `MINOR` en nuevas funciones en cada release)  
**Ejecutable Portable Windows x64 (`release-v30`):** `release-v30\JA-Proyecciones-Lab-Portable-1.28.0-x64.exe` (`163,212,721` bytes · SHA-256: `BE19C72A0E44DC9FE78453C850FBDA27E4F694276CEFB2393894227735F8EAA6`)  
**Instalador Windows x64 (`release-v30`):** `release-v30\JA-Proyecciones-Lab-Setup-1.28.0-x64.exe` (`186,342,117` bytes · SHA-256: `DC3C40E8E7BE34C8C8876A9F2E6F3A93D7F459D628527E03E7BC24132FA24773`)  
**Ejecutable desempaquetado Portable (`release-v30`):** `release-v30\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `6A98E0B2845B1BA37E230674B588022EB51E46061C9B58039CA6CBA3701D5466`, con `portable.flag` y `resources\ffmpeg\ffmpeg.exe`)  
**Manifiesto de build:** `release-v30\BUILD_MANIFEST.json`  
**Kit de compilación macOS Universal (Apple Silicon M1-M4+ & Intel):** `release-v30-mac-source\JA-Proyecciones-Lab-1.28.0-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **9 suites, 45/45 pruebas aprobadas** (incluyendo `T32` Congelar profesional con audio controlable detrás y `T33` servidor HTTP/SSE de Control Remoto Wi-Fi con QR offline, PIN y modos Operador + Predicador).
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v30`: **OK** (`v1.28.0`, Control Remoto Web Wi-Fi local para iPad/tablet/celular).
- **Pendiente de validación física:** prueba real con videos `.avi`, cierre/reapertura de ventana de proyección sin cortar audio ni reiniciar video, transición al fondo de reposo al finalizar video, limpieza de búsqueda en Biblia y proyección HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
