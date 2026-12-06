# JA Proyecciones Lab — Alcance Integral (P0)

**Build experimental independiente:** `mx.japroyecciones.lab` (`JA Proyecciones Lab`)  
**Fuente de alcance:** `JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (rev. 1.0, 4 dic 2026)  
**Fuente ceremonial:** *Manual de Ceremonias de Clubes JA — UMSE edición 2026* (38 páginas)

## Aislamiento garantizado
- Carpeta propia: `C:\Users\poder\.gemini\antigravity\scratch\ja-proyecciones-lab`
- Identificador propio: `mx.japroyecciones.lab`, datos locales en `%APPDATA%\ja-proyecciones-lab\`
- No toca ni modifica `IsaacMPP/Nuevo_prototipo`, `JA-STUDIO` ni `JA_Proyecciones2`.

## Los 17 módulos obligatorios

| ID | Módulo | Motor / Capacidad | Estado |
|---|---|---|---|
| CORE | Consola y proyección | `PreviewDraft` independiente + `ProgramRouter` + `OutputStateController` | En construcción (P1) |
| BIB | Biblia | Offline SQLite + navegación Testamento/Libro/Cap/Verso + editor visual + Preparar/En vivo | En construcción (P3) |
| HIM | Himnario y Cantos Juveniles | 2 colecciones independientes, múltiples carpetas/archivos, diagnóstico 0-archivos, 613+ paginado | En construcción (P4) |
| MED | Multimedia | Biblioteca común con exclusión por ruta normalizada de Himnario/Cantos/Fondos | En construcción (P4) |
| OUT | Multipantalla | Ventana fullscreen independiente por monitor real (HDMI/TV/Spacedesk), 1:1, rol Principal/Auxiliar | En construcción (P2) |
| AUD | Audio y Solo audio | Audio público único en Principal JA, auxiliares silenciosas, Solo audio global (MP3/WAV/MP4 local) | En construcción (P2/P5) |
| LST | Listas | Colas mixtas separadas de Programa, 4 modos exclusivos, `autoNext` vs `autoPublish` opt-in | En construcción (P5) |
| YT | YouTube | Video visible oficial (`youtube-nocookie.com`) en línea, hosts validados, sin extracción oculta | En construcción (P5) |
| PRE | Presentaciones y temas | PDF página por página con miniaturas reales, imágenes y editor de diapositivas 16:9 | En construcción (P5) |
| FON | Fondos y diseños | Biblioteca independiente de fondos, logos con transparencia y plantillas reutilizables | En construcción (P5) |
| IDE | Emblemas e ideales JA | Catálogo 22 rutas reales + 12 pendientes (`missing`), sin redibujar logos | En construcción (P6) |
| HON | Honores a banderas | Secuencia UMSE pp. 31–37 (México→Biblia→JA→GM→CO→AV→Oración), reglas LJ/GM y discrepancias | En construcción (P6) |
| CER | Ceremonias | 5 plantillas oficiales versionadas `UMSE-2026` inmutables + copias editables | En construcción (P7) |
| ASP | Aspirantes e investiduras | Registro local de menores sin datos sensibles, CSV, tarjetas 16:9, música continua | En construcción (P7) |
| PRG | Organizador de programas | `ProgramPlan` mixto (Biblia, himno, medio, aspirante, honores, nota), avance manual | En construcción (P7) |
| MAN | Manual | Visor local offline del PDF UMSE 2026 (38 pp.) con salto directo por página | En construcción (P6) |
| CFG | Configuración y diagnóstico | Monitores, audio, carpetas, diagnóstico de escaneo, atajos, respaldo atómico y logs | En construcción (P8) |

## Límites explícitos (Backlog futuro no simulado)
- NDI, streaming en vivo, teleprompter/prónter, PPTX nativo con animaciones y compilación macOS se documentan como backlog futuro; ningún control falso o simulado se habilita en la UI.
