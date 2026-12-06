# Plan de Fases — JA Proyecciones Lab

| Fase | Objetivo | Criterio de cierre |
|---|---|---|
| **P0** | Repositorio aislado (`mx.japroyecciones.lab`), docs obligatorios (`ALCANCE`, `ARQUITECTURA`, `PLAN_FASES`, `MATRIZ_CONTROLES`, `REGISTRO_MAESTRO`, `CONTINUIDAD`) y dependencias fijadas | Docs escritos y estructura aislada verificada |
| **P1** | Núcleo: `PreviewDraft` independiente, `ProgramRouter`, `OutputStateController`, acciones globales (Proyectar, Cortar, Fundido, Negro, Logo, Limpiar texto, Limpiar Programa, Congelar), persistencia SQLite atómica | T01–T03, T22, T28 en verde |
| **P2** | Multipantalla real 1:1 (Principal + Auxiliares + Modo ensayo sin monitor externo), reloj compartido `PlaybackSession`, protección laptop operador, audio principal único y Solo audio global | T04–T07, T16 en verde |
| **P3** | Biblia offline con navegación AT/NT → Libro → Cap → Verso, búsqueda por cita/texto, editor visual completo con plantillas y modos Preparación vs Seguimiento en vivo | T08–T10 en verde |
| **P4** | Himnario Adventista y Cantos Juveniles (2 colecciones independientes, múltiples carpetas/selección directa, diagnóstico 0-archivos, 613+ paginado sin límite oculto) + Multimedia con exclusión de raíces solapadas | T11–T15 en verde |
| **P5** | Listas de reproducción mixtas (4 modos exclusivos, `autoNext` vs `autoPublish` opt-in), YouTube visible en línea, Presentaciones PDF/diapositivas y biblioteca de Fondos/Logos | T17–T21 en verde |
| **P6–P7** | Emblemas e ideales (22 medios + pendientes), Honores UMSE pp. 31–37, 5 Ceremonias `UMSE-2026`, Aspirantes con tarjetas 16:9, Organizador de Programas mixtos y Manual PDF integrado | T23–T27 en verde |
| **P8** | Identidad visual limpia azul marino/dorado (`#071B35`, `#102943`, `#FFC400`, `#40C98A`), auditoría 100% de controles, pruebas T01–T29 automatizadas e instalador Windows x64 NSIS | Build + Tests PASS + EXE verificado (T30 validación física documentada como pendiente de hardware) |
