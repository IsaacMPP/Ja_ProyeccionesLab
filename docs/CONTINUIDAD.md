# Continuidad — JA Proyecciones Lab

**Última actualización:** 2026-12-06  
**Directorio de trabajo:** `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`  
**AppId / Datos aislados:** `mx.japroyecciones.lab` (`JA-Proyecciones-Datos\` en modo portable o `%APPDATA%\JA Proyecciones Lab\` en modo instalado)  
**Ejecutable Portable Windows x64 (`release-v20`):** `release-v20\JA-Proyecciones-Lab-Portable-1.0.0-lab.1-x64.exe` (`141,368,729` bytes · SHA-256: `1AC560D50B5552505C6D5CB2809D99F8CC886A795C877C2CC7133AD09D5C5A31`)  
**Instalador Windows x64 (`release-v20`):** `release-v20\JA-Proyecciones-Lab-Setup-1.0.0-lab.1-x64.exe` (`163,464,267` bytes · SHA-256: `B32CB60298B85747465D3D5E75E94947534725C67A9D630FD746EC8924386B2A`)  
**Ejecutable desempaquetado Portable (`release-v20`):** `release-v20\win-unpacked\JA Proyecciones Lab.exe` (`250,806,784` bytes · SHA-256: `8703AA016B55AD3D6A02123ADA02BA055A21BE1252E1C39AA6CA743334AAA2C7`, con `portable.flag`)  
**Manifiesto de build:** `release-v20\BUILD_MANIFEST.json`  
**Kit de compilación macOS (MacBook M1-M4 / Intel):** `release-v20-mac-source\JA-Proyecciones-Lab-Para-MacBook.zip` + `.github\workflows\build-mac.yml` + `scripts\compilar-mac.command` + `docs\COMPILAR_MACOS.md`

## Documentos maestros archivados en `docs/`
- `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (Maestro 01)
- `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md` (Maestro 02)
- `docs/MATRIZ_CONTROLES.md` (trazabilidad por control visible y atajo)

## Estado comprobado
- `npm run typecheck`: **0 errores**.
- `npm test`: **7 suites, 39/39 pruebas aprobadas**.
- `npm run build` + `electron-builder --win portable nsis --x64 --config.directories.output=release-v20`: **OK**.
- **Pendiente de validación física:** prueba visual del fundido crossfade A/B entre escenas y Logo JA (500 ms vs Cortar 0 ms), ventana flotante independiente de Configuración, cuadrícula de Presentaciones, miniaturas individuales del Himnario, clicker/flechas, YouTube y proyección real HDMI/Spacedesk.

## Prompt autocontenido para continuar
> Lee completos `docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, `docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md`, `docs/REGISTRO_MAESTRO.md` y `docs/MATRIZ_CONTROLES.md` en `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`. Conserva el aislamiento (`mx.japroyecciones.lab`) sin tocar repositorios históricos. Ejecuta `npm run typecheck && npm test && npm run build` y atiende cualquier incidencia encontrada durante la validación física en cabina.
