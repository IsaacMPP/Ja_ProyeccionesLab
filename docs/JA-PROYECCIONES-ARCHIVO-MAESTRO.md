# JA PROYECCIONES — ARCHIVO MAESTRO INTEGRAL

**Especificación vinculante para Google Antigravity · 4 de diciembre de 2026 · revisión 1.0**  
**Producto:** consola audiovisual de escritorio para la Iglesia Adventista del Séptimo Día y sus ministerios juveniles.  
**Plataforma prioritaria:** Windows 11 x64, interfaz en español de México, operación local y sin conexión (excepto servicios en línea expresamente elegidos).  
**Modalidad:** nueva implementación experimental independiente para comparar con el proyecto existente. No reemplaza la versión que está desarrollándose en GitHub.

## 0. Instrucción principal para el agente de desarrollo

Eres responsable de diseñar, programar, probar y empaquetar JA Proyecciones. Lee este documento completo antes de escribir código. Este archivo es la fuente de alcance del producto; el Manual de Ceremonias UMSE 2026 es la fuente del protocolo ceremonial. No improvises otro producto. No construyas una web institucional, un sistema de administración de miembros, un reproductor genérico, una app móvil, un editor de video ni un PowerPoint disfrazado. La aplicación es una consola de producción audiovisual EN VIVO, con operador y salida pública independientes, especializada en el culto adventista, que además permite preparar y operar ceremonias juveniles.

Crea una carpeta y repositorio experimental propios; NO modifiques `IsaacMPP/Nuevo_prototipo`, `JA-STUDIO`, `JA_Proyecciones2`, sus ramas, PR o configuraciones. No sobrescribas instalaciones ni datos de esas aplicaciones. Usa un appId, nombre de datos locales y directorio de instalación distintos (por ejemplo, `mx.japroyecciones.lab` y `JA Proyecciones Lab`). El nombre comercial visible será JA Proyecciones; identifica claramente el build como experimental. Si estudias el sistema anterior, hazlo en modo de lectura o copia separada. No fusionar ni publicar a repositorios ajenos sin permiso.

Antes de implementar, entrega en el proyecto `docs/ALCANCE.md`, `docs/ARQUITECTURA.md`, `docs/PLAN_FASES.md`, `docs/MATRIZ_CONTROLES.md` y `docs/REGISTRO_MAESTRO.md`: explica qué hará cada módulo, qué motor usará, qué funciones son nuevas, sus dependencias y pruebas. Después implementa por fases, no te quedes solo en documentos. Si una decisión no está definida, documenta una propuesta reversible; si cambia el alcance, la operación en vivo, el diseño aprobado o un protocolo, pide autorización antes de cambiarlo. No convertir una duda en una función inventada. No introducir servicios de IA, cuentas, autenticación, pagos, servidores remotos o paneles administrativos que no se han solicitado.

### 0.1 Reglas de trabajo no negociables

1. Una sola fase activa. Primero cerrar bloqueos, luego agregar capacidades. No reescribir componentes aprobados por conveniencia del agente.
2. No presentar maquetas, datos ficticios ni botones decorativos como producto funcional. Todo control habilitado tiene acción real, propietario de estado, validación, respuesta y prueba. Control aún no implementado: deshabilitar y explicar; si es esencial, bloquea la entrega final.
3. Seleccionar, buscar, editar, cambiar módulo y preparar NO publican a la congregación. Solo una orden explícita o un automatismo previamente autorizado y acotado puede alterar Programa.
4. La pantalla principal de Windows, la consola del operador y el proyector principal JA son conceptos diferentes. Proteger la pantalla del operador; ninguna asignación silenciosa a ella.
5. Las salidas son independientes. Audio público único por defecto desde la principal JA; auxiliares silenciosas. Un error de otra pantalla no debe interrumpir la principal.
6. Vincular medios y biblias locales sin mover, duplicar o borrar originales. No asumir rutas `C:\Users\...`, OneDrive o número fijo de archivos. No descargar contenido protegido ni inventar versículos, letras, emblemas o ideales.
7. Mantener proporciones del contenido, miniaturas reales, scroll independiente y una única consola del operador. Evitar interfaz clásica alternativa, ventanas emergentes innecesarias y duplicaciones de controles.
8. Pruebas unitarias + integración + UI/E2E + compilación Windows + aceptación física. CI verde no prueba sonido audible, HDMI ni estabilidad real.
9. Documentar cada incremento: objetivo, archivos cambiados, commit, comandos, resultados, limitaciones, artefacto, riesgos, próximo paso y prompt de continuidad autocontenido. No afirmar éxito que no se haya observado.
10. S0 (crítico: cierre, pérdida de emisión, destino erróneo, audio cortado/duplicado) y S1 (alto: flujo esencial inaccesible, archivos no detectados, texto residual, falsos éxitos) bloquean aceptación. S2 (estética y mejoras no bloqueantes) no debe poner en riesgo los anteriores.

## 1. Qué es el sistema y qué problema resuelve

Una sola aplicación permite operar Escuela Sabática, Culto Divino, Sociedad de Jóvenes, semanas de oración, campañas, sermones, cantos, reuniones de clubes, honores a banderas, imposición de pañoletas, apertura e investiduras. Sustituye la búsqueda de archivos a última hora y el uso de varios reproductores sin control coordinado. Debe poder usarse con una laptop, un proyector HDMI y pantallas adicionales como televisores o un iPad mediante Spacedesk, sin exigir hardware especial.

Tres flujos diferentes, integrados en el mismo motor:

- **Proyección libre:** seleccionar un versículo, himno, imagen, video, ideal o presentación; preparar; elegir destinos; emitir.
- **Programa de culto / ceremonia:** preparar un orden de servicio con bloques editables, notas, recursos, responsables, aspirantes y tiempos orientativos. Avance manual por defecto; no es una playlist musical.
- **Listas de reproducción:** cola de recursos audiovisuales con transporte, modos de repetición y Solo audio; opción expresa de publicación automática a destinos aprobados. No modifica el programa ceremonial ni activa un cambio de escena al terminar un himno por defecto.

### 1.1 Módulos obligatorios

| ID | Módulo | Resultado de usuario |
|---|---|---|
| CORE | Consola y proyección | Preparar y emitir con confianza, controlar salidas reales |
| BIB | Biblia | Navegar, buscar, diseñar y proyectar textos autorizados |
| HIM | Himnario y cantos juveniles | Encontrar y proyectar videohimnos locales por número/título |
| MED | Multimedia | Vincular, clasificar y proyectar imágenes, videos y audios |
| OUT | Multipantalla | Administrar monitores, emisión individual/grupal, supervisión |
| AUD | Audio y Solo audio | Escuchar pistas y extraer audio reproducible de medios locales sin alterar imagen |
| LST | Listas | Preparar colas mixtas y manejar reproducción |
| YT | YouTube | Preparar y emitir video visible autorizado, solo con internet |
| PRE | Presentaciones y temas | Importar y navegar diapositivas y material de predicación |
| FON | Fondos y diseños | Componer escenas, texto, logos y plantillas |
| IDE | Emblemas e ideales JA | Acceso rápido a recursos oficiales por ministerio |
| HON | Honores a banderas | Ejecutar secuencias según UMSE y condiciones locales |
| CER | Ceremonias | Plantillas oficiales editables y programas personalizados |
| ASP | Aspirantes e investiduras | Nombres, fotos, clases, reconocimientos, proyección de tarjetas |
| PRG | Organizador de programas | Unificar referencias de todos los módulos en orden de servicio |
| MAN | Manual | Consultar PDF original y páginas de cada bloque |
| CFG | Configuración y diagnóstico | Pantallas, audio, carpetas, plantillas, atajos, respaldo |

No crear una aplicación diferente para cada módulo. Los módulos comparten catálogo, compositor, transporte, router, permisos y persistencia. Multipantalla y Audio son además paneles globales accesibles desde cualquier módulo.

## 2. Interfaz visual y experiencia operativa

La referencia histórica es la consola JA Gemini del proyecto anterior, con la estructura de FreeShow como sistema de emisión interno. Conservar su filosofía y distribución; para esta implementación experimental aplicar identidad JA azul marino/azul profundo, amarillo dorado y blanco, con acentos verde para estado de salida confirmado y ámbar para avisos. Paleta sugerida, NO manual de marca oficial: fondo #071B35, panel #102943, separación #274765, texto #F5F7FA, acción primaria #FFC400, éxito #40C98A. Los emblemas originales no se recolorean. Evitar ondas, brillos, fondos cargados y sombras gigantes que reduzcan legibilidad. El archivo de imagen de referencia es una propuesta de interfaz, no una captura funcional ni una fuente de datos reales.

### 2.1 Composición de la ventana principal

```text
┌────────────────────────────────────────────────────────────────────────────────────┐
│ JA PROYECCIONES  | Proyecto actual | Guardado real | Ajustes | Audio | Salidas       │
├─────────────────────┬───────────────────┬───────────────────────────────────────────┤
│ VISTA PREVIA        │ PUENTE DE CONTROL │ PROGRAMA (salida seleccionada) + PANTALLAS │
│ Composición 16:9    │ Preparar/Emitir   │ Imagen real/espejo verificado; tarjetas    │
│ Play, seek, mute    │ Cortar / Fundido  │ Principal, auxiliares; transporte local    │
├─────────────┬───────┴───────────────────┴─────────────────────┬─────────────────────┤
│ MÓDULOS     │ MÓDULO ACTIVO / BIBLIOTECA                      │ COLA LATERAL FIJA   │
│ Biblia      │ Buscar, filtros, cuadrícula/lista, herramientas │ Programa de culto   │
│ Himnario    │ Miniaturas / libros / versos / clases          │ o Lista musical     │
│ Multimedia  │ Scroll independiente                           │ Pasos + / arrastrar │
│ YouTube     │                                                 │ Anterior / Siguiente│
│ ...         │                                                 │ Notas privadas      │
├─────────────┴─────────────────────────────────────────────────┴─────────────────────┤
│ Solo audio: pista | Play/Pausa | Tiempo | Volumen | Bucle | Estado de recursos       │
└────────────────────────────────────────────────────────────────────────────────────┘
```

Menú en orden histórico: Biblia, Himnario, Multimedia, YouTube, Presentaciones, Fondos, Listas. Agregar Emblemas e ideales, Honores, Ceremonias, Aspirantes, Programas y Manual como módulos nuevos; permitir agrupación colapsable Ministerio Juvenil, sin reorganizar arbitrariamente el orden base. Inicio opcional como resumen, no pantalla obligatoria que bloquee acceso rápido. Configuración en cabecera o menú, visible siempre. Se permite mostrar Cantos Juveniles como pestaña del Himnario y Diseños como pestaña de Fondos para evitar duplicación.

- En 1920×1080 deben verse monitores de previa/programa, controles esenciales, búsqueda, recursos y cola sin hacer scroll global. Adaptar a 1366×768 y DPI de Windows 125/150%, con paneles redimensionables/colapsables y tamaños mínimos; no esconder acciones esenciales. La cola lateral inferior no debe ocupar altura completa y desplazar la zona multipantalla superior si se sigue el diseño Gemini original.
- Vista previa y Programa con marcos que respetan aspecto del contenido (16:9 habitual); si se inspecciona una salida 4:3, mostrar esa composición sin deformarla. Indicador de estado con texto y color. Las tarjetas de salida muestran nombre, resolución, rol, conexión, visible/oculta, contenido, mute, bucle y miniatura/estado fiel.
- Miniaturas de medios reales, carga perezosa, caché y filas virtualizadas/paginadas sin límite oculto de 600. Tarjetas de ~155 px como referencia adaptable. Vista de lista densa con número, título, duración conocida, formato y estado. No inventar duraciones ni contar 613 de manera fija.
- Acciones en tarjeta: seleccionar/preparar, añadir a cola (+), Solo audio (si corresponde), menú contextual; doble clic puede preparar o emitir solo si se configura explícitamente y es inequívoco. Por defecto no emitir por doble clic. Arrastrar a cola agrega referencia, no publica. No crear un segundo reproductor sonoro al pasar cursor.
- Mantener un único botón global Solo audio. No duplicarlo con cada refresco de monitores. Controles con iconos consistentes y texto/tooltips accesibles; navegación teclado y foco visible. Preferencias de tamaño, distribución y tema persistentes.

## 3. Contrato transversal de Vista previa, Programa y motor

**Vista previa** es un borrador privado: `PreviewDraft` con tipo, referencia a recurso, texto, capas, plantilla, fondo, transición, destino previsto y estado de reproducción. Seleccionar y editar debe actualizar la composición final, sin afectar Programa. Videos se preparan silenciados; permitir escucha local explícita cuando no mezcle audio público. Reproducir, pausar, buscar tiempo, reiniciar y silenciar la previa solo afectan previa. Al cambiar módulo no se pierde borrador sin aviso.

**Programa** es el contenido realmente enviado por el motor a una salida concreta: `ProgramState[outputId]`. Debe mostrar estado real y una representación fiel (captura del motor o espejo basado en el estado y reloj confirmados, claramente identificado si no es captura). No construir otro video independiente como si fuera la imagen en vivo sincronizada. Antes de emitir: validar existencia/decodificación inicial, estado de salida, composición y permisos; aplicar a destinos explícitos; confirmar respuesta del motor. Si no es viable, conservar emisión anterior y mostrar error. No anunciar «En vivo» solo porque se pulsó un botón.

### 3.1 Semántica obligatoria de acciones globales

| Acción | Comportamiento |
|---|---|
| Proyectar / Enviar | Copia el borrador preparado a destino(s) validados; respuesta real |
| Quick Play | Publica e inicia contenido preparado, con destino inequívoco |
| Cortar | Cambio inmediato a la siguiente composición |
| Fundido | Transición real con duración configurable, sin alterar salidas ajenas |
| Negro | Ocultamiento reversible del destino; por defecto mantiene estado y reloj; documentar política de audio |
| Logo | Superponer/quitar logotipo local autorizado en destino elegido, sin reemplazar composición |
| Limpiar texto | Quitar solo capa textual; no quitar fondo ni cortar otras pistas |
| Limpiar Programa | Vaciar destino elegido; confirmar ámbito, no todos por defecto |
| Restablecer | Restaurar borrador o configuración según ámbito explícito; confirmar si destructivo |
| Play/Pausa/Seek/Volumen/Mute/Bucle | Controlar la sesión correcta, no otra del mismo archivo |
| Enviar a varias | Selección explícita de destinos en Envío rápido; nunca por inspección |
| Guardar | Estado persistido y confirmado; informar error si no se guardó |
| Congelar (si se implementa) | Mantener fotograma real del destino; distinguir de pausa/negro, definir audio antes de habilitar |

Cualquier botón no disponible debe estar marcado; no simular un fundido o freeze. El operador puede revisar qué pantalla controla, cuál es principal y qué contenido está al aire. Proteger atajos mientras escribe, utiliza sliders, diálogos o selectores. Atajos configurables; sugeridos: F9 emitir, F10 negro reversible, flechas para navegar según modo activo, Esc cerrar diálogo/salida según foco. No interferir con atajos históricos aprobados sin revisar.

## 4. Multipantalla — componente esencial, no complemento

Detectar monitores físicos/virtuales que Windows realmente expone (HDMI, DisplayPort, televisores, Spacedesk). No fijar cantidad máxima estética ni mostrar 4/4 ficticio. Configurar escritorio en modo Extender. Distinguir monitor del operador, principal JA habitual, principal provisional y auxiliares. Una pantalla lógica por monitor físico (asignación 1:1), con ID persistente y reconciliación de cambios de ID/modelo/posición/resolución; si hay ambigüedad, solicitar confirmación. No considerar un timeout de detección como desconexión real. Mantener último estado válido y mostrar aviso.

- Una ventana de salida fullscreen por destino; no muestra controles. Identificar pantalla con número temporal; mostrar/ocultar por destino y controles globales explícitos. Ocultar ventana no significa detener/reiniciar sesión ni silenciar otras salidas; documentar opción de ocultar conservando reloj. Proteger la laptop del operador frente a autoasignaciones.
- Principal con audio; auxiliares con imagen sin audio por defecto. Enviar distintos videos o Biblia a cada una. Inspeccionar una tarjeta cambia supervisor y controles, no principal ni contenido. Enviar B→A requiere acción explícita con selección de destino y confirmación cuando reemplaza; no arrastrar accidentalmente.
- Mismo video a grupo: compartir reloj/sesión lógica; iniciar simultáneamente dentro de limitaciones de hardware. Agregar secundaria al video principal que ya va en 0:30 debe incorporarla a ese tiempo, sin reiniciar principal. Mantener pausa si la sesión está pausada. Para independizar destino o ajustar bucle, separar reloj en el tiempo actual; mantener audio único. No fingir sincronía de fotogramas perfecta en monitores de latencias distintas.
- Reconexión: preservar roles y contenido ajeno. Si principal se desconecta, comunicar opción provisional; al regresar, pedir confirmación para transferir contenido vigente y ruta acústica. No revivir escena antigua ni limpiar destinos no implicados. Ajustar bounds al rotar iPad/cambiar escala; conservar proporciones mediante `contain` por defecto, `cover` solo opt-in, nunca `fill` deformante. Spacedesk 2160×1620 (4:3) puede mostrar franjas legítimas.
- Sin monitor externo: modo de ensayo local con controles reales y aviso; no apoderarse del monitor del operador sin autorización. Si reproduce localmente, transferencia a monitor reconectado puede continuar desde el reloj actual si es explícita y compatible.
- Salida virtual NDI, streaming, teleprompter/prónter y otras salidas avanzadas: backlog posterior, con licencia/SDK y pruebas propias. No requisito para el primer instalador; no habilitarlas con controles falsos.

## 5. Biblia — módulo completo de preparación y proyección

No basta con un buscador de citas ni acceso a una web. Biblia offline con traducción instalada. RV1909 como base histórica, verificar procedencia, integridad, 66 libros y licencia antes de distribuir. RV1960 y RV1995 son versiones solicitadas; permitir importación de archivos autorizados por el usuario, no empaquetar traducciones modernas sin permisos. Otras versiones opcionales por importación. No fabricar texto de ninguna versión ni confundir etiquetas.

**Flujo:** elegir traducción → libro → capítulo → versículo(s) → composición privada → editar estilo → enviar a salida seleccionada → navegar. Selector de Antiguo/Nuevo Testamento; vista cuadrícula de libros/capítulos/versículos y alternativa lista. Búsqueda por cita (abreviaturas y acentos: `Gn 1:1`, `Génesis 1:1-3`, `Rut 2:1`) y por palabras dentro de traducción, mostrando resultados reales. Validar capítulo/verso y distinguir límites de libro. Navegación secuencial anterior/siguiente incluso al cambiar capítulo. Favoritos/recientes y añadir referencia a programa como mejoras de producto.

**Editor visual:** familia, tamaño, peso, color, interlineado, alineación horizontal/vertical, margen/área segura, posición y tamaño de placa, borde/sombra, opacidad independiente de placa y fondo, color sólido, gradiente o imagen/video local, referencia y versión visibles configurables, uno o varios versículos por diapositiva. Prevenir desbordamiento y cortes con división legible, sin truncar el texto bíblico. Guardar plantillas y aplicar por pantalla; al avanzar no perder formato. Editar próxima cita no altera el verso emitido.

**Modos:** Preparación por defecto: flechas afectan solo el borrador. Seguimiento en vivo: habilitar explícitamente y mostrar destino; flechas proyectan versículo siguiente/anterior en ese destino preservando estilo. Bloquear atajos con foco en búsqueda/inputs/modal. Cambiar de Biblia a video retira capa bíblica residual en ese destino; limpiar texto conserva fondo; por defecto una cita nueva usa fondo de plantilla, nunca hereda accidentalmente video anterior. Superposición sobre Programa es opción explícita.

**Importación:** JSON/FSB compatibles, verificar estructura, codificación, índices, duplicados, versión y licencia; XML/OSIS/Zefania solo con adaptador validado, no prometer soporte general. Mantener registro de biblias, importar/remover vínculo sin borrar originales, errores legibles y selección persistente. Pruebas reales con Rut 2:1, Génesis 1:1→1:2, cambio de capítulo, traducción, estilo, superposición, limpieza y dos salidas distintas.

## 6. Himnario Adventista y Cantos Juveniles

Son dos colecciones independientes dentro del mismo módulo. El usuario posee una carpeta de videohimnos; el Explorador mostró 613 elementos, por ejemplo `001 Cantad alegres al Señor`, `002 Da gloria al Señor`, `003 Unidos en espíritu`. Los números se leen de nombres/rutas reales; la extensión no era visible en la captura, no presumir que todos son MP4. Otros cantos pueden no tener numeración. No sustituir videohimnos por letras TXT creadas artificialmente. Los videos existentes contienen su propio diseño/letra; proyectarlos tal cual. Un editor de letras sincronizadas o pistas + letras puede añadirse posteriormente si se proporcionan textos autorizados y se define el alcance.

- Vincular una o varias carpetas por colección; permitir elegir archivos directamente (multiselección), actualizar, desvincular y reubicar sin duplicar medios. La app puede sugerir carpetas locales de Himnario Adventista y Cantos Juveniles si existen; el usuario decide. No crear archivos ficticios para llenar un catálogo vacío. Persistir raíces por colección.
- Escanear recursivamente, nombres Unicode/acentos, extensiones sin importar mayúsculas, rutas con espacios y Windows reparse points; no entrar en ciclos de enlaces. Buscar por número exacto (1, 001 encuentran mismo número), título y nombre de archivo; ordenar natural numéricamente, no 1,10,100,2. Detectar números repetidos, distinguir pistas por formato y ruta; no ocultarlos. Colecciones excluidas del catálogo Multimedia aunque su raíz sea ancestro o esté superpuesta, usando normalización de rutas por componentes.
- Miniaturas reales de primer fotograma útil, duración y metadatos cuando se puedan leer; caché por ruta/identidad+tamaño+mtime, cola limitada, cancelación si cambia módulo, carga visible, mostrar fallback neutro si no hay fotograma. No instanciar 613 reproductores simultáneos.
- Seleccionar = vista previa silenciada; enviar explícitamente; reproducción, pausa, seek, volumen, mute, bucle; agregar a playlist (+), Solo audio del himno local si decodificable; añadir a programa de culto. Comportamiento al finalizar configurable (mantener último fotograma / negro / preparar siguiente; publicación siguiente solo por opt-in de lista). Por defecto no cambiar proyección ni avanzar ceremonia.
- **Caso bloqueante histórico:** JA Studio mostró 0 archivos aunque Explorer mostraba 613; no atribuir automáticamente a OneDrive ni a códecs. Windows puede redirigir Documentos. Usar diálogo nativo, ruta real del sistema, resolver Known Folder/realpath cuando proceda; registrar ruta elegida, resuelta, cantidad de entradas, subcarpetas, extensiones, archivos compatibles, incompatibles, errores y muestras de nombres. Si carpeta enumera cero, permitir selección directa de archivos y comprobar rutas, persistencia, permisos y disponibilidad local. No obligar a mover a C:\, desactivar OneDrive o convertir todos los medios sin diagnóstico. La extensión detectada y la compatibilidad de reproducción son estados separados.
- Pruebas: carpeta temporal con 613 medios indexables, rutas largas, nombres con tildes, extensiones mixtas, archivos no compatibles, carpeta vacía/inaccesible, selección directa, duplicación por raíz superpuesta, actualización externa, búsqueda 001 y 613, persistencia offline. Prueba física con carpeta real del operador; cotejar número de medios compatibles, no igualar ciegamente elementos de Explorer.

## 7. Multimedia y biblioteca común

Colecciones de videos, imágenes y audio; agregar múltiples carpetas y archivos sin copiar; favoritos, búsqueda, orden por nombre/fecha/duración disponible, cuadrícula/lista, filtros mutuamente exclusivos (Todos/Videos/Imágenes/Audio). La selección de filtro debe coincidir con los resultados y el contador; no dejar dos filtros visualmente activos. Rescan manual, al abrir módulo/recuperar foco, watchers acotados opcionales. Evitar acceso masivo al disco o bloquear UI; conservar último catálogo válido si unidad desconectada.

Formatos base: MP4 H.264/AAC, WebM compatibles, JPG/JPEG, PNG, WebP, GIF según decodificador, MP3/WAV y otros audios probados. Catalogar MOV/MKV/AVI/WMV/MPEG/M4V/FLAC etc. si se pueden identificar, distinguiendo soporte real del códec. Mostrar causa/alternativa si un archivo requiere conversión; no asumir compatibilidad por extensión. Si se incorpora FFmpeg/ffprobe, verificar licencias, empaquetarlo localmente, usar argumentos seguros (sin shell), no sobrescribir originales y solicitar conversión explícita a copia. No obligar a transcodificar toda biblioteca. Compatibilidad HEVC y contenedores antiguos solo tras pruebas.

Vista previa y Programa usan controles reales; imagen respeta proporción, video usa sesión del destino, audio no es fondo visual. Para medios no disponibles conservar referencia y mostrar pendiente. Cuando se desvincula una carpeta, no borrar disco ni modificar programas sin aviso; ofrecer relocalizar recurso. Multimedia excluye Himnario, Cantos Juveniles, ideales oficiales y fondos dedicados cuando su raíz se solape, sin impedir uso de una referencia compartida cuando el operador la agregue expresamente.

## 8. Audio — sistema transversal

Tres modos: Video+Audio, Solo Video y Solo Audio. La principal JA emite sonido público una sola vez; las auxiliares se silencian por defecto. Solo audio puede tomar MP3/WAV y la pista sonora de un MP4/himno local con audio decodificable, sin sustituir texto, foto o video público. No habilitar Solo audio oculto de YouTube. No crear otra sesión para el mismo archivo audible por accidente.

Barra global persistente con título real, reproducir/pausar, anterior/siguiente según cola, seek, tiempo/duración real, volumen, mute, bucle y detener. Permitir selección de dispositivo de salida real cuando la API/motor lo soporte; no afirmar ruteo por hardware si no es verificable. Medidor de señal solo si proviene del motor/análisis real, no una animación simulada. Previa silenciada por defecto. La música de fondo durante Biblia, aspirantes o ideales no se detiene al cambiar imagen. Si iniciar Solo audio mezcla una pista previa audible, avisar y permitir sustitución/silencio explícito; política determinista, no tocar sesiones ajenas. Restituir mute/volumen temporal únicamente a la sesión que se cambió y si sigue siendo la misma.

Para investidura, música de fondo continua durante tarjetas de nombres/fotos. Al mostrar un video con sonido, elegir explícitamente pausar, bajar o mantener fondo según configuración. No aplicar ducking global desde una secundaria silenciada. Un `play()` resuelto no certifica salida audible; diagnosticar principal esperada/efectiva, dispositivo, sesión, mute, volumen y error. Probar audio real con HDMI, bocinas, cambios de pantalla, MP3, himno, video sin pista, archivo corrupto, clics rápidos y reconexión.

## 9. Listas de reproducción (no confundir con orden de culto)

Panel lateral fijo, compacto; Mis listas, biblioteca y cola integradas, sin abrir otra consola flotante. Crear, renombrar, duplicar, guardar, borrar lista con confirmación; añadir desde tarjeta + o drag/drop y selección múltiple; reordenar, remover entradas sin borrar archivos, iniciar desde canción elegida. Entrada tipada: audio, video, himno, canto, enlace YouTube visible; título desde fuente real; `audioOnly` y `loopVideo` por entrada cuando compatibles. Persistir lista y preferencias, recuperar rutas pendientes, no reanudar reproducción al arrancar sin autorización.

Modos exclusivos Normal (una pasada), Aleatorio (sin repetición dentro de ronda), Repetir lista y Repetir canción. Cambio en caliente no detiene ni reinicia pista actual. Siguiente/Anterior manual funciona incluso con repetición; bucle de video no dispara salto automático. Controles play, pausa, stop, anterior, siguiente, volumen, tiempo; estado de espera/error persistente. Stop no borra Programa. Cierre del módulo no detiene música salvo orden.

Separar `autoNext` (avanzar cola según EOF real) y `autoPublish` (emitir automáticamente a destinos aprobados, apagado por defecto para cada lista nueva). En modo manual, siguiente video queda preparado y detenido/silenciado, operador envía. En modo automático, capturar destinos explícitos de la lista y principal, verificar que no cambiaron durante carga, que sigue misma entrada, lista y token, conexión y bloqueo; cancelar si cambió algo. EOF observado desde sesión real, no desde preview. Evitar carreras con clicks rápidos, seek, stop, fallos, modo cambiado al final y reconexión. YouTube espera si embed no confirma reproducción; no simular éxito. Probar MP4→MP4→MP3→himno→YouTube, modos, audio independiente y destinos aislados.

## 10. YouTube, Presentaciones y Fondos

### 10.1 YouTube

Módulo en línea opcional dentro de la misma consola. Pegar URL válida de video (hosts oficiales y ID validado, no navegar a sitios arbitrarios), recuperar título si está disponible y mostrar video visible mediante reproductor oficial/permitido. Preparar en previa, publicar a destino explícito, controles solo si API los admite y estado confirmado. Gestionar sin conexión, embed restringido, autoplay bloqueado, retiro del video y errores. No extraer audio oculto, descargar videos, eliminar anuncios o evadir restricciones. No usar YouTube como dependencia de Himnario/Biblia offline.

### 10.2 Presentaciones, temas y diapositivas

Importar PDF e imágenes de diapositivas como flujo inicial: miniaturas reales, página/diapositiva anterior/siguiente, ir a número, zoom privado, preparación y publicación de página. PPTX/PPT: elegir estrategia local verificable (conversión a PDF/imágenes usando componente legítimo instalado, o integración controlada), avisar qué se conserva y qué no; no afirmar compatibilidad con animaciones, fuentes o audio embebido sin pruebas. Mantener original. Exportación de copia y caché de render local. Editor de diapositivas simples con título/texto, imágenes, fondo, logo, composición 16:9 y safe area; plantillas para sermones, bienvenidas, avisos, temas, nombres y reconocimientos. Navegación en modo Preparar vs En vivo; notas del predicador privadas. No convertir la app en suite de oficina completa; editor avanzado posterior.

### 10.3 Fondos y diseños

Biblioteca independiente de fondos sólidos, imágenes y videos autorizados. Plantillas guardadas con fondo, capas, estilo, márgenes y aspecto. Aplicar a borrador, no a Programa sin emisión. Superponer logo/texto solo con control explícito por salida. Bucle de fondo por destino; mantener reloj si solo se edita texto. Gestión de logos de iglesia y clubes con transparencia, conservar aspecto y colores oficiales. Fondos pueden reutilizarse en Biblia, temas y aspirantes, sin duplicar archivos. No inventar emblemas ni atribuir propuestas visuales a la organización.

## 11. Ministerio Juvenil — ideales, honores, ceremonias e investiduras

Es la ampliación central respecto a JA Proyecciones anterior. Debe funcionar con el mismo motor, biblioteca y operador. La fuente es el PDF `MANUAL DE CEREMONIAS DE CLUBES JA - UMSE.pdf`, 38 páginas; los nombres/rutas de 22 recursos se verificaron en el inventario original (y catálogo anterior). **Lee íntegramente el PDF antes de implementar las plantillas**. El anexo A contiene la especificación ceremonial recuperada del archivo maestro anterior; no sustituye la lectura del manual. Si hay discrepancia entre anexo/código anterior y manual, registra la diferencia y permite decisión del responsable; no inventes protocolo ni alteres el orden oficial. El software no es producto oficial avalado por la UMSE.

### 11.1 Emblemas e ideales

Clasificar México, Biblia, JA/Líderes Juveniles, Guías Mayores, Conquistadores, Aventureros y recursos de ceremonia. Mostrar voto, ley, blanco, lema, misión, himno, bandera, emblema y clases solo donde existan y correspondan. No presuponer que todos los clubes poseen todos los ideales. Usar las imágenes exactas del usuario sin redibujar. Los 22 medios se vinculan desde una raíz elegida; resolver por ID y ruta relativa, permitir mapear archivos que falten, añadir nuevos recursos y relocalizar. Mantener pendientes visibles sin crear archivos falsos. Cualquier texto transcrito del manual debe cotejarse y tener página de origen. Recurso libre no equivale a acto obligatorio de honores.

### 11.2 Honores y ceremonias

Asistente elige dentro/fuera de iglesia, clubes presentes, tipo de acto, contexto de Legión de Honor y variante de marcha de México. Mostrar lista ordenada de pasos, referencia de página, archivo o nota, disponibilidad y posibles advertencias. Cargar honores como bloque anidado dentro de una ceremonia sin sumar sus 20 minutos dos veces. Permitir seleccionar subpaso, preparar siguiente, publicar, volver, repetir, omitir con registro y ajustar copia. Nunca avanzar automáticamente por duración estimada. Mostrar notas de saludo y movimientos físicos al operador, no proyectarlas por defecto. Se preserva orden México → Biblia → JA → GM → Conquistadores → Aventureros y las reglas contextuales del anexo. Distinguir Legión de Honor en actividades de LJ y solamente en investiduras para GM. Si falta marcha, permitir vincular; no sustituir por canto vocal sin autorización.

Incluir Apertura de Clubes, Imposición de Pañoletas, Día Mundial del Aventurero (Escuela Sabática y Culto Divino), Día Mundial del Conquistador (dos modelos) e Investidura. Son cinco ceremonias oficiales con variantes; Honores es un bloque reutilizable independiente (ocho plantillas iniciales si se cuenta Honores y las variantes). Plantillas originales versionadas e inmutables; una copia por evento editable. Cada bloque admite tipo de contenido: texto/diapositiva, imagen, video, audio, Biblia, himno, persona, nota sin proyección, subprograma. Validar todos los recursos antes de comenzar, con pendientes que no impiden la proyección libre. Resolver discrepancias de tiempo y ubicación de reconocimientos con responsable, no modificar el manual.

### 11.3 Aspirantes, reconocimientos y presentación automática

Registrar localmente nombre completo, foto, club/ministerio, clase, iglesia/distrito opcionales, tipo de acto (investidura, pañoleta o reconocimiento), insignia/barra de avanzado si corresponde y orden editable. Importación CSV/XLSX posterior con columnas mapeadas, validación y previsualización; evitar duplicados, asociar fotos por identificador/nombre con revisión humana. No pedir datos innecesarios de menores, expediente religioso, conducta, domicilio ni datos sensibles; almacenar fotos solo localmente con consentimiento y control de exportación. No subir a repositorio ni nube. Permitir respaldo opcional de fotos y restauración.

Generar diapositivas 16:9, plantilla editable por ministerio, nombre legible a distancia, logo oficial seleccionado, clase y fotografía con encuadre ajustable sin deformar ni alterar cara. Previsualizar cada persona, reordenar por clase, filtrar club, agregar en bloque al programa, avanzar uno a uno, marcar presentado sin inventar certificación. Soportar fotos verticales, nombres largos, ausencia de foto (marcar pendiente y permitir plantilla sin foto), varias personas por grupo solo si se elige. Guardar esquema, no crear cientos de videos innecesarios. Exportar imágenes opcional para contingencia. Durante presentación se mantiene música independiente; notas y estado de llamado nunca se proyectan al público.

Orden de investidura: Líderes Juveniles, Guías Mayores, Conquistadores (clase menor a mayor), Aventureros (menor a mayor), clases agrupadas en ubicación autorizada según discrepancia pp. 24/29. Reconocimientos posteriores diferenciados. No entregar pañoletas dentro de investidura; apertura es otro acto; barra de buena conducta solo Conquistadores. El software no certifica personas, solo presenta el contenido indicado por el responsable.

## 12. Organizador integral de programas de iglesia

Separado de listas musicales. Crear, editar, duplicar, guardar, abrir y archivar varios programas (culto normal, culto joven, ceremonia). Cada `ProgramPlan` contiene nombre, fecha opcional, tipo, plantilla origen/version, orden de bloques, notas privadas, duración estimada, responsable opcional, recursos referenciados, política de salida y opciones de audio. Un `Cue` puede ser bloque, Biblia con referencia/estilo guardados, himno, medio, aspirante, texto, fondo, acción audio, nota sin emisión o secuencia Honores. Las referencias deben sobrevivir cambios de ruta mediante relocalización. El orden se edita arrastrando o flechas; deshacer cambios destructivos o confirmar. No guardar copias de gigabytes por evento.

Antes del evento: seleccionar plantilla o vacío, añadir recursos desde cada módulo, validar pendientes, confirmar variantes ceremoniales, revisar duración impresa frente a calculada, elegir destinos y ensayo. Durante: bloque actual, siguiente preparado, anterior/siguiente (preparación), emitir explícito, repetir/saltar con intención, tiempo transcurrido y estimado, notas del operador, conservar música independiente. Al seleccionar un paso sin recurso, mantener Programa por defecto; no publicar una nota privada como diapositiva automáticamente. Marcar paso completado no implica que fue emitido si es acto físico. Guardar borrador/autoguardado y recuperación; al abrir tras fallo mostrar estado anterior sin enviar automáticamente.

## 13. Configuración, bibliotecas y datos locales

Centro único de Configuración: salidas, principal/auxiliares, dispositivos de sonido disponibles, volumen y política audio, resolución y aspecto, carpetas por módulo, diagnóstico, biblias, plantillas y logos, atajos, interfaz/tema, transiciones, preferencias de fin de himno, almacenamiento y respaldo, versión y registro de errores. Ninguna opción decorativa. Guardar cambios de forma atómica; mostrar error si falla. Desvincular nunca borra original. Restaurar por ámbito con confirmación. Exportar proyecto y preferencias a archivo local, con opción incluir fotos/recursos seleccionados y advertencia de tamaño/privacidad; importar con vista previa y conflictos, no reemplazar silenciosamente. Usar IDs estables y esquema versionado/migraciones con respaldo.

Propuesta de estructura de datos local (no ruta fija): configuración y base SQLite/JSON transaccional bajo `app.getPath('userData')` del build experimental; cache separado y eliminable; registros locales sin datos personales innecesarios; bibliotecas externas elegidas por usuario. Usar `app.getPath('documents')`/Known Folder solo para sugerir; no crear ni duplicar carpetas existentes automáticamente. Resolver rutas absolutas para reproducción y relativas a raíz para catálogo; nunca concatenar URL file:// manualmente. Manejar caracteres, tildes, permisos y rutas largas. En Electron, `pathToFileURL` o protocolo de medios autorizado y validado. No conceder acceso indiscriminado al renderer.

## 14. Arquitectura técnica recomendada para Antigravity

La base histórica usa Svelte/TypeScript, Electron y FreeShow 1.6.7 como motor interno, con UI Gemini/Tailwind. **Decisión para esta comparación:** preferir reutilizar ese motor si el objetivo es conservar sus capacidades y se cumple GPL-3.0 y avisos. Puede crearse un motor propio en el proyecto experimental si Antigravity justifica elección antes de programar y demuestra todos los contratos; no mezclar dos motores de emisión ni dos consolas, ni usar una web estática de demo. No cambiar de stack a mitad de fase. Recomendación: Electron + Svelte + TypeScript + Vite o configuración compatible con FreeShow; Tailwind/CSS local, SQLite o almacén versionado. Si se usa FreeShow, mantener su licencia, fuentes y avisos; no incorporar textos bíblicos/medios protegidos sin autorización. Mantener separada la app histórica.

Arquitectura conceptual (adaptar nombres al código real, no crear capas vacías):

```text
ConsoleShell (UI única) ── ModuleControllers
         │                    │
   PreviewDraftStore     Catalog / Bible / Hymns / Ceremonies / Candidates
         │                    │
   PreviewRenderer       ProgramPlanStore / PlaylistController
         └───── ProgramRouter (validación y emisión explícita)
                            │
            OutputStateController ── TransportController ── AudioRouter
                            │
            Motor audiovisual único / ventanas de salida
                            │
            DisplayService (monitores reales) / Settings / Diagnostics
```

Modelo mínimo: `AssetRef(id, collectionId, rootId, relativePath, kind, metadata, status)`; `BibleRef(translationId, bookId, chapter, startVerse, endVerse)`; `PreviewDraft` independiente; `OutputState(id, displayIdentity, role, visible, connection, scene, sessionId, audioPolicy)`; `PlaybackSession(id, assetId, clock, state, targets, muted, volume, loop)`; `Playlist(id, entries, mode, autoNext, autoPublish, targetIds)`; `ProgramPlan` y `Cue` anidados; `Candidate` con foto/ministerio/clase; `CeremonyTemplate(id, sourceEdition, pageRefs, cueTree, conditions)`; `Settings(schemaVersion, ...)`.

IPC tipado y limitado, `contextIsolation: true`, `nodeIntegration: false`, sandbox cuando sea viable, CSP, validar sender/argumentos, acceso a disco desde proceso principal, bloqueo de navegación externa no autorizada. Gestionar errores y cancelaciones; no meter secretos, rutas privadas, fotografías ni biblias protegidas a GitHub. Proteger múltiples instancias y cierre de ventanas/escuchas; evitar listeners duplicados. No desactivar seguridad por corregir un build. Dependencias fijadas con lockfile, build reproducible, versión visible y logs de diagnóstico. Sin fuentes CDN, APIs obligatorias o login para uso offline.

## 15. Plan de implementación y prioridades

| Fase | Entrega verificable | Condición para pasar |
|---|---|---|
| P0 | Arquitectura, diseño fiel, matriz de controles, repositorio aislado, build mínimo | No mezclar instalaciones; plan y controles clasificados |
| P1 | Núcleo: previa, Programa, ventanas reales, router, persistencia, controles esenciales | Imagen/video emitidos a destino explícito, previa no altera emisión |
| P2 | Multipantalla y audio | Principal audible, auxiliar silenciosa, independencia, hotplug, recuperación |
| P3 | Biblia offline y editor | Selección, búsqueda, estilos, navegación, capas y salida real |
| P4 | Biblioteca, Himnario, Cantos Juveniles y Multimedia | Importación real, 613+ entradas sin límite oculto, miniaturas, codecs, diagnóstico |
| P5 | Audio global, listas mixtas, YouTube, fondos y presentaciones | Modos, EOF, destinos, no interferencia; soporte documentado |
| P6 | Emblemas/ideales y Honores | Catálogo 22 medios, orden/contexto del manual, pendientes |
| P7 | Ceremonias, aspirantes y organizador de programas | Plantillas/copias, registro, tarjetas, notas, secuencias sin doble tiempo |
| P8 | Identidad visual, accesibilidad, rendimiento, regresión y entrega | Ensayo integral, cero S0/S1, instalador EXE verificado |

Diseñar todos los contratos desde P0, pero implementar una fase a la vez. Si P2 requiere trabajo técnico junto con P1, planificarlo como dependencia sin saltarse validación. No introducir extras de backlog hasta que las funciones esenciales tengan resultado verificable. Orden de fases de esta versión de comparación propuesto; la rama histórica sigue su propio plan de recuperación. Presentar cada incremento como candidato hasta aprobación física; si una fase queda bloqueada por hardware, documentarlo en lugar de fingir que se cerró.

## 16. Matriz de aceptación y pruebas obligatorias

Pruebas automatizadas con archivos temporales reales, lógica pura de enrutamiento, integración de stores/motor, E2E de UI. Auditar 100% de controles visibles del build final (ID, etiqueta, módulo, handler, condición, estado, prueba y resultado); los placeholders fallan el gate. Pruebas de strings no sustituyen comportamiento. Ensayo físico en Windows 11 por operador con pantalla externa, audio y Spacedesk cuando estén disponibles. Registrar commit, versión, hardware, pasos, esperado/observado, evidencia y severidad.

| ID | Prueba | Aceptación |
|---|---|---|
| T01 | Instalar/abrir/cerrar/reabrir offline | Sin ventanas residuales ni pérdida de configuración; instalación aislada |
| T02 | Preparar imagen B mientras A está al aire | A intacta hasta Proyectar |
| T03 | Controlar preview de video | No cambia tiempo/volumen de Programa |
| T04 | Dos salidas con medios distintos | Solo principal audible; cambiar/limpiar/pausar auxiliar no altera principal |
| T05 | Mismo video, agregar auxiliar a 0:30 | Comparte tiempo, no reinicia principal; audio único |
| T06 | HDMI/Spacedesk, desconectar y reconectar | Identidad 1:1, aviso, roles y contenido conservados, no laptop accidental |
| T07 | Rotación/2160×1620/escala | Aspecto sin deformación, ventana ajustada, controles accesibles |
| T08 | Biblia Rut 2:1, Gn 1:1→1:2 | Texto de versión real; render/estilo/fondo, modo preparación y vivo correctos |
| T09 | Biblia→video, limpiar solo texto | Sin residuos; fondo/audio ajenos intactos |
| T10 | Importación biblia inválida | Error claro, versión existente conservada |
| T11 | Himnario con 613+ medios, subcarpetas | Conteo real, numeración 001/613, miniaturas y filtros, sin límite oculto |
| T12 | Documentos redirigido, directorio vacío, permisos | Diagnóstico concreto, selección directa funcional, no mover archivos |
| T13 | Raíces superpuestas | Himnos/Cantos no se duplican en Multimedia |
| T14 | Desvincular, renombrar, archivo eliminado | Originales no se borran, referencias pendientes y relocalización |
| T15 | Codec incompatible | Aviso, no cuelgue, Programa previo conservado cuando falla preparación |
| T16 | Solo audio MP4/MP3 sobre Biblia | Visual permanece, audio no duplicado |
| T17 | Listas y cuatro modos en tiempo real | Sin reiniciar pista al cambiar modo; EOF de sesión correcta |
| T18 | autoNext vs autoPublish | Manual prepara; opt-in valida destinos/entrada/estado, cancela si cambian |
| T19 | Clics rápidos, stop, desconexión | No reanuda sesión obsoleta ni altera Programa ajeno |
| T20 | YouTube offline o bloqueado | Mensaje real, conserva emisión; sin audio oculto |
| T21 | PDF/presentación | Miniaturas reales, página correcta, navegación y alcance PPTX documentado |
| T22 | Negro/logo/fundido/limpieza | Semántica real y reversible donde corresponde; destino acotado |
| T23 | Catálogo ceremonial 22 referencias | Coinciden rutas exactas; pendientes visibles y mapeables |
| T24 | Honores dentro/fuera/LJ/GM | Orden y condiciones correctas, discrepancias avisadas |
| T25 | Ceremonias | 5 modelos con variantes, copias editables, tiempos sin doble conteo |
| T26 | Aspirantes | Foto/nombre/clase sin deformación, orden correcto, música continua |
| T27 | Programa de culto mixto | Biblia/himno/medio/nota/honores; avance manual; notas privadas |
| T28 | Guardar/recuperar/respaldo | Datos y referencias persistentes, no emisión automática tras reinicio |
| T29 | UI 1080p/DPI, búsqueda, scroll, atajos | Sin controles fuera de vista, atajos no interfieren con texto |
| T30 | Prueba de 45–60 minutos | Sin S0/S1, audio y emisión estables; plan de respaldo separado |

Criterio de cierre: todos los casos esenciales aplicables pasan, hardware validado por el operador y errores conocidos documentados. Si no hay hardware, no marcar validación física aprobada. No introducir regresiones en módulos anteriores. Proteger la entrega de evento: usar una versión conocida y probada si la candidata no supera el ensayo.

## 17. Entregables de cada incremento y compilación

- Código fuente real, lockfile, README y comandos reproducibles; scripts de instalación, arranque, test y build. Instalador `.exe` Windows x64 (NSIS o equivalente), sin Node necesario para el usuario final. No afirmar firma digital si no existe. Si no se puede compilar en el entorno, usar CI Windows con logs y verificar el artefacto antes de anunciar descarga; no prometer EXE inexistente.
- GitHub Actions aislado opcional en repositorio experimental propio; compilación de UI/main, tests, auditoría de controles, build, verificación del EXE y SHA-256. Conservar versión y commit en manifiesto. Artefacto candidato, no certificado físicamente. No subir archivos multimedia personales.
- `docs/REGISTRO_MAESTRO.md`: objetivo de fase, estado (propuesto/implementado/CI aprobado/validación física pendiente/aprobado), cambios exactos, pruebas y evidencia, bloqueos, próximo lote. `docs/CONTINUIDAD.md`: prompt autocontenido actualizado tras cada cambio. No pedir al usuario repetir contexto ya documentado. Si existe una incompatibilidad o duda, señalarla con evidencia y propuesta; no inventar el resultado.
- Guía de operación rápida con modo Extender, elegir monitor del operador/principal, vincular Himnario y recursos de ceremonias, importar Biblia autorizada, preparar, enviar, audio, listas, honores, ensayo y recuperación. Documentar formatos y dependencias reales. macOS, NDI y capacidades avanzadas como futuras, no declarar soporte sin pruebas.

## 18. Fuentes, contexto previo y límites de esta especificación

El proyecto histórico está en https://github.com/IsaacMPP/Nuevo_prototipo, rama `development/ja-post-stable-2026-11-09`, commit `d50db30c501d8440501b44bd4892ef9e3ef55895`, CI #42700123037 exitosa; no equivale a aprobación física. La reanudación independiente del código histórico está en `development/ja-integracion-ceremonias-2026-12-04`; NO trabajar ahí desde Antigravity. El prototipo de ceremonias de referencia está en https://github.com/IsaacMPP/JA-STUDIO (v0.4.2, selección directa de himnos aún no aceptada físicamente). La nueva versión que aquí se pide es una comparación, no una migración automática de datos. No afirmar que la funcionalidad descrita está implementada en el proyecto experimental.

Documentos de referencia histórica (lectura):
- [Contrato funcional y auditoría UI](https://github.com/IsaacMPP/Nuevo_prototipo/blob/d50db30c501d8440501b44bd4892ef9e3ef55895/experiments/ja-gemini-freeshow/CONTRATO_FUNCIONAL_Y_AUDITORIA_UI.md).
- [Plan funcional Gemini](https://github.com/IsaacMPP/Nuevo_prototipo/blob/d50db30c501d8440501b44bd4892ef9e3ef55895/experiments/ja-gemini-freeshow/PLAN_IMPLEMENTACION_FUNCIONAL_GEMINI.md).
- [Plan de investidura anterior](https://github.com/IsaacMPP/Nuevo_prototipo/blob/d50db30c501d8440501b44bd4892ef9e3ef55895/experiments/ja-gemini-freeshow/PLAN_INVESTIDURA_DIC_2026.md).
- [Auditoría multimedia/himnario/listas](https://github.com/IsaacMPP/Nuevo_prototipo/blob/d50db30c501d8440501b44bd4892ef9e3ef55895/experiments/ja-gemini-freeshow/AUDITORIA_MULTIMEDIA_HIMNARIO_LISTAS_2026-11-09.md).
- [Auditoría multipantalla/audio](https://github.com/IsaacMPP/Nuevo_prototipo/blob/d50db30c501d8440501b44bd4892ef9e3ef55895/experiments/ja-gemini-freeshow/AUDITORIA_MULTIPANTALLA_AUDIO_2026-11-09.md).
- PDF UMSE 2026 y `inventario.txt` original incluidos como fuentes del anexo. Los medios reales no están adjuntos, se vinculan desde la computadora. La imagen de interfaz en el paquete es ilustrativa, no prueba de ejecución, y puede contener números/tiempos de muestra: nunca copiarlos como datos.

El documento integra requisitos históricos y ampliaciones propuestas (organizador de varios programas, importación de aspirantes, diseños, diagnóstico y respaldo). Son objetivos de implementación, no resultados verificados. Priorizar este alcance y las reglas del manual; las propuestas de implementación son revisables sin alterar requisitos de operación. Cuando se retome el trabajo, leer primero este archivo y luego el registro de continuidad del proyecto experimental.

---
# ANEXO A. INVENTARIO Y PROTOCOLOS CEREMONIALES

Se recuperan a continuación las secciones de inventario y ceremonias del archivo maestro de JA Studio del 4/dic/2026. Las numeraciones de capítulos 2–4 en este anexo son internas al anexo; no confundir con los módulos del documento principal. Se cotejaron de nuevo las pp. 27–30 y 34–37 del manual y las rutas del inventario original. Las demás secuencias se conservan como transcripción resumida anterior, que debe verificarse contra el PDF antes de programar. Los ID de recursos del anexo son el contrato recomendado; si se reutiliza data.cjs de JA-STUDIO, mapear alias `ja.himno` a `ja.canto_fiel`, `mx.marcha` a `mx.marcha_interior` y `ja.cada` a `ja.cada_iglesia`, sin duplicar elementos. No sustituir la fuente normativa.

## 2. Inventario real inicial (22 archivos multimedia)

Fuente: `inventario.txt` entregado por el usuario. Hay **13 imágenes, 6 videos MP4 y 3 audios**. No se han recibido los medios reales, solo sus rutas; los nombres permiten una clasificación provisional. Preserva exactamente nombres, espacios, mayúsculas y extensiones. No confundas un ideal adicional en la biblioteca con un paso obligatorio de los honores.

```text
[BIBLIOTECA ORIGINAL]/
├── Entrada de banderas del MJ (para ceremonias).mp3
├── Entrada oficiales y aspirantes.m4a
├── Musica previa.wav
├── inventario.txt
├── AVENTUREROS/
│   ├── Aventureros.mp4
│   ├── ley de aventureros.png
│   └── voto aventureros.png
├── BANDERA MEXICANA/
│   ├── .DS_Store
│   ├── Dios guarde a Mexico.mp4
│   ├── Himno Nacional Mexicano.mp4
│   └── juramento.png
├── CONQUISTADORES/
│   ├── Conquistadores.mp4
│   ├── Ley del Conquistador.png
│   └── Voto del conquistador_1.png
├── GUIAS MAYORES/
│   ├── blanco guias.png
│   ├── Guias Mayores.mp4
│   ├── lema GUias.png
│   └── voto guias.png
├── JA/
│   ├── .DS_Store
│   ├── Blanco.jpg
│   ├── Lema.jpg
│   ├── Mision.jpg
│   ├── Quiero ser un JA fiel.mp4
│   ├── Voto a la Biblia.jpg
│   └── Voto JA.jpg
└── Videos/
```

### 2.1 Mapeo inicial de recursos

Usa identificadores permanentes independientes del nombre mostrado; todas las rutas son relativas a la raíz elegida. El importador debe resolver estas rutas, validar existencia y tipo, generar miniaturas locales y permitir corregir el mapeo.

| ID estable | Ruta exacta | Tipo / uso previsto |
|---|---|---|
| audio.banderas | `Entrada de banderas del MJ (para ceremonias).mp3` | Audio de entrada MJ |
| audio.oficiales | `Entrada oficiales y aspirantes.m4a` | Música de entrada |
| audio.previa | `Musica previa.wav` | Música previa |
| av.himno | `AVENTUREROS/Aventureros.mp4` | Himno/video, verificar contenido |
| av.ley | `AVENTUREROS/ley de aventureros.png` | Ley |
| av.voto | `AVENTUREROS/voto aventureros.png` | Voto |
| mx.dios | `BANDERA MEXICANA/Dios guarde a Mexico.mp4` | Canto en iglesia |
| mx.himno | `BANDERA MEXICANA/Himno Nacional Mexicano.mp4` | Himno fuera de iglesia según manual |
| mx.juramento | `BANDERA MEXICANA/juramento.png` | Juramento |
| co.himno | `CONQUISTADORES/Conquistadores.mp4` | Himno/video, verificar contenido |
| co.ley | `CONQUISTADORES/Ley del Conquistador.png` | Ley |
| co.voto | `CONQUISTADORES/Voto del conquistador_1.png` | Voto |
| gm.blanco | `GUIAS MAYORES/blanco guias.png` | Blanco, recurso libre |
| gm.himno | `GUIAS MAYORES/Guias Mayores.mp4` | Himno/video, verificar contenido |
| gm.lema | `GUIAS MAYORES/lema GUias.png` | Lema, recurso libre |
| gm.voto | `GUIAS MAYORES/voto guias.png` | Voto, recurso libre |
| ja.blanco | `JA/Blanco.jpg` | Blanco JA |
| ja.lema | `JA/Lema.jpg` | Lema JA |
| ja.mision | `JA/Mision.jpg` | Misión, recurso libre |
| ja.canto_fiel | `JA/Quiero ser un JA fiel.mp4` | Canto JA, no declararlo himno oficial sin comprobar |
| ja.biblia | `JA/Voto a la Biblia.jpg` | Voto a la Biblia |
| ja.voto | `JA/Voto JA.jpg` | Voto JA |

Ignorar `.DS_Store`, `inventario.txt` como medio y archivos de sistema. `Videos/` aparece vacía en el inventario; debe permitir agregar medios posteriormente. La biblioteca podrá contener otros recursos que se suministren más adelante.

### 2.2 Recursos pendientes de vincular

Crear espacios con IDs y estado `missing`, no archivos ficticios. La aplicación permitirá usar texto fiel al manual cuando exista (p. ej. Legión de Honor), con plantilla visual neutra marcada como texto del manual y no como imagen oficial suministrada.

| ID sugerido | Recurso |
|---|---|
| mx.marcha_interior | Instrumental de Dios guarde a México para entrada; no asumir que el MP4 es instrumental |
| mx.toque | Toque de Bandera |
| biblia.marcha | Instrumental de entrada de la Biblia |
| ja.legion | Legión de Honor (texto del manual pp. 35–36) |
| ja.cada_iglesia | En cada Iglesia un Club / canto tema del año |
| audio.investidura | Música de fondo para la investidura, seleccionada por el operador |
| audio.salida | Música de salida, seleccionada por el operador |
| logos.* / clases.* | Logos, banderas, botones, especialidades, emblemas de cada clase y de LJ como archivos independientes |
| biblia.versiones | Biblias locales con autorización de uso y distribución |
| himnario.* | Himnario adventista, letras, pistas y videos autorizados |
| temas.* / videos.* | Temas, sermones, cantos especiales, videos de actividades |

No bloquear el uso libre por falta de estos elementos. Antes de iniciar un programa mostrar un informe de pendientes y dejar que el operador los corrija, omita justificadamente o elija otro recurso autorizado.

## 3. Orden ceremonial oficial: honores a banderas

Fuente: manual UMSE pp. 31–37, especialmente 34–37; en investidura, p. 27. Honores incluidos en las ceremonias de apertura, pañoletas e investidura; en programas sugerentes de los días mundiales respetar la estructura específica.

**Orden de entrada y honores:** México → Biblia → Jóvenes Adventistas → Guías Mayores → Conquistadores → Aventureros. Las banderas del Ministerio Juvenil entran juntas en el orden JA, GM, Conquistadores, Aventureros según el bloque de pp. 34–35; luego se recitan sus ideales una por una. La p. 34 indica entrada conjunta si están presentes todas o más de dos banderas del MJ. Permitir configuración de entrada para un número menor sin inventar una regla.

Al preparar el programa, elegir lugar (dentro/fuera de la iglesia), tipo de ceremonia y clubes presentes. Excluir solamente los bloques de clubes que no participan cuando corresponda; conservar el orden relativo de los demás. Las instrucciones físicas de saludo, firmes, flancos, recepción y entrega de bandera se muestran en el monitor del operador, no necesariamente al público. Consultar las pp. 31–33 para la ubicación de banderas; incluir enlace al diagrama original.

| Orden | Bloque | Subpasos de proyección / audio y notas |
|---|---|---|
| 1 | Entrada de México | Marcha según contexto; órdenes de saludo y presentación en notas privadas |
| 2 | México | Juramento (`mx.juramento`); canto `mx.dios` dentro de iglesia o `mx.himno` fuera; saludo y entrega |
| 3 | Entrada de la Biblia | Instrumental de marcha (`biblia.marcha`); saludo con mano empuñada al corazón, presentación |
| 4 | Biblia | Voto a la Biblia (`ja.biblia`); notas de saludo y firmes |
| 5 | Entrada de banderas del MJ | Audio `audio.banderas`; banderas JA, GM, Conquistadores, Aventureros |
| 6 | JA | Voto (`ja.voto`) → Blanco (`ja.blanco`) → Lema (`ja.lema`); saludo y entrega |
| 7 | Guías Mayores | Legión de Honor solamente en investiduras → Himno (`gm.himno`); saludo y entrega |
| 8 | Conquistadores | Voto (`co.voto`) → Ley (`co.ley`) → Himno (`co.himno`); saludo y entrega |
| 9 | Aventureros | Voto (`av.voto`) → Ley (`av.ley`) → Himno (`av.himno`); saludo y entrega |
| 10 | Oración | Dirigida por un Conquistador en los programas de apertura, pañoletas e investidura; todos se sientan |

**Condiciones especiales obligatorias para el motor de plantillas:**

- Página 35: en toda actividad de Líderes Juveniles, incluida la Sociedad de Jóvenes, se dicen el voto a la Biblia y la Legión de Honor. Añadir Legión de Honor como subpaso asociado a LJ cuando corresponda; el manual no fija su ubicación exacta dentro del bloque JA, por lo que debe poder ajustarse.
- Página 36: los Guías Mayores utilizan la Legión de Honor solamente en investiduras. Mantener esta regla independiente de la de LJ. Si ambos participan, el responsable puede confirmar si necesita repetir el recurso o coordinarlo, sin perder ninguno de los avisos.
- Los archivos `gm.voto`, `gm.blanco`, `gm.lema`, `ja.mision` y `ja.canto_fiel` deben estar disponibles libremente. No insertarlos automáticamente en los honores de pp. 35–37 como si el manual los exigiera.
- Página 34: para entrada de México dentro de la iglesia, audio de Dios guarde a México sin cantarse; fuera, Toque de Bandera. Para el canto: Dios guarde a México dentro, Himno Nacional Mexicano fuera. Página 27 (investidura) indica Toque de Bandera en la entrada, y p. 30 en la salida. Mostrar discrepancia al preparar investidura y solicitar selección explícita de la marcha al operador. No sustituir silenciosamente.
- La Legión de Honor y demás textos pueden consultarse en el PDF; si se transcriben para proyección, cotejar carácter por carácter con la fuente, mantener el contenido y registrar página. No corregir ni modernizar automáticamente los ideales oficiales.

## 4. Plantillas de ceremonias oficiales

Fuente p. 5: Apertura de Clubes, Imposición de Pañoletas, Día del Aventurero, Día del Conquistador e Investidura. Crear modelos inmutables versionados `UMSE-2026` y copias editables para cada evento. Cada fila es un bloque; sus subpasos heredan el tiempo del bloque, no suman minutos adicionales. Las notas privadas deben mostrar instrucciones del manual y referencia de página. Los bloques sin archivo asociado pueden mostrar una diapositiva creada por el operador, mantener la imagen en vivo o usar pantalla negra, según la selección.

### 4.1 Apertura de clubes — pp. 6–10

Participan Aventureros, Conquistadores, Guías Mayores y Líderes Juveniles. Total impreso: 131 minutos; suma: 131.

| # | Bloque | Min | Contenido / nota |
|---:|---|---:|---|
| 1 | Oración y ejercicio de canto | 10 | Cantos seleccionados |
| 2 | Entrada de oficiales | 2 | Música de fondo |
| 3 | Entrada de clubes | 8 | Música de fondo |
| 4 | Honores | 20 | Secuencia del capítulo 3; oración y todos se sientan |
| 5 | Bienvenida y oración | 2 | Presentar oficiales y clubes |
| 6 | Video | 3 | Importancia de pertenecer al club, máximo 3 min |
| 7 | Canto especial | 5 | Por un Guía Mayor |
| 8 | Lectura bíblica | 1 | Referencia editable |
| 9 | Mensaje y llamado | 25 | Pastor o invitado |
| 10 | Imposición de cordón de mando | 5 | Directores; voto JA según texto específico pp. 7–8 |
| 11 | Declaratoria de apertura | 2 | Pastor o anciano; consagración |
| 12 | Ceremonia de velas | 20 | Música de fondo; secuencia descrita debajo |
| 13 | Canto especial | 5 | Por un Aventurero |
| 14 | Oración de consagración | 5 | Pastor o invitado |
| 15 | Presentación de directivas | 8 | Música; de LJ a Aventureros |
| 16 | Canto congregacional | 4 | En cada Iglesia un Club o canto tema |
| 17 | Oración final | 1 | Pastor o invitado |
| 18 | Salida de banderas | 3 | México primero; luego banderas MJ de JA a Aventureros |
| 19 | Salida de oficiales y clubes | 2 | Música; oficiales primero, luego clubes |

Ceremonia de velas (pp. 6, 8–9): la referencia describe una vela blanca para el Espíritu Santo, seis de Aventureros, seis de Conquistadores, una de GM y una de LJ. Orden narrativo: Espíritu Santo (Mateo 5:16), LJ, GM, Conquistadores, Aventureros. Clases de Conquistadores: Amigo, Compañero, Explorador, Orientador, Viajero, Guía. Clases de Aventureros en este bloque: Corderitos, Aves, Abejitas, Rayitos de Sol, Constructores, Manos Ayudadoras. Mostrar descripciones fieles del PDF en notas y habilitar sus emblemas cuando existan. Nuevos miembros reciben pin de iniciación (AV/CO/GM) o bordado JA (LJ); NO se imponen pañoletas en apertura. La app no controla luces ni elementos físicos salvo futura integración explícita.

### 4.2 Imposición de pañoletas — pp. 11–15

Total impreso: 109 minutos; suma de los tiempos impresos individualmente: 111 minutos. La p. 12 muestra un segundo renglón de 3 minutos junto al texto sobre la explicación; conservarlo como subbloque de duración revisable, no corregir arbitrariamente. La ceremonia incluye los cuatro clubes. Preparación según manual: inscripción, asistencia, memorización y explicación de ley/voto/himno según club y uniforme completo. Incluir las fotos de los aspirantes como recurso. No se entrega pin de iniciación aquí.

| # | Bloque | Min | Contenido / nota |
|---:|---|---:|---|
| 1 | Oración y ejercicio de canto | 10 | Cantos |
| 2 | Entrada de oficiales | 2 | Música |
| 3 | Entrada de clubes | 8 | Música |
| 4 | Honores | 20 | Secuencia capítulo 3 |
| 5 | Bienvenida y oración | 3 | Presentaciones |
| 6 | Explicación de la ceremonia (subbloque) | 3 | Etiqueta de software para segundo tiempo de p. 12; confirmar |
| 7 | Imposición de pañoletas | 15 | Música; aspirantes de LJ a Aventureros |
| 8 | Canto especial | 5 | Miembro de un club |
| 9 | Lectura bíblica | 1 | Referencia editable |
| 10 | Mensaje | 25 | Pastor o invitado; sermón sugerido pp. 14–15: A tu servicio Señor, Isaías 6:8 |
| 11 | Llamado y compromiso | 7 | Música; ceremonia de luz y oración |
| 12 | Canto congregacional | 5 | En cada Iglesia un Club o canto tema |
| 13 | Oración de consagración | 2 | Pastor o invitado |
| 14 | Salida de banderas | 3 | México, luego MJ |
| 15 | Salida de oficiales y clubes | 2 | Antiguos forman valla, nuevos, oficiales, demás integrantes |

Subsecuencia de imposición: llamar por nombre y mostrar foto; explicar preparación; repetir voto del club antes de la imposición; firmes; colocar pañoleta; saludo y presentación; avanzar al siguiente club. Las acciones físicas son instrucciones privadas y el operador confirma el avance.

### 4.3 Día Mundial de los Aventureros — pp. 16–19

Ofrecer dos modelos sin duración inventada. Escuela Sabática: programa sugerido del manual, no plantilla obligatoria universal. La temática del día descrita en p. 16 se centra en caminar con Jesús y Juan 8:12; el guion sugerente pp. 17–19 desarrolla la preparación para la eternidad. Conservar ambos sin fusionarlos en un único lema inventado.

**Escuela Sabática, secuencia resumida del guion:** introducción con diálogo de Aventureros y líder; lectura Juan 14:2 (RVR 1995); canto tema; parte especial; representación «Preparándonos para la eternidad»; llamado y oración; lección de Escuela Sabática; presentación de líder y seis Aventureros con objetos (posibilidad de videos); llamado final; oración final. Las notas deben enlazar al guion íntegro pp. 17–19. Registrar como recursos opcionales los videos/objetos, no inventar un libreto.

**Culto Divino, p. 19 (orden exacto):**
1. Canto de apertura.
2. Entrada de oficiantes.
3. Honores.
4. Doxología.
5. Oración.
6. Participación musical.
7. Lectura bíblica.
8. Diezmos y ofrendas.
9. Participación especial.
10. Sermón.
11. Canto final.
12. Oración final.
13. Almuerzo (nota privada; proyección opcional).

### 4.4 Día Mundial de los Conquistadores — pp. 20–21

Dos opciones sugerentes de Culto Divino, sin tiempos asignados por el manual.

**Opción 1 (p. 20):** Entrada de los oficiantes → Oración en silencio → Doxología → Invocación → Presentación de los colores → Entrada de los Conquistadores, toman su lugar → Honores a las banderas → Congregación y Conquistadores se sientan → Lectura bíblica → Himno # → Oración congregacional → Diezmos y ofrendas → Música especial → Reporte de los Conquistadores (director) → Sermón → Himno # → Oración final → Salida de los oficiantes.

**Opción 2 (p. 21):** Entrada de ministros y oficiantes de plataforma → Doxología e invocación → Entrada del club marchando, guiado por bandera nacional y de Conquistadores → Himno de Conquistadores → Voto → Ley → Colocación de banderas → Lectura bíblica → Oración → Bienvenida y reporte del director → Música especial → ¿Por qué soy un Conquistador? → Historia del club de Conquistadores → Diezmos y ofrendas → Música especial → Sermón → Himno # → Bendición → Salida de oficiales → Salida de banderas → Salida de miembros.

En opción 2 no agregar automáticamente otra secuencia completa de honores que duplique himno, voto o ley; facilitar la configuración local de los honores nacionales y demás actos pertinentes consultando pp. 31–37. Permitir ambas opciones y duplicarlas para edición.

### 4.5 Investidura — pp. 22–30

Prioridad alta del proyecto. Total impreso p. 30: **138 minutos**; suma de las filas pp. 27–30: **143 minutos**. El video de Conquistadores tiene 1 minuto asignado en la tabla pero la nota permite máximo 3. Mantener ambas referencias y mostrar el total calculado de la copia editable.

| # | Bloque | Min | Contenido / nota |
|---:|---|---:|---|
| 1 | Oración y ejercicio de canto | 10 | Cantos |
| 2 | Entrada de oficiales | 2 | Música de fondo |
| 3 | Entrada de clubes | 8 | Música de fondo |
| 4 | Honores | 20 | México, Biblia, MJ; regla especial de marcha y Legión |
| 5 | Bienvenida y oración | 2 | Presentación de oficiales y clubes |
| 6 | Video Club de Aventureros | 3 | Reseña anual, máximo 3 min |
| 7 | Canto especial | 5 | Aventureros |
| 8 | Video Club de Conquistadores | 1 | Reseña anual; texto indica máximo 3 min |
| 9 | Canto especial | 5 | Conquistadores |
| 10 | Canto congregacional | 5 | En cada Iglesia un Club o canto tema |
| 11 | Lectura bíblica | 2 | Referencia editable |
| 12 | Mensaje y llamado | 25 | Tema del pastor o invitado |
| 13 | Certificación de investidura | 5 | Certificación por directores, de LJ a Aventureros; declaración pastoral |
| 14 | Investidura | 25 | Música continua de fondo, fotos y nombres por clase |
| 15 | Encomienda y desafío | 5 | Texto del manual p. 29; repetición frase a frase |
| 16 | Barra de buena conducta | 5 | Solo Conquistadores que cumplen requisitos |
| 17 | Estrellas de servicio, reconocimientos y regalos | 5 | Música; estrellas de Conquistadores antes de Aventureros |
| 18 | Oración final | 2 | Consagración |
| 19 | Salida de banderas | 5 | México, luego MJ; marcha según protocolo confirmado |
| 20 | Salida de oficiales y clubes | 3 | Música; oficiales, AV, CO, GM, LJ |

**Suborden de investidura (pp. 28–29):**
1. Líderes Juveniles.
2. Guías Mayores.
3. Conquistadores, orden de clases de menor a mayor: Amigo, Compañero, Explorador, Orientador, Viajero, Guía (nombres descritos también en pp. 8–9).
4. Aventureros, de clase menor a mayor: Corderitos, Aves, Abejitas, Rayitos de Sol, Constructores, Manos Ayudadoras (pp. 8–9; permitir denominaciones oficiales locales verificadas).
5. Clases agrupadas: p. 29 las coloca al final de Aventureros; p. 24 indica entrega en reconocimientos. Habilitar una única ubicación elegida por el responsable, sin duplicar personas o insignias.

Dentro de cada clase, orden editable de nombres y fotos. Para Conquistadores se coloca botón y luego barra de avanzado cuando corresponda. La investidura no incluye imposición de pañoleta, boina ni banda (p. 24). Las estrellas de servicio no se entregan durante la investidura de clases (p. 29), sino en reconocimientos. Barra de buena conducta solo para Conquistadores. El manual permite adaptar el modelo por número de clubes e incluir Embajadores/Medallones si existen (p. 30). No inventar sus ideales o protocolos; agregar bloques personalizados.

La certificación es humana, no una aprobación automática del software. El director certifica y el pastor declara conforme al procedimiento del manual. Registrar de forma opcional que se cuenta con autorización de Asociación/Misión, sin afirmar que la app la otorga. Consultar pp. 22–26 para requisitos administrativos y reconocimientos; esta aplicación es audiovisual, no un sistema de evaluación eclesiástica. No es necesario almacenar expedientes, conducta, bautismo ni datos sensibles de menores para la función de proyección.


---
# ANEXO B. PROMPT DE ARRANQUE PARA ANTIGRAVITY

Lee íntegramente `JA-PROYECCIONES-ARCHIVO-MAESTRO.md`, el PDF UMSE y `inventario.txt` en este directorio. Es una aplicación de escritorio para proyección audiovisual de la Iglesia Adventista, no una app administrativa ni una demo. Desarrolla una implementación experimental independiente, sin tocar los repositorios o instalaciones anteriores. Respeta las reglas, los 17 módulos, la separación Vista previa/Programa, el audio principal único, multipantalla, bibliotecas locales, Biblia, videohimnario, listas, programas y orden oficial de las ceremonias. La referencia de diseño es ilustrativa, no uses sus datos de muestra. Primero crea la arquitectura y la matriz de controles, fija el stack y ejecuta la fase P0; después implementa por fases con pruebas de funcionamiento real y registros de continuidad. No saltes bloqueos S0/S1 ni simules éxito. Entrega código y builds comprobados, no solamente propuestas. Antes de modificar el alcance o las reglas ceremoniales, registra la discrepancia y consulta. Al terminar cada lote actualiza el registro maestro, el estado de pruebas y el prompt de continuidad.
