# JA PROYECCIONES — ESPECIFICACIÓN FUNCIONAL DETALLADA

**Documento maestro 02 | Contrato de funcionamiento, controles y aceptación**  
**Proyecto:** JA Proyecciones · versión experimental independiente en Google Antigravity  
**Fecha:** 4 de diciembre de 2026 · revisión 1.0  
**Plataforma prioritaria:** Windows 11 x64 · Español de México · aplicación de escritorio local

## 0. Instrucción permanente para Antigravity

Este documento explica **cómo debe funcionar** cada módulo, no solamente qué módulos debe tener la aplicación. Es el complemento operativo de `JA-PROYECCIONES-ARCHIVO-MAESTRO.md` (documento 01). Lee ambos completos antes de modificar el proyecto. Conserva ambos en `docs/` y referencia los identificadores de requisitos de este documento en cada tarea, prueba y cambio. El manual UMSE 2026 y el inventario adjuntos son las fuentes de las secuencias y de los recursos ceremoniales. Las especificaciones nuevas de interacción de este documento son requisitos propuestos de la versión experimental, no una afirmación de que todo esté programado en la versión histórica.

**Objetivo:** construir una consola audiovisual de iglesia que se pueda operar realmente en un culto con una laptop, uno o varios proyectores, audio y archivos locales. No es una web institucional, una app móvil, una biblioteca de solo consulta, un sistema de administración eclesiástica ni un editor de video. No improvisar funcionalidades ajenas al alcance.

- No modificar `IsaacMPP/Nuevo_prototipo`, JA-STUDIO, sus ramas, instalaciones o configuraciones. La versión experimental tiene su propio directorio, appId y datos. El código histórico sirve solo de referencia.
- Implementar una fase a la vez; preservar la interfaz y las funciones aprobadas. No reescribir módulos estables para resolver un error ajeno. No cambiar el lenguaje, motor, framework o almacenamiento sin justificarlo y registrar la decisión.
- **Nunca crear botones falsos, contadores de ejemplo, pantallas simuladas, himnos inventados, versículos inventados, miniaturas genéricas presentadas como reales ni avisos de éxito sin confirmación.** Los controles pendientes deben estar deshabilitados con explicación; un control esencial no implementado bloquea aceptación.
- No confundir lo implementado con lo aprobado. Registrar por requisito: pendiente, implementado, pruebas aprobadas, compilación aprobada, validación física pendiente, aprobado o incidencia. No declarar todo terminado por una compilación exitosa.
- Datos reales, locales y autorizados. No mover ni borrar originales al desvincular. No subir fotos, biblias, himnarios ni recursos del usuario a repositorios. No automatizar descargas de contenido protegido.
- Las decisiones que aquí se definen como propuestas de UX (atajos, nombres de botones, valores iniciales, política visual) se pueden ajustar con aprobación del operador; las reglas de aislamiento y el protocolo oficial no se deben cambiar silenciosamente.

### 0.1 Cómo utilizar los documentos

| Fuente | Responsabilidad |
|---|---|
| Archivo maestro 01 | Alcance, arquitectura, fases, inventario, protocolos y pruebas globales T01–T30 |
| Este documento maestro 02 | Semántica de controles, flujos de usuario, estados, casos límite y aceptación por módulo |
| Manual de Ceremonias de Clubes JA - UMSE.pdf | Orden y condiciones ceremoniales; prevalece sobre resúmenes y plantillas de software |
| inventario.txt | Nombres y rutas reales de archivos suministrados; no demuestra que el archivo esté instalado o que sea de determinado contenido |
| docs/REGISTRO_MAESTRO.md y docs/CONTINUIDAD.md | Estado comprobado del proyecto experimental, decisiones, incidencias y próximo paso |

Ante discrepancia, conservar las funciones aprobadas y documentar el conflicto. Si el comportamiento es ambiguo y afecta una emisión pública, la regla segura es preparar sin emitir y exigir confirmación; no crear un automatismo por conveniencia. Si una regla ceremonial es ambigua, solicitar la variante autorizada al responsable. No usar este documento para reemplazar texto original del manual o de una traducción bíblica.

## 1. Modelo operativo común a TODOS los módulos

### CORE-01. Partes de la consola

La ventana principal tiene barra superior de estado, Vista previa, puente de controles, Programa, panel multipantalla, barra de destinos rápidos, menú de módulos, área de trabajo y panel lateral persistente de listas/programas. Audio independiente siempre accesible. Diseño de escritorio profesional, azul marino/azul profundo, amarillo dorado y blanco; verde para estado confirmado y ámbar para avisos. La distribución debe permanecer utilizable en 1920×1080 y 1366×768 con escalado de Windows: scroll en los paneles, no en toda la ventana, tamaños ajustables, texto legible y sin tapar controles por la cola lateral. No alterar logos oficiales. Referencia histórica: JA Gemini + FreeShow 1.6.7; la nueva implementación puede usar otro motor si cumple las mismas garantías y se documenta.

### CORE-02. Cuatro conceptos que no se deben mezclar

1. **Selección de biblioteca:** elemento resaltado (por ejemplo, Génesis 1:3 o himno 001). No es una orden de emisión.
2. **Vista previa:** borrador privado preparado con contenido, estilo, fondo y transporte local. Puede cambiar mientras otro contenido está en Programa. Su reproducción no debe modificar tiempo ni audio del Programa.
3. **Programa:** contenido realmente publicado a una salida física específica, o al monitor local de ensayo. Cada salida tiene estado independiente. El panel de supervisión indica qué salida inspecciona; no es una nueva reproducción independiente fingiendo sincronía.
4. **Destinos de envío:** conjunto de pantallas marcadas deliberadamente por el operador. Inspeccionar una tarjeta, escoger otro módulo o seleccionar un recurso no modifica este conjunto ni publica contenido.

Modelo mínimo de estado (orientativo, no obliga a usar los nombres exactos en código):

```text
PreviewDraft: id, revision, kind, sourceRef, composition, previewTransport, ready, error
ProgramByOutput: outputId -> {composition, revision, sessionId, layers, black, status}
LocalProgram: composición y estado propios de consola (NO salida física)
SelectedResource: id del elemento seleccionado
InspectedOutput: ID del monitor que se está supervisando
MarkedTargets: IDs físicos autorizados para el próximo envío
AudioSession: id, source, position, paused, volume, route, owner
FollowContext: modo, versión/recurso, destinos, revisión de ruta, autorización
```

Cada operación asíncrona lleva revisión/identificador de solicitud. Si el usuario cambia selección, destino o modo antes de que termine, descartar el resultado antiguo. No hay un único `currentVideo` o `currentVerse` que sobreescriba todas las pantallas. La persistencia de preferencias y programas no debe reanudar automáticamente una emisión al abrir la aplicación.

### CORE-03. Seleccionar, preparar y proyectar

| Control / acción | Resultado obligatorio |
|---|---|
| Clic en un recurso | Selecciona y prepara borrador; muestra texto/imagen/video real. Nunca modifica Programa. |
| Preparar | Valida y renderiza borrador. Si hay error, informa y conserva Programa anterior. |
| Proyectar / Quick Play | Publica la composición preparada y confirmada a destinos marcados; inicia medios si corresponde. Sin destino válido, no envía a una pantalla arbitraria. |
| Cortar | Publicación inmediata sin transición. Mismo contrato de destinos. |
| Fundido | Si se implementa, fundido real con duración configurable; no confundir un retardo con transición. Si no funciona, mantener deshabilitado. |
| Enviar sincronizado | Publica a los destinos seleccionados como operación coherente. Valida todos antes de emitir. No añadir pantallas no marcadas. |
| Play/Pausa de previa | Cambia solo la reproducción privada. |
| Seek de previa | Mueve solo la posición privada; al vincular deliberadamente al reloj de Programa, indicar el vínculo y sus restricciones. |
| Play/Pausa de Programa | Cambia la sesión supervisada. Si la sesión está sincronizada en grupo, dejar explícito su alcance antes de afectar al grupo. |
| Seek de Programa | Cambia tiempo de la sesión de ese destino/grupo; no cambia otro video independiente. |
| Volumen/Mute | Pertenece al reproductor o ruta seleccionada. Mute de previa no cambia el audio de Programa. |
| Bucle | Repetición del video o pista correspondiente; modificarlo no debe reiniciar la reproducción. |
| Negro | Oculta reversiblemente la imagen del destino inspeccionado. Conserva composición y reloj; por defecto no detiene audio. Mostrar que Negro está activo. |
| Logo | Superponer/quitar logo configurado en la salida elegida; no sustituye por sí mismo video, Biblia ni audio. |
| Limpiar texto | Retira la capa textual, conserva fondo y audio. |
| Limpiar Programa | Vacía composición visual del destino elegido según política visible; no limpia las otras salidas ni detiene Solo audio independiente. |
| Restablecer | Debe indicar qué restablece. Restablecer Vista previa no limpia Programa; restaurar preferencias no borra bibliotecas. |
| Ampliar monitor | Amplía Vista previa o Programa dentro de la consola, con Esc para salir; no toma control de un monitor físico. |
| Bloquear salidas | Impide emisiones, cambios y efectos públicos. Permite preparar. Desbloquear no dispara una emisión pendiente. |

Publicar exige que el borrador esté listo y pertenezca a la selección actual. Usar resultado real del motor: preparado, enviando, recibido por motor, error o desconectado. Si no hay confirmación física, no afirmar que el público lo vio. No enviar automáticamente al pulsar una miniatura dos veces a menos que se configure un modo explícito; predeterminado: doble clic prepara.

### CORE-04. Funcionamiento SIN pantallas externas (fundamental)

La laptop debe ser suficiente para usar y ensayar TODOS los módulos offline que no dependan de una fuente externa. No se bloquea la selección, render ni edición por falta de HDMI. No crear una pantalla física ficticia ni marcar la laptop como proyector automáticamente.

- Vista previa funciona normalmente con texto, imágenes, videos, diapositivas y tarjetas. Video/sonido local se puede probar con controles reales.
- **Programa local** es un destino de ensayo interno y separado: un botón «Proyectar en Programa local» publica el borrador a ese monitor de consola. Se etiqueta «Programa local · sin emisión externa». El comportamiento ya se verificó de forma básica para Biblia en nuestra versión histórica; extenderlo a otros medios en Antigravity es un requisito de la nueva versión, no una capacidad histórica confirmada.
- Si se conecta HDMI o Spacedesk durante el ensayo, el Programa local NO se envía automáticamente. Detectar el monitor, ofrecer configuración y exigir Proyectar a un destino marcado. Si vuelve a modo local, no rearmar seguimiento en vivo sin nueva confirmación.
- Si hay pantallas físicas disponibles pero ninguna marcada, no usar Programa local como sustitución silenciosa. Mostrar «Marca una pantalla» o permitir elegir explícitamente «Ensayar localmente» sin cambiar el Programa físico.
- La etiqueta superior cuenta pantallas físicas realmente conectadas/asignadas; el monitor local no suma como proyector. No declarar «5/5 activas» si no existen.

### CORE-05. Atajos y estado de la interfaz

Atajos de propuesta inicial: F9 Proyectar, F10 Negro reversible, Esc cerrar modal/ampliación (no cancelar el culto), flechas izquierda/derecha en Biblia/presentaciones/secuencia según modo activo. Configurables. No capturar flechas al editar inputs, cuadros de búsqueda, áreas de texto, sliders, selectores, nombres, diálogo, editor de estilos o lista. No publicar por tecla Enter dentro del buscador. Los controles deshabilitados indican por qué (sin archivo, falta pantalla, carga, bloqueo, etc.). Cada operación fallida ofrece razón y acción de recuperación; nunca cuelga el resto de la consola.

### CORE — aceptación

A-CORE-01: publicar imagen A en A, seleccionar B y reproducir previa: A intacta. A-CORE-02: con laptop sola, preparar y emitir Biblia/imagen local, ampliar y cerrar sin ventana pública. A-CORE-03: conectar HDMI durante ensayo: no emisión automática. A-CORE-04: bloquear salidas y pulsar F9: no cambia Programa. A-CORE-05: cambiar rápidamente entre recursos: el resultado lento anterior no suplanta el nuevo. A-CORE-06: abrir/cerrar y reabrir sin emisión inesperada.

## 2. Biblia (BIB) — funcionamiento de cada función

### BIB-01. Diseño del módulo

Vista con selector de traducción, búsqueda de cita/texto, Antiguo/Nuevo Testamento, selector de libro, capítulo y versículos. Permitir modo lista (libros a la izquierda, capítulos al centro, versículos a la derecha) y cuadrícula de libros/capítulos/números. Mantener clara la referencia elegida y traducción. Debajo o al lado, controles Anterior, Siguiente, Proyectar, Seguir en Programa, Editar apariencia y Añadir al programa de culto. El editor no tapa permanentemente la consola.

### BIB-02. Versiones y datos

RV1909 como base histórica verificando integridad, licencia y datos; permitir RV1960/RV1995 y otras traducciones (NVI, por ejemplo) por importación local autorizada. No descargar ni empaquetar traducciones modernas sin permiso. No etiquetar textos de RV1909 como otra versión. Si una traducción no está instalada, ofrecer importarla, no simularla. Mostrar nombre real, idioma, fuente, formato y estado. Leer archivos compatibles documentados (por ejemplo JSON/FSB y adaptadores verificados). Validar libros, capítulos, versos, índices y codificación antes de activar. Una importación errónea nunca sustituye otra Biblia existente. No depender de internet para leer versiones instaladas.

### BIB-03. Selección y búsqueda paso a paso

1. Elegir versión. Se carga su índice. Conservar libro/capítulo/verso si existen en esa traducción; si no, indicar la selección válida, no inventar equivalencias.
2. Elegir libro (p. ej. Rut). Mostrar capítulos reales, no 150 para todos.
3. Elegir capítulo 2. Mostrar solo versículos existentes, con número y texto real.
4. Clic en verso 1 prepara Rut 2:1 en Vista previa, incluso sin pantallas secundarias. No publicar por clic.
5. Permitir seleccionar rango continuo, p. ej. Génesis 1:1–3; usar selección múltiple o campo de referencia. Validar límites. Mostrar si se dividirá en varias diapositivas.
6. Búsqueda por `Gn 1:1`, `Génesis 1:1-3`, `Rut 2:1`, abreviaturas españolas sin importar tildes/mayúsculas. Si hay ambigüedad, ofrecer coincidencias; si el pasaje no existe, informar y no alterar el Programa.
7. Búsqueda por palabras en versión seleccionada, resultados reales con referencia, fragmento y traducción. Clic en resultado prepara. No reescribir versículos con IA.
8. Mostrar referencia activa, historial/recientes y favoritos si están implementados; Añadir al programa guarda traducción, libro, capítulo, rango y estilo, no captura de pantalla como única fuente.

### BIB-04. Render de versículo

Utilizar un compositor de diapositivas común, no una caja HTML diferente para cada monitor. Renderizar texto bíblico real, referencia (p. ej. Génesis 1:3) y, si se habilita, nombre de versión/atribución según licencia. Composición con aspecto del destino, área segura y ajuste proporcional. Un texto largo no debe salir del recuadro ni cortarse sin aviso. Ofrecer ajuste de fuente y división en páginas legibles (conservando el texto y orden originales). Vista previa y Programa usan las mismas reglas de composición. El diseño debe mantenerse al cambiar de versículo.

### BIB-05. Editor de apariencia (imprescindible)

| Control | Qué hace exactamente |
|---|---|
| Familia de fuente | Cambia tipografía del texto bíblico. Usa fuentes instaladas; si falta una, avisar y usar fallback documentado. |
| Tamaño | Modifica cuerpo de texto (slider/campo numérico). No agranda automáticamente la referencia si tiene ajuste separado. |
| Peso | Normal/negrita, sin alterar texto. |
| Color del texto | Selector de color; aplica a verso, no al fondo. |
| Alineación horizontal | Izquierda, centro, derecha dentro del área de texto. |
| Alineación vertical | Arriba, centro, abajo en el área disponible. |
| Interlineado | Ajusta separación de líneas, no el contenido. |
| Márgenes/área segura | Posición y ancho del bloque; no cortar letras. |
| Sombra / contorno | Mejora contraste, con intensidad y color cuando se implemente. |
| Placa detrás del texto | Rectángulo o fondo de líneas con color y opacidad independientes. 0% deja el texto visible y elimina placa; 100% placa sólida. Nunca hacer transparente todo el verso. |
| Color sólido de fondo | Selecciona color local del lienzo completo. |
| Imagen de fondo | Abrir selector PNG/JPG/WEBP (formatos reales soportados); mostrar imagen original, conservar proporción, modo contener/cubrir, sin deformación. Guardar ruta. |
| Fondo de video (ampliación) | Vincular MP4 u otro formato admitido, silenciado por defecto, bucle opcional. No habilitar hasta probar compositor y audio. |
| Referencia | Mostrar/ocultar según plantilla y obligaciones de licencia; tamaño, posición y color independientes. |
| Versión/atribución | Mostrar la etiqueta verdadera y atribución que exija la fuente. |
| Guardar plantilla | Nombre, ajustes y referencia al fondo. Permite reutilizar en otros pasajes. No copia grandes medios. |
| Restablecer estilo | Vuelve a plantilla base del destino; no borra otras plantillas ni traducciones. |
| Aplicar a Programa | Orden explícita que aplica estilo al mismo pasaje ya emitido en el destino elegido. Si la previa contiene otro pasaje, exigir Proyectar primero. |

Los cambios en editor actualizan inmediatamente Vista previa; nunca la emisión vigente salvo «Aplicar a Programa» o nueva publicación explícita. Guardar estilo por plantilla/destino, incluido `Programa local`. Si cambia la pantalla inspeccionada, mostrar su estilo; no transferirlo a todas. Para grupo sincronizado, aplicar estilo compartido solo mediante orden explícita. Si se escoge imagen y luego se modifica tamaño, conservar imagen. Si se cambia opacidad de placa, conservar color de fondo. Si la ruta del fondo desaparece, mostrar advertencia y alternativa de color; no fallar en negro silencioso. Conservar fuente, color, márgenes y fondo al avanzar.

### BIB-06. Proyectar y navegación por flechas

Caso normal: selecciona Génesis 1:1 → aparece en Vista previa → pulsa Proyectar (destino marcado o Programa local si no hay externos) → aparece ese mismo pasaje en Programa. Después puede avanzar con botón Siguiente o flecha derecha; retroceder con Anterior o izquierda.

Dos modos visibles:

| Modo | Clic en otro versículo | Anterior / Siguiente / flechas |
|---|---|---|
| Vista previa solamente | Prepara otro pasaje, Programa intacto | Navega y prepara sin emitir |
| Seguir en Programa | Prepara selección privada, no emite por clic | Avanza/retrocede el pasaje preparado y publica la nueva cita al grupo autorizado, conservando estilo |

Armar seguimiento únicamente después de una proyección explícita confirmada y mostrar destino(s). Permitir apagarlo en cualquier momento. Si se apaga, las flechas siguen operando en previa. Si el usuario selecciona otra cita manualmente mientras el seguimiento está activo, no publicar por clic; informar de que las flechas actuarán sobre el pasaje preparado, y exigir rearmar al proyectarlo si no pertenece a la secuencia actual (política segura de esta versión). No saltar accidentalmente a otro libro por una búsqueda. Al cambiar de traducción, destino, módulo, bloqueo o desconectar pantalla, desarmar seguimiento si pierde autorización; no publicar a grupo diferente. Limitar cola de navegación rápida y descartar solicitudes obsoletas.

Al llegar al último verso de un capítulo, siguiente prepara el primer verso del siguiente capítulo, respetando los datos reales. Al llegar al último de un libro, ofrecer continuar al siguiente libro conforme a orden instalado; no inventar. En el comienzo/final de la Biblia, mantener límite y aviso, sin saltar de Apocalipsis a Génesis por defecto. En pasajes divididos, navegación recorre las páginas en orden, luego siguiente pasaje. Botones y teclas ejecutan exactamente la misma función; no dos controladores que dupliquen avance. Con foco en buscador/editor, teclas normales de escritura.

### BIB-07. Capas, audio y coexistencia

Proyectar un pasaje usa su plantilla/fondo por defecto, no hereda accidentalmente el video anterior. Opción separada «Superponer texto bíblico» puede conservar fondo/video de ese destino si se solicita y hay soporte real. Limpiar texto quita verso y referencia sin cortar fondo o Solo audio. Proyectar una nueva imagen/video que sustituye composición retira texto bíblico anterior en ese destino únicamente. Dos pantallas pueden mostrar citas diferentes con estilo diferente. Biblia no genera audio propio. Solo audio de un himno/marcha puede sonar mientras se proyectan versículos.

### BIB-08. Ejemplos de aceptación física

- A-BIB-01: sin monitor, elegir RV1909, Rut 2:1; previa real, Proyectar local, flecha derecha. Confirmar texto real de Rut 2:2 en Programa local. Apagar seguimiento y pulsar derecha: solo previa cambia.
- A-BIB-02: Génesis 1:1, elegir imagen local de fondo, texto blanco, negrita, centrar y opacidad de placa 40%. Guardar plantilla, proyectar, avanzar; estilo y fondo intactos. Seleccionar otro verso por clic: Programa intacto hasta publicar.
- A-BIB-03: estando al aire Génesis 1:3, editar fuente en previa: Programa no cambia. Aplicar al mismo pasaje: cambia solo apariencia. Cambiar versión: no emitir automáticamente.
- A-BIB-04: HDMI A con Biblia y B con video. Avanzar cita en A: B y su reloj intactos. Limpiar texto A: su fondo conservado. Reproducir imagen A: no queda verso residual.
- A-BIB-05: desconectar/reconectar HDMI mientras se navega: nunca autoemitir desde modo local; rearmar explícitamente. Escribir con flechas dentro de búsqueda: no cambia verso.
- A-BIB-06: importación de Biblia inválida, capítulo inexistente, texto largo, imagen desaparecida: errores claros, texto íntegro y emisión anterior conservada.

## 3. Himnario Adventista y Cantos Juveniles (HIM)

### HIM-01. Colecciones y vinculación

Dos pestañas o selector: Himnario Adventista / Cantos Juveniles. Raíces independientes, permitir varias por colección y selección directa de archivos. La colección histórica mostraba 613 elementos en Explorador, no es un límite ni contador fijo; no se sabe por esa captura que todos fueran MP4. El programa calcula cantidad real. No mezclar automáticamente cantos juveniles y himnos aunque estén dentro de una carpeta común de Multimedia. Si raíz de Multimedia contiene Himnario, excluir descendientes de colección exclusiva. Comparar rutas por componentes, no por prefijo ambiguo: `Himnario Adventista 2` no pertenece a `Himnario Adventista`.

| Control | Acción |
|---|---|
| Vincular carpeta | Selector nativo, leer raíz y subcarpetas, guardar vínculo si fue elegido. |
| Añadir otra carpeta | Agregar raíz sin reemplazar la anterior. |
| Seleccionar archivos | Multiselección Ctrl+A, conservar referencias; alternativa si escáner da cero. |
| Actualizar | Reescanear y reconciliar archivos añadidos, faltantes, modificados; conservar referencias estables. |
| Desvincular | Quita relación del catálogo, nunca borra archivos del disco. |
| Diagnóstico | Ruta elegida, ruta resuelta por Windows, carpetas/archivos revisados, formatos, permisos, incompatibles y errores. |
| Buscar | Número, título, palabras parciales, nombre de archivo; búsqueda sobre catálogo completo. |
| Ordenar | Orden natural numérico/título; mostrar duplicados, no ocultarlos. |
| Cuadrícula/lista | Misma colección y resultados, cambiar presentación no reproduce. |

Windows puede redirigir Documentos a una ruta que incluye OneDrive sin que el medio sea exclusivamente remoto. No rechazar por nombre de ruta; comprobar existencia/acceso real. No saltar todos los reparse points: tratar rutas y enlaces de manera segura, detectar ciclos. Si escáner devuelve cero, diagnosticar sin acusar al usuario de elegir carpeta incorrecta; ofrecer multiselección. Mantener extensión real y no cambiarla para simular compatibilidad.

### HIM-02. Catálogo y búsqueda

Leer número inicial desde nombres como `001 Cantad alegres al Señor`, `003 Unidos en espíritu`; admitir separadores, ceros a la izquierda y variantes sin número. `1` y `001` deben priorizar el himno número 1; `613` encuentra si existe; búsqueda parcial permite encontrar varios resultados. Mostrar número, título, miniatura real, duración si conocida, tipo y disponibilidad. Un video sin miniatura muestra un icono honesto, no una imagen ficticia. No usar un resultado de otra colección para completar número faltante. El catálogo puede tener miles de archivos; indexación asíncrona, miniaturas perezosas, paginación o virtualización sin límite oculto. No generar todos los thumbnails a la vez. Caché con identidad de archivo/fecha/tamaño, invalidar al cambiar.

### HIM-03. Selección y reproducción

Clic en tarjeta prepara video real en Vista previa. Puede configurarse autoplay privado y silenciado; por defecto el operador puede pulsar Play, silenciar/escuchar, retroceder y mover barra. Nunca se inicia sonido público al seleccionar. Si existe un interruptor Solo audio, debe indicar su efecto, y no arrancar audio por simple clic de búsqueda sin autorización; un botón específico de escucha puede iniciarlo deliberadamente.

Proyectar → elegir destinos → video con audio únicamente en principal JA, secundarios mudos. Si no hay externos, permitir reproducir en consola y Programa local de ensayo. Controles: reproducir, pausar, reiniciar desde 0, posición, mute/volumen, bucle de video. No reemplazar videohimnos por texto o modificar letras del video. Si el archivo es audio, usar módulo de audio; no fingir video. Si el formato no se decodifica, indicar códec/archivo y ofrecer conversión voluntaria a copia compatible, sin sobreescribir original. Formatos detectables no equivalen a formatos reproducibles.

### HIM-04. Qué sucede al terminar un himno

Configurar de forma explícita: mantener último fotograma (si motor lo soporta), detener, volver al inicio pausado, negro al terminar, repetir o preparar siguiente. Predeterminado propuesto: detener y mantener visual/estado sin publicar otro himno. No convertir automáticamente todo el Himnario en cola. En lista musical, respetar sus modos y permisos de autoavance/autoemisión. EOF se valida por `sessionId` y revisión, no por nombre de archivo. Evento viejo de otra pista no afecta nueva. Si hay un bucle activo, no saltar al siguiente por EOF intermedio. No modificar el orden ceremonial porque terminó el himno.

### HIM-05. Integración con audio, listas y programas

Botón + en tarjeta agrega referencia a lista musical sin reproducir. Arrastrar al panel lateral solo añade. Solo audio de video usa reproductor independiente y mantiene Biblia/fondo en Programa. Añadir al orden de culto guarda referencia de himno y colección, destino opcional; al preparar el paso se recupera sin emitir. Permitir sustituir ruta perdida por archivo autorizado, nunca por coincidencia automática ambigua. No guardar copias de videohimnos por cada lista.

### HIM — aceptación

A-HIM-01: vincular 613+ elementos reales, mostrar conteos correctos, buscar 001/1/613 y palabras con tildes; hacer scroll y búsqueda más allá de los primeros 100. A-HIM-02: carpeta con subcarpetas, rutas con espacios/OneDrive y extensión mayúscula, comprobar. A-HIM-03: reproducir en laptop sin HDMI; cambiar himno sin modificar otro Programa; reproducir A en principal y B en auxiliar, audio único. A-HIM-04: borrar temporalmente una copia de prueba y actualizar; mostrar pendiente sin borrar otros. A-HIM-05: comparar fin de himno, bucle, siguiente manual y autoavance de lista. A-HIM-06: reiniciar app, colección y rutas persistentes, no autoemitir.

## 4. Multimedia (MED)

### MED-01. Biblioteca

Vincular carpetas y archivos individuales (imagen/video/audio), recursivo, arrastrar archivos locales si está habilitado. Mostrar todas las rutas registradas, actualizar y desvincular. Excluir archivos de sistema, entradas no multimedia y bibliotecas de Himnario/Cantos exclusivas. La biblioteca general y Emblemas comparten referencias/servicio de medios; si existe el mismo archivo en dos módulos, no duplicarlo físicamente. Filtrar Todos, Videos, Imágenes, Audio. Cada filtro actualiza contador y resultados reales. Buscar nombre/carpeta, orden por nombre y fecha/duración solo cuando disponible. Conservar filtros por módulo. Miniatura de imagen original, video por fotograma real, audio por icono/duración. No mostrar duración falsa.

### MED-02. Comportamiento por tipo

| Tipo | Vista previa | Programa / audio |
|---|---|---|
| Imagen | Mostrar original ajustada sin deformación | Emitir composición estática; sin transporte ficticio de tiempo |
| Video | Reproducir/pausar/seek privado y mute | Emitir al destino elegido; controles de sesión, volumen, bucle |
| Audio | Título, duración, transporte local | Enviar a Solo audio / ruta acústica autorizada; no reemplazar imagen pública |
| Formato no soportado | Mostrar error, ruta, formato | No emitir; conservar escena vigente |

Selector debe admitir extensiones reales del motor (por ejemplo MP4/WebM, PNG/JPG/WebP, MP3/WAV/M4A) y diagnosticar formatos antiguos. Comprobar por decodificación; un AVI/WMV detectado no necesariamente se reproduce. Imágenes con transparencia conservarla donde corresponda. Contener por defecto, cubrir voluntario. Nada de redimensionado destructivo de archivo.

### MED-03. Reproducción y controles

Click prepara. Quick Play envía/inicia solo al conjunto elegido. Imagen nueva reemplaza fondo y texto de composición anterior en ese destino; audio nuevo no cambia imagen. Enviar el mismo video al principal y añadir una auxiliar debe unirla a reloj actual; no reiniciar el principal. Si se quiere reproducir mismo archivo independientemente en dos salidas, crear dos sesiones con IDs distintos y audio secundario silenciado. Añadir a lista sin emitir; añadir imagen a programa de culto (lista musical no acepta imagen como canción). Fallo de lectura, archivo retirado, disco externo desconectado: indicar ruta; no afirmar reproducción exitosa; permitir relocalizar.

### MED — aceptación

A-MED-01: vincular carpeta real, alternar filtros y buscar sin resultados de himnario duplicados. A-MED-02: imagen A en público, preparar video B, usar seek de previa: A intacta. A-MED-03: publicar B, pausar y avanzar, reproducir otra pista Solo audio sin alterar imagen. A-MED-04: archivo con códec no válido: error sin detener otro destino. A-MED-05: desvincular y reiniciar: originales intactos, estado correcto. A-MED-06: proyección local de imagen/video sin monitor y envío explícito después de conectar.

## 5. Multipantalla (OUT)

### OUT-01. Identidad de monitores

Panel de Configuración → Pantallas. Mostrar monitores que Windows detecta realmente, nombre, identificador, resolución, orientación, posición, escala si disponible y estado. Detectar HDMI, DisplayPort, TV y Spacedesk/iPad si Windows los expone; no instalar drivers sin autorización. Distinguir monitor de Windows principal, monitor del operador y proyector principal JA (rol acústico). Reservar operador aunque Windows lo llame pantalla 1. Una asignación física 1:1. Si hay dos monitores del mismo modelo y geometría ambigua, identificar con número y confirmación. Mantener ID persistente por perfil, no confiar solo en orden de enumeración.

### OUT-02. Controles de salida

| Control | Semántica |
|---|---|
| Detectar/Actualizar | Solicita lista real de Windows, reconcilia perfiles; un timeout no significa desconexión. |
| Identificar | Número temporal sobre el monitor seleccionado, no interrumpe audio; restaurar imagen después. |
| Asignar salida | Elegir monitor físico disponible; impedir duplicidad y monitor del operador sin confirmación especial. |
| Principal JA | Selecciona única ruta pública de audio; mostrar cambio, no reiniciar sesiones innecesariamente. |
| Abrir/mostrar salida | Ventana de proyección sin controles, fullscreen en monitor real; no emite contenido de previa automáticamente. |
| Ocultar | Oculta ventana de ese destino conservando su sesión/reloj según política documentada; no detiene otros. |
| Inspeccionar tarjeta | Cambia monitor supervisado en Programa; no marca destino ni reasigna principal. |
| Marcar en Envío rápido | Cambia conjunto de próxima publicación; no emite. |
| Transferir contenido B→A | Acción explícita, elección de origen/destino y confirmación si reemplaza. Transferir composición y reloj cuando compatible; conservar origen por defecto. |
| Desvincular monitor | Libera asignación, no borra bibliotecas ni cambia pantallas ajenas. |
| Ajuste de aspecto | Contener (franjas permitidas), cubrir (recorte voluntario), área segura. No deformar con estirar. |

Cada tarjeta muestra nombre, estado, rol, contenido real, si audio activo o silenciado y miniatura/espejo con estado confirmado. Si no puede capturar fotograma, identificar como representación del estado; no reproducir un MP4 independiente que se vea desfasado como si fuera señal real. Botón «Enviar a todos» requiere indicar exactamente qué destinos y confirmación; deshabilitar si no hay salida física o permisos. Configuración de pantallas no se mezcla con lista musical ni con selector de traducción.

### OUT-03. Independencia y sincronización

Ejemplo: principal HDMI A muestra himno 001 con audio. iPad B muestra Biblia. Cambiar B a himno 007 sin audio, pausar B o apagar B no afecta A. La ruta de audio principal no debe cambiar por inspeccionar B. Enviar a A y B el mismo video en grupo usa reloj compartido; incorporar B cuando A va 00:30 implica iniciar B en posición actual de A, incluyendo estado pausado. Si B necesita bucle independiente, separar sesión en tiempo actual sin reiniciar A. No prometer sincronización a nivel de fotograma entre hardware de latencia distinta. Transferir B→A muestra si se conserva origen; nunca limpiar A antes de validar el nuevo recurso.

### OUT-04. Desconexión y reconexión

Cuando se desconecta auxiliar, marcar no disponible, retirar de próximos envíos, preservar principal y audio. Cuando se desconecta principal, informar, mantener roles guardados y ofrecer ruta acústica provisional explícita (p. ej. altavoces de laptop). No asignar automáticamente un monitor que podría ser del operador. Al reconectar, identificar y restaurar asignación confirmada; no revivir contenido antiguo o emitir Programa local sin orden. Transferir contenido vigente mediante acción explícita. Si resolución/rotación cambia (por ejemplo iPad 4:3), ajustar bounds y composición sin perder sesión. Si enumeración falla temporalmente, mantener última lista confirmada y avisar; no resetear todo.

### OUT — aceptación

A-OUT-01: laptop sola no crea cinco salidas ficticias; Programa local disponible. A-OUT-02: HDMI + Spacedesk, asignación 1:1, principal audible, B silenciosa, contenidos diferentes. A-OUT-03: unir B a video A en 00:30; no reiniciar A. A-OUT-04: quitar y reconectar B; A no se corta. A-OUT-05: reconectar A y cambiar orientación de B; no invadir operador ni emitir viejo contenido. A-OUT-06: marcar A, inspeccionar B, enviar: solo A recibe. A-OUT-07: transferir B→A explícitamente con tiempo y audio correctos; cancelar no cambia nada.

## 6. Audio y Solo audio (AUD)

### AUD-01. Tres rutas diferentes

1. Audio de Vista previa: privado, mute por defecto, controles propios; escucha local intencional. No duplicar el audio del mismo video en Programa.
2. Audio público asociado a video: una salida principal JA audible por defecto; auxiliares silenciadas. Volumen de sesión, mute, pausa y seek coherentes.
3. **Solo audio independiente:** pista local (MP3/WAV/M4A u otro formato real, o audio reproducible de un video local). Permite música de fondo o himno mientras otra composición visual sigue al aire. No emitir una pantalla negra de audio ni quitar Biblia.

Puede haber escucha privada explícita y audio público simultáneos, pero política por defecto evita mezcla/duplicación. No utilizar una ruta secundaria para producir audio público duplicado. Audio-only de YouTube oculto no se implementa: usar servicio oficial con video visible.

### AUD-02. Barra de controles persistente

| Control | Comportamiento |
|---|---|
| Seleccionar pista | Preparar referencia y metadata reales, no iniciar por simple selección. |
| Solo audio / Escuchar | Acción explícita: inicia audio local de archivo compatible, conserva visuales. |
| Play/Pausa | Control de la sesión de Solo audio actual. |
| Posición | Slider según duración real, saltar sin mover otros reproductores. |
| Tiempo | Transcurrido/total, no cronómetro simulado. |
| Volumen | Nivel de la ruta seleccionada, persistencia definida. |
| Mute | Silencio reversible de esa sesión, conserva volumen. |
| Bucle | Repetir esa pista; no activar avance automático de lista por bucle. |
| Stop | Finaliza sesión Solo audio y su autorización de reproducción; no limpia Programa. |
| Dispositivo de salida | Seleccionar dispositivo que sistema/motor soporta realmente; confirmar disponibilidad y fallback. |

Si hay video con audio en principal y se solicita música independiente, ofrecer política clara de reemplazar/mezclar (predeterminado propuesto: silenciar temporalmente audio público del video, conservar su imagen y reloj). Al terminar Solo audio, restaurar únicamente el audio que sigue perteneciendo a la sesión original y cuya política siga vigente. No revivir una sesión anterior después de cambiar video, desconectar o pulsar Stop. Si el usuario elige mezcla, indicarlo y controlar niveles; no mezclar automáticamente. Manejar reproducción bloqueada por autoplay mediante gesto real, avisar códec y dispositivo. Si no existe endpoint de audio seleccionado, no asumir que suena; informar.

### AUD-03. Eventos ceremoniales

Música de entrada, marcha, fondo de investidura y salida pueden continuar al cambiar fotos, ideales y textos. Una tarjeta de aspirante nunca reinicia la música de fondo. La orden «Detener música» es un paso explícito o botón, no implícito en siguiente persona. Ajustar volumen durante el acto sin cambiar monitor. Fades de audio solo si motor real los permite; duración y ámbito visibles. No inventar reproducción por contador.

### AUD — aceptación

A-AUD-01: proyectar Biblia A, iniciar MP3, avanzar versos: música continúa. A-AUD-02: Solo audio de MP4 local, no cambia visual. A-AUD-03: video público + pista independiente, confirmar política de mute y restauración; cambiar video mientras música suena y detener: no restaurar sesión vieja. A-AUD-04: desconectar secundaria: no corta sonido principal. A-AUD-05: pulsar Play/Stop rápidamente, cambiar pista, finalizar: no duplicación. A-AUD-06: seleccionar dispositivo no disponible: aviso y fallback explícito.

## 7. Listas de reproducción (LST)

### LST-01. Diferencia entre lista musical y programa de culto

Una lista musical es una cola de pistas de audio/video/himnos y, si se autoriza y hay conexión, videos de YouTube. Un programa de culto es una secuencia de actos y recursos de varios módulos, con notas y avance manual. No compartir un único índice de reproducción entre ambos. El panel lateral debe permitir alternar entre Listas y Programa de culto conservando su estado; nunca activar una lista al abrir un programa.

### LST-02. Crear y administrar listas

| Control | Resultado |
|---|---|
| Nueva lista | Solicita nombre, crea ID y cola vacía, no inicia reproducción. |
| Renombrar | Cambia etiqueta; conserva ID, entradas, orden y configuración. |
| Duplicar | Nueva lista con referencias copiadas, no archivos duplicados ni nueva sesión activa. |
| Eliminar | Confirmación; si está reproduciéndose, pedir detener antes. No borrar medios. |
| Añadir recurso | Botón + de Himnario/Multimedia/Emblemas o recurso preparado; admite selección múltiple. |
| Arrastrar | Añade/reordena referencias, no emite. Distingue arrastre interno y externo. |
| Quitar | Elimina entrada de cola; si es activa, definir parada/cambio explícito, no saltar silenciosamente. |
| Subir/bajar | Cambia orden sin reiniciar reproducción; evitar que índice numérico represente pista incorrecta. |
| Abrir/expandir | Panel detallado con lista, controles y catálogo accesible; cerrar no detiene pista. |

Cada entrada tiene ID propio, referencia del medio, origen, tipo, título, disponibilidad, opciones de Solo audio/bucle individual y destino si procede. Un mismo archivo puede aparecer varias veces deliberadamente. La identidad de entrada es distinta de la del archivo. Estado persistente: listas, orden, modo preferido, sin guardar autorización automática de emisión de una sesión anterior.

### LST-03. Reproducción

Seleccionar una entrada prepara en Vista previa; Play de lista inicia sesión explícita. Si es audio o Solo audio, inicia pista independiente; si video, prepara y reproduce privadamente o emite cuando el operador haya autorizado la autoemisión del conjunto concreto. Mostrar nombre de pista actual, índice, progreso real, modo, estado Play/Pausa/Detenida, siguiente y destinos. Anterior/Siguiente controlan la lista activa, no versículos. Si la lista no está iniciada, pueden preparar el elemento seleccionado sin lanzar reproducción. Stop cancela timers, EOF pendientes y autorización de avance; no limpia Programa físico ni detiene otras sesiones no pertenecientes a la lista. Pausa conserva posición. Al reanudar, verificar identidad de sesión.

| Modo | Al finalizar pista activa |
|---|---|
| Normal | Siguiente en orden si autoavance habilitado; al final detiene. |
| Aleatorio | Generar orden de IDs de entradas, sin repetir antes de recorrer ciclo salvo política visible. |
| Repetir una | Reproducir la misma entrada, no cambiar índice. |
| Repetir lista | Continuar desde primera al terminar última. |
| Bucle de video individual | Mantener sesión del video en repetición hasta orden de avanzar; distinguirlo de repetir lista. |

Cambiar modo mientras suena no reinicia pista. Aleatorio debe tener historial para Anterior coherente. No contar como terminada una pista que falló al cargar; marcar error y ofrecer reintentar/saltar por orden del operador o política previamente elegida. Evitar bucle infinito de errores. Si se edita lista durante reproducción, conservar ID activo; si no se puede garantizar, bloquear edición con explicación.

### LST-04. Autoavance no equivale a autoemisión

Dos controles separados:

- **Preparar siguiente automáticamente:** al EOF de sesión actual, preparar siguiente entrada (o iniciar siguiente pista de Solo audio si la lista acústica fue iniciada explícitamente). No cambia imagen pública por sí mismo.
- **Enviar automáticamente a pantallas:** desactivado por defecto. Requiere activar explícitamente, ver destinos y confirmar la lista. Guardar autorización de sesión con IDs de pantallas y revisión de lista. Revalidar antes de cada emisión. Si cambia destino, falta pantalla, se bloquea proyección o cambia política de ruta, detener autoemisión y pedir confirmación. No pasar automáticamente de un video a una pantalla distinta. No rearmar por abrir la app.

Ejemplo: Lista «Cantos de bienvenida» con MP4, MP3, MP4 e himno. A está en Programa con Biblia y B con una imagen. Iniciar MP3 como Solo audio conserva A/B. Preparar MP4 siguiente no emite. Si se autorizó autoemisión a A únicamente, puede publicar ahí y conservar B. Si A se desconecta, suspender envío; no tomar B. Al detener la lista, la imagen pública vigente permanece, pero su audio o reproducción de lista se detiene según el control explícito de sesión. Evitar restaurar audio obsoleto al pasar de video local a MP3.

### LST — aceptación

A-LST-01: crear, renombrar, añadir por + y arrastre, reordenar, duplicar, guardar y reabrir sin autoemitir. A-LST-02: MP4→MP3→MP4→himno; avance manual y los cuatro modos sin saltos duplicados. A-LST-03: cambiar modo durante pista, detener justo al EOF, clics rápidos: ningún resultado antiguo reanuda reproducción. A-LST-04: autoavance habilitado y autoemisión apagada: la imagen pública no cambia. A-LST-05: activar autoemisión a A, desconectar A: B intacta, pedir autorización de nuevo. A-LST-06: pista que falta, códec inválido y lista vacía: mensajes reales y recuperación, sin congelamiento de consola.

## 8. YouTube (YT)

### YT-01. Biblioteca de enlaces

Módulo opcional en línea, nunca requisito de Biblia/Himnario local. Campo para pegar URL de video o ID válido, validar dominio y estructura, cargar reproductor visible permitido. Mostrar título/duración cuando servicio los proporciona; no inventar datos ni miniaturas. Guardar enlaces localmente, renombrar etiqueta, eliminar enlace sin afectar video remoto. Búsqueda web solo si se desarrolla integración oficial y se cumplen permisos; no incluir resultados falsos.

### YT-02. Controles y proyección

Cargar enlace prepara reproductor en Vista previa. Play/Pausa, seek, mute/volumen únicamente si API y estado del reproductor lo permiten; mostrar carga, listo, bloqueado, error, fin. No simular reproductor con un video local no relacionado. Enviar a pantallas marcadas requiere orden explícita; usar reproducción visible autorizada. En grupo mantener coordinación de tiempo dentro de capacidades reales y audio público único. Si el servicio no permite embebido o sincronía, informar y ofrecer alternativa legítima (p. ej. abrir enlace en navegador externo para consulta o captura de ventana autorizada). No extraer audio oculto, descargar, eliminar anuncios o eludir restricciones. No convertir YouTube a MP3. Internet lento/offline o video retirado: conservar programa anterior, informar razón y permitir reintentar.

Añadir a lista guarda enlace y tipo YouTube; al tocarlo, preparar reproductor visible y respetar política de autoemisión. EOF real según API, no temporizador estimado. No iniciar otra pista mientras una solicitud de carga anterior siga activa. El cierre de módulo no debe producir un reproductor oculto con audio duplicado.

### YT — aceptación

A-YT-01: pegar enlace válido, preparar, comprobar controles y enviar explícito. A-YT-02: enlace inválido o embebido restringido: aviso real. A-YT-03: desconectar internet mientras otro medio local está al aire: no interrumpirlo. A-YT-04: video visible en lista y siguiente medio local sin reproducción oculta ni audio doble.

## 9. Presentaciones, temas y diapositivas (PRE)

### PRE-01. Importación y organización

Importar PDF y secuencias de imágenes locales. Mostrar documentos recientes y lista de temas; vincular, relocalizar, actualizar y desvincular sin borrar originales. Para PPT/PPTX, definir explícitamente la estrategia soportada: conversión local a PDF/imágenes mediante aplicación o biblioteca legítima instalada, o integración de presentación real. Si se convierte a PDF, avisar que las animaciones, transiciones, audio y fuentes pueden no conservarse. No afirmar reproducción nativa de PowerPoint completa si solo se rasterizan páginas. Mostrar número real de páginas y miniaturas. Cachear render por documento/página, liberar memoria al cambiar; no renderizar cientos de páginas a resolución completa simultáneamente.

### PRE-02. Uso durante predicación

| Control | Acción |
|---|---|
| Abrir documento | Cargar, validar y preparar primera página en privado. |
| Clic en miniatura | Prepara página seleccionada, no emite por sí mismo. |
| Anterior/Siguiente | Avanza páginas reales; respeta modo previa o seguimiento autorizado. |
| Ir a página | Campo numérico validado 1–N; no salta a página inexistente. |
| Zoom de lectura | Modifica solo vista del operador, no recorta Programa. |
| Proyectar | Publica página real al destino seleccionado, conserva aspecto. |
| Seguir en Programa | Tras proyección confirmada, avance de páginas emite solo en ese grupo. |
| Control remoto | PageUp/PageDown o flechas según configuración; activar explícitamente, no capturar teclas de otros módulos. |
| Detener seguimiento | Vuelve a preparar sin publicar; no borra página emitida. |
| Cerrar tema | Cierra documento de trabajo; conserva página al aire hasta orden de cambiar/limpiar. |

Al navegar con control remoto, no duplicar evento físico por dos listeners. En una presentación con varias páginas, mostrar página preparada y página en Programa de forma diferenciada. Permitir dos salidas con páginas diferentes si motor lo soporta. Notas del predicador o del operador permanecen privadas. Al cambiar módulo no emitir la página siguiente. Si un documento cambia en disco, advertir y recargar con confirmación; no sustituir página al aire silenciosamente.

### PRE-03. Editor simple de diapositivas

Crear diapositiva de bienvenida, título de sermón, texto de aviso, nombre de persona, cita o reconocimiento. Campos: título, subtítulo, cuerpo, logo, imagen, fondo, posición, fuente, tamaño, color y área segura. Plantillas reutilizables. Permitir duplicar, ordenar, guardar, exportar como imagen opcional y añadir al programa de culto. El editor no es una suite de oficina completa. Vista previa muestra composición real; al editar título de diapositiva emitida no cambia en vivo sin aplicación explícita. No usar imágenes de ejemplo como si fueran logo oficial. Conservar transparencia, escala y encuadre de fotografía.

### PRE — aceptación

A-PRE-01: PDF de 20+ páginas, miniaturas reales, ir a 7, preparar y emitir. A-PRE-02: PageDown/Up en seguimiento, luego desactivar: Programa no cambia. A-PRE-03: cambiar módulo o editar campo de texto: atajos no saltan páginas. A-PRE-04: conectar HDMI mientras página local está en ensayo: no emisión automática. A-PRE-05: PPTX con animaciones, declarar soporte real y advertir pérdidas; original intacto. A-PRE-06: crear diapositiva editable, guardar, reabrir y añadir a orden de culto.

## 10. Captura de ventanas (CAP)

Este módulo existía en la navegación histórica y amplía la especificación del documento 01. Es útil para aplicaciones externas y presentaciones reales; no sustituye Biblia o Himnario por capturas. Su implementación se integra en la fase de presentaciones, únicamente si el motor permite una captura estable y segura.

### CAP-01. Selección de fuente

Enumerar ventanas/pantallas disponibles mediante API de captura autorizada del sistema. Mostrar título de ventana/aplicación y miniatura real cuando disponible. Permitir elegir una fuente deliberadamente; no capturar toda la pantalla por defecto ni acceder silenciosamente a ventanas privadas. Evitar capturar salida de la propia aplicación creando efecto espejo infinito; bloquear o advertir captura de la consola/Programa. Solicitar permisos reales cuando corresponda. Indicar captura activa y qué fuente está seleccionada. No transmitir a servidores externos.

### CAP-02. Preparar y enviar

Elegir ventana inicia captura privada en Vista previa. Proyectar envía stream a destinos marcados. La captura sigue una sola fuente real, no capturas estáticas presentadas como directo. Mostrar estado de señal, ventana cerrada, minimizada, sin permiso o cambio de tamaño. Opción ocultar puntero solo si API la soporta; no prometer captura de contenido protegido. Cambiar módulo puede ocultar preview local, pero no cortar stream emitido mientras se mantiene su fuente. Detener captura es orden explícita; retira únicamente la captura de sus destinos, según política visible, sin afectar otro medio ni audio de otra salida. Audio de captura se controla por ruta principal y solo se habilita si probado; captura silenciosa por defecto.

### CAP — aceptación

A-CAP-01: elegir una ventana, verificar previa privada; enviar a A. A-CAP-02: cambiar a Biblia mientras A conserva captura, B permanece independiente. A-CAP-03: cerrar ventana capturada, mostrar señal perdida, no congelamiento ni falso directo. A-CAP-04: detener captura y comprobar que otros destinos y Solo audio siguen intactos. A-CAP-05: rechazo de permisos y prevención de captura recursiva.

## 11. Fondos, diseños y plantillas (FON)

### FON-01. Biblioteca de fondos

Vincular fondos de imagen y video, crear color sólido y gradiente si compositor real lo soporta. Miniaturas reales, filtro por tipo, búsqueda, favoritos opcionales. No copiar archivos innecesariamente. Vista previa de fondo no altera Programa hasta publicar. Fondo de video con loop y mute por defecto; si se reemplaza texto sobre el mismo fondo, conservar reloj de fondo. Alinear, contener/cubrir, recortar de forma no destructiva, elegir color de franjas y área segura. Logos originales PNG/SVG compatible, escala, opacidad, posición, relación de aspecto. No redibujar ni recolorear emblemas oficiales.

### FON-02. Capas y plantilla

Composición ordenada: fondo → medios/placa → texto → foto/logo/overlay según plantilla. Negro de salida es efecto superior reversible, no elimina capas. Editor permite añadir, seleccionar, mover, escalar, reordenar, ocultar y eliminar una capa de borrador. Operaciones de borrador no afectan Programa; publicar/aplicar explícito. Guardar plantilla con ID, nombre, relación de aspecto, configuración de capas y referencias locales, no un video renderizado obligatorio. Duplicar plantilla antes de editar base oficial. Presets por Biblia, temas, aspirantes, fondos de culto y bienvenida. Al aplicar plantilla a recurso nuevo, conservar sus datos (nombre, verso, foto); no conservar texto de persona anterior. Evitar desbordamiento de textos largos, mostrar aviso y ajuste.

### FON — aceptación

A-FON-01: fondo de imagen + texto + logo, modificar previa con otra composición pública. A-FON-02: guardar plantilla y reutilizar en Biblia y aspirante, mantener foto/verso correctos. A-FON-03: fondo de video silenciado, avanzar texto sin reiniciar fondo. A-FON-04: logo/negro/limpiar texto sobre destino A, B intacto. A-FON-05: fondo faltante y cambio de resolución, mantener proporciones y avisar.

## 12. Emblemas e ideales JA (IDE)

### IDE-01. Módulo y catálogo

Panel independiente en el menú, compatible con filtros por México, Biblia/voto a la Biblia, JA y Líderes Juveniles, Guías Mayores, Conquistadores, Aventureros, Audio ceremonial y otros recursos añadidos. La versión histórica de esta fase emplea seis categorías principales; se puede filtrar Voto a la Biblia dentro de JA/LJ o mediante filtro temático adicional. No exigir un archivo de cada tipo para todos los clubes. Los emblemas, ideales, banderas, logos, nombres de clases, insignias y recursos se vinculan a partir de archivos reales; nunca crear diseños sustitutos y llamarlos oficiales.

Usar IDs estables y las rutas exactas del inventario original, listadas abajo. Los 22 archivos son referencias esperadas, no 22 archivos instalados por defecto. Los cinco pendientes iniciales no deben aparecer como disponibles. Además, permitir archivos extras encontrados en la raíz; no insertar automáticamente extras como actos oficiales.

| ID | Categoría | Ruta relativa exacta |
|---|---|---|
| av.voto | Aventureros | AVENTUREROS/voto aventureros.png |
| av.ley | Aventureros | AVENTUREROS/ley de aventureros.png |
| av.himno | Aventureros | AVENTUREROS/Aventureros.mp4 |
| mx.juramento | México | BANDERA MEXICANA/juramento.png |
| mx.dios | México | BANDERA MEXICANA/Dios guarde a Mexico.mp4 |
| mx.himno | México | BANDERA MEXICANA/Himno Nacional Mexicano.mp4 |
| co.voto | Conquistadores | CONQUISTADORES/Voto del conquistador_1.png |
| co.ley | Conquistadores | CONQUISTADORES/Ley del Conquistador.png |
| co.himno | Conquistadores | CONQUISTADORES/Conquistadores.mp4 |
| gm.voto | Guías Mayores | GUIAS MAYORES/voto guias.png |
| gm.blanco | Guías Mayores | GUIAS MAYORES/blanco guias.png |
| gm.lema | Guías Mayores | GUIAS MAYORES/lema GUias.png |
| gm.himno | Guías Mayores | GUIAS MAYORES/Guias Mayores.mp4 |
| ja.voto | JA/LJ | JA/Voto JA.jpg |
| ja.blanco | JA/LJ | JA/Blanco.jpg |
| ja.lema | JA/LJ | JA/Lema.jpg |
| ja.mision | JA/LJ | JA/Mision.jpg |
| ja.biblia | JA/LJ | JA/Voto a la Biblia.jpg |
| ja.himno | JA/LJ | JA/Quiero ser un JA fiel.mp4 |
| audio.banderas | Audio ceremonial | Entrada de banderas del MJ (para ceremonias).mp3 |
| audio.oficiales | Audio ceremonial | Entrada oficiales y aspirantes.m4a |
| audio.previa | Audio ceremonial | Musica previa.wav |

Pendientes iniciales sin archivo: `mx.marcha` (instrumental de entrada de México), `mx.toque` (Toque de Bandera), `biblia.marcha` (instrumental de entrada Biblia), `ja.legion` (Legión de Honor), `ja.cada` (En cada Iglesia un Club). No asumir que Dios guarde a México MP4 es instrumental, ni que Quiero ser un JA fiel es himno oficial por nombre. Otros pendientes opcionales: logos, insignias, clases, fondo investidura/salida, cantos tema, archivos suministrados después. Mantener alias de IDs si documentos históricos usan variantes (`ja.canto_fiel`, `mx.marcha_interior`, `ja.cada_iglesia`) para evitar referencias rotas; un solo recurso canónico por ID, migraciones registradas.

### IDE-02. Vinculación y controles

| Control | Resultado |
|---|---|
| Vincular carpeta | Abrir raíz que contiene subcarpetas; escanear y resolver cada ID por ruta relativa. |
| Cambiar carpeta | Previsualizar coincidencias nuevas y faltantes; preservar mapeos manuales válidos, informar conflictos. |
| Actualizar | Verificar archivos existentes, formatos, cambios y extras; conservar IDs. |
| Filtrar club | Mostrar únicamente recursos de ese ministerio. |
| Buscar | Nombre, tipo/ideal, carpeta, búsqueda sin tildes/mayúsculas. |
| Vincular faltante | Seleccionar archivo específico autorizado para ID; validar tipo y acceso. |
| Cambiar mapeo | Reemplazar referencia, no archivo original. |
| Restaurar ruta | Quitar override manual y volver a resolver inventario. |
| Desvincular | Confirmar alcance de raíz/mapeos; no borrar medios. |
| Preparar | Clic/tarjeta carga archivo real en Vista previa, sin alterar Programa/audio. |
| Proyectar | Usa Quick Play/Cortar o botón común, con destinos explícitos. |
| Solo audio | Pista/marcha o audio de video local; mantiene visuales. |
| Añadir a programa | Referencia ID y tipo, no copia ni emisión. |

Tarjetas muestran nombre legible, club, miniatura real cuando existe y estado: disponible, pendiente, incompatible, no accesible o cargando. Contador: disponibles del catálogo de 27 referencias y extras aparte, por ejemplo 22/27 solo si realmente se verificaron 22 medios. No hardcodear ese número como éxito. Para recursos faltantes, se permite texto cotejado del manual con referencia de página y etiqueta de plantilla textual, nunca generar imagen oficial falsa. Mostrar recurso faltante y acción; no activar Proyectar. Si la carpeta es inaccesible, no declarar que el usuario no tiene archivos; mostrar error.

### IDE — aceptación

A-IDE-01: vincular los 22 archivos de inventario reales, comprobar mapeo y 5 referencias pendientes; filtros por club. A-IDE-02: mapear marcha pendiente manual y actualizar, mantener ID. A-IDE-03: preparar voto y proyectar solo a A, B intacto; himno y marcha con audio correcto. A-IDE-04: con laptop sola, preparar y ensayar en Programa local de la versión experimental. A-IDE-05: quitar temporalmente archivo de prueba, actualizar, estado pendiente; relocalizar. A-IDE-06: reiniciar app, mapeos persistentes; desvincular, originales intactos. A-IDE-07: añadir extra, no convertirlo en paso obligatorio de Honores.

## 13. Honores a banderas (HON)

### HON-01. Asistente de preparación

Antes de generar secuencia, pedir: dentro/fuera de iglesia, tipo de acto (honores independientes, apertura, pañoletas, investidura u otro), clubes presentes, participación LJ/GM, variante autorizada de entrada de México y recurso de marcha. Cargar plantilla versionada del manual UMSE 2026, pp. 31–37 y p. 27 para investidura. Mostrar advertencia de discrepancias, no resolverlas por intuición. Si un acto no aplica, permitir excluir club ausente respetando orden relativo de presentes. Confirmar protocolo local cuando el manual no fije detalle. No ejecutar al seleccionar plantilla.

### HON-02. Secuencia base y dependencias

México → Biblia → banderas del Ministerio Juvenil (JA, Guías Mayores, Conquistadores, Aventureros) → oración según programa. El manual pp. 34–35 describe entrada conjunta de banderas del MJ en ese orden y recitación de ideales por separado, con condición de presencia de todas o más de dos; para menos, permitir elección responsable sin inventar obligación. Notas de saludo y movimientos son privadas. En cada bloque:

| Bloque | Recursos / subpasos |
|---|---|
| Entrada México | Marcha instrumental según lugar y variante autorizada. |
| México | Juramento y canto según protocolo confirmado. |
| Entrada Biblia | Instrumental de marcha, nota privada de saludo. |
| Biblia | Voto a la Biblia (`ja.biblia`). |
| Entrada MJ | `audio.banderas` y orden de JA a Aventureros. |
| JA | Voto, Blanco, Lema; Legión de Honor en actividades de LJ, ubicación exacta configurable. |
| Guías Mayores | Legión de Honor solo en investiduras, Himno de GM. Voto/blanco/lema de biblioteca no se insertan automáticamente como honores obligatorios. |
| Conquistadores | Voto, Ley, Himno. |
| Aventureros | Voto, Ley, Himno. |
| Cierre | Oración/indicación de sentarse conforme al programa aplicable. |

Diferencia del manual: p. 34 entrada de México dentro de iglesia con «Dios guarde a México» instrumental; fuera, Toque de Bandera. Canto dentro: Dios guarde a México; fuera: Himno Nacional Mexicano. P. 27 investidura menciona Toque de Bandera de entrada y p. 30 de salida; además describe canto/juramento en formulación distinta al desglose general. Mostrar referencias y confirmar variante/orden con responsable antes del acto. No reemplazar marcha instrumental por un MP4 vocal automáticamente. Legión de Honor LJ y GM son reglas separadas; si coinciden, confirmar coordinación y no duplicar u omitir sin decisión. Consultar texto exacto y notas en PDF, no modernizar ideales.

### HON-03. Ejecución guiada

El panel muestra secuencia expandible, paso actual, siguiente, recursos asignados, pendientes, estado y notas privadas. Seleccionar paso prepara imagen, video, audio o texto fiel autorizado; pasos sin visual no limpian Programa. Proyectar/ejecutar es acción explícita. Anterior/Siguiente recorren subpasos en orden y preparan; no emiten por tiempo. Ofrecer repetir, marcar realizado y omitir con razón; no confundir marcado con proyección real. La marcha puede sonar como Solo audio mientras se muestra fondo/imagen; al pasar a ideal siguiente, no detenerla implícitamente: paso Stop marcha o política previamente definida. Cada recurso faltante bloquea solo esa acción, permitir vincular o alternativa aprobada. Avisar antes del inicio; no inventar archivos. Salida de banderas conforme a plantilla del evento.

### HON — aceptación

A-HON-01: generar dentro/fuera y comprobar marcha/canto según variante. A-HON-02: LJ actividad no investidura y GM sin investidura, verificar Legión; investidura con ambos y coordinación confirmada. A-HON-03: simular marcha ausente, vincular, sin sustituir por canto vocal. A-HON-04: recorrer orden manual, notas privadas y música independiente; ningún salto por minutos. A-HON-05: añadir honores anidados a ceremonia de 20 min sin sumar tiempos de subpasos dos veces.

## 14. Ceremonias (CER)

### CER-01. Plantillas y eventos

Catálogo inicial basado en el manual UMSE 2026: Apertura de Clubes; Imposición de Pañoletas; Día Mundial del Aventurero (Escuela Sabática/Culto Divino); Día Mundial del Conquistador (dos opciones); Investidura; Honores independiente como bloque reutilizable. Son cinco tipos ceremoniales con variantes, no ocho ceremonias distintas. El anexo A del maestro 01 contiene tablas de tiempos y orden; consultar directamente PDF antes de codificar. Plantillas originales inmutables versionadas, duplicar para evento editable.

Crear evento: nombre, tipo, fecha opcional, iglesia/distrito opcional, clubes presentes, responsable, contexto dentro/fuera, selección de recursos, duración estimada y notas. Vista de editor con bloques y subbloques. Botones Añadir, Eliminar, Duplicar, Subir/Bajar, arrastrar, cambiar duración, asignar recurso, añadir nota, vincular Honores, añadir aspirantes. Editar copia no altera original. Guardar proyecto/duplicar, recuperar tras reinicio. Preflight valida disponibilidad de archivos, biblias, fotos, marchas, variantes, orden y destinos; lista pendientes concretos. No impedir otros módulos por faltar un recurso.

### CER-02. Particularidades de cada ceremonia

- **Apertura (pp. 6–10):** oración/cantos, entrada oficiales/clubes, honores, bienvenida, video, especiales, lectura bíblica, mensaje, cordón de mando, declaratoria, velas, oración, directivas y cierre, conforme tabla exacta. En velas: Espíritu Santo, LJ, GM, Conquistadores, Aventureros según manual; recursos de clases y notas. Se entrega pin de iniciación/bordado JA cuando aplica, no pañoleta. No automatizar actos físicos.
- **Imposición de Pañoletas (pp. 11–15):** secuencia y tiempos según manual; orden LJ→GM→Conquistadores→Aventureros, voto antes de colocar pañoleta, música, nombres/fotos y notas de saludo. No entregar pin de iniciación en este bloque. Diferencia de duración impresa y suma: mostrar 109 y 111 min según maestro 01, revisar fila adicional de 3 min p. 12; no inventar corrección.
- **Día Mundial del Aventurero (pp. 16–19):** dos variantes; Escuela Sabática con guion y lectura Juan 14:2 en programa sugerido, Culto Divino con orden p. 19. No mezclar temas del manual como un solo lema nuevo ni inventar tiempos. Notas referencian guion original y actos opcionales.
- **Día Mundial del Conquistador (pp. 20–21):** dos opciones distintas de Culto Divino. En opción 2 no insertar otra secuencia de ideales duplicada por automatismo. Honores nacionales y demás actos según confirmación local. No asignar duración que el manual no proporcione.
- **Investidura (pp. 22–30):** programa con cantos, entradas, honores, videos de clubes, mensaje, certificación humana, investidura por grupo, encomienda/desafío, reconocimientos y cierre. Mostrar total impreso 138 min y suma de tabla 143 min (maestro 01; cotejar), video Conquistadores 1 min asignado y nota máximo 3 min, discrepancias de clase agrupada. No incluir pañoletas como acto de investidura. El programa no certifica requisitos; muestra notas y contenido autorizado. Barra de buena conducta solo Conquistadores, estrellas de servicio en reconocimiento posterior; no mezclar con entrega de botón de clase.

Para todos los modelos: mantener referencia de página por bloque; conservar texto normativo, no inventar votos ni consignas. La app permite adaptar orden de copia cuando responsable local lo autorice, registra variante. Las duraciones son orientativas. Si se incluye bloque Honores de 20 min con 15 subpasos, esos subpasos no incrementan automáticamente otros 20 min.

### CER-03. Modo operación

Entrar a «Ejecutar programa» muestra orden, tiempo estimado, bloque seleccionado, bloque realizado, siguiente, notas y estado de recursos. Distinguir preparar bloque de emitir; un acto físico no necesita archivo para marcar realizado. No proyectar notas privadas, nombres de responsables o instrucciones de saludo salvo composición deliberada. Al seleccionar bloque de audio, preparar pista y botón reproducir explícito; al pasar siguiente no reiniciar música de fondo que debe continuar. Permitir saltar/repetir, reordenar solo con confirmación durante evento, regresar a libre sin destruir programa. No usar duración como cronómetro que dispara avance. Si hay cronómetro, es informativo, empieza/pausa con orden humana. Guardado automático del progreso local; al reabrir tras cierre inesperado, recuperar selección y notas sin autoemisión. Opción exportar orden imprimible y recursos pendientes.

### CER — aceptación

A-CER-01: duplicar cada plantilla, cotejar orden y referencias con PDF. A-CER-02: cambiar duración en copia y revisar sumas; no mutar original ni doble conteo. A-CER-03: programa de investidura con música, Biblia, honores, videos y aspirantes; siguiente manual, notas privadas, audio continuo. A-CER-04: falta un video, mostrar pendiente y permitir omitir con registro, no sustituir. A-CER-05: guardar, duplicar y reabrir evento, sin emisión automática. A-CER-06: confirmar variantes y grupos presentes, reglas de pañoletas/insignias y reconocimientos.

## 15. Aspirantes, investiduras y reconocimientos (ASP)

### ASP-01. Registro local y datos mínimos

Formulario para nombre completo, foto, ministerio/club, clase (si corresponde), tipo de acto (investidura, pañoleta, reconocimiento), iglesia/distrito opcional, insignia/barra de avanzado cuando corresponda, notas privadas y orden de llamado. ID estable por persona y registro de acto (una persona puede participar en actos distintos). No pedir datos innecesarios, domicilio, expediente, conducta, bautismo, salud, teléfono o información sensible de menores. Consentimiento para proyección de foto. Guardar localmente; no compartir automáticamente, no subir a nube/GitHub. Exportar fotos solo con autorización y advertencia de privacidad.

| Control | Resultado |
|---|---|
| Añadir aspirante | Formulario con validación de nombre, club, clase según acto; foto opcional marcada pendiente. |
| Elegir foto | Selector local y previa; no deformar ni editar cara. |
| Encuadrar | Posicionar/zoom de foto dentro de marco, no destruir original; conservar proporción. |
| Editar | Modifica registro seleccionado, no tarjeta al aire sin publicar. |
| Eliminar | Confirmar quitar registro/referencias, no borrar archivo original de foto. |
| Duplicar / importar | Detectar posibles duplicados; confirmar; CSV/XLSX posterior con mapeo de columnas y vista previa. |
| Filtrar | Club, clase, acto, búsqueda por nombre. |
| Ordenar | Orden protocolario y ajuste manual autorizado dentro del grupo; persistir por evento. |
| Vincular emblema | Logo/clase real autorizada del catálogo, no redibujada. |
| Añadir al programa | Genera referencias ordenadas de tarjetas, no videos copiados. |

### ASP-02. Orden ceremonial y tarjetas

Investidura: LJ, GM, Conquistadores de menor a mayor (Amigo, Compañero, Explorador, Orientador, Viajero, Guía), Aventureros de menor a mayor (Corderitos, Aves, Abejitas, Rayitos de Sol, Constructores, Manos Ayudadoras según nombres del manual en apertura; permitir denominación oficial local verificada), clases agrupadas en ubicación confirmada por discrepancia pp. 24/29. No decidir elegibilidad por software. Reconocimientos posteriores separados. En imposición de pañoletas, preparar orden específico LJ→GM→CO→AV. En investidura no se coloca pañoleta; insignia de clase y barra avanzado cuando corresponde.

Tarjetas de presentación 16:9 (o aspecto del destino sin deformación), foto real vertical u horizontal con encuadre, nombre grande y legible, ministerio/clase, logo oficial y fondo editable. Nombre largo ajusta tamaño sin cortarse; ausencia de foto permite plantilla de texto claramente prevista. No llenar con foto de otra persona. Previa muestra tarjeta exacta. Plantillas por club y opción de grupo solo si responsable lo elige, cada nombre visible. Guardar plantilla y ajustes, no generar un video por aspirante. Si se exporta imagen, usar ruta elegida y copia separada.

### ASP-03. Presentación durante investidura

Panel con lista ordenada, foto/nombre actual preparado, foto/nombre en Programa, anterior/siguiente, Proyectar y Marcar presentado. El operador puede buscar persona sin emitir. Seleccionar siguiente prepara; no publicar por selección. Opción de seguimiento de presentación explícitamente activada para avanzar tarjetas al pulsar flecha/botón, nunca por tiempo. Desactivar para modo privado. Si cambia grupo/destino, pedir confirmación de seguimiento. Música de fondo continúa por Solo audio al cambiar personas; no reiniciar cada foto. No mostrar notas privadas ni estado de certificación personal. Registrar llamado/presentación como estado operativo, no certificado oficial. No avanzar solo porque un timer o pista termine. Permitir corregir nombre en previa sin sustituir tarjeta ya al aire.

### ASP — aceptación

A-ASP-01: tres registros de clubes diferentes, fotos verticales, nombres largos y ausencia de foto; diseño legible, sin deformación. A-ASP-02: ordenar por clase y reordenar dentro de grupo; guardar/reabrir. A-ASP-03: emitir persona A, seleccionar B, A intacta; avanzar explícito. A-ASP-04: música sigue continua mientras pasan cinco personas. A-ASP-05: añadir al programa de investidura y reconocimiento separado, no duplicar personas. A-ASP-06: desvincular foto/registro sin borrar archivo; exportación local con control de privacidad.

## 16. Organizador de programas de iglesia (PRG)

### PRG-01. Proyectos y orden de culto

Crear programas desde plantilla o vacío: Escuela Sabática, Culto Divino, Sociedad de Jóvenes, semana de oración, evento personalizado, ceremonia. Nombre, fecha, tipo, responsable, notas y estado. Ejemplo de programa normal: música previa → bienvenida → himno 001 → oración → lectura Rut 2:1 → especial MP4 → sermón PDF → canto final → despedida. No exigir clubes para culto ordinario. El usuario puede guardar varios programas, duplicar, abrir, renombrar, archivar/eliminar con confirmación, exportar/importar. No iniciar una sesión física al abrir un proyecto.

Cada paso (`Cue`) tiene ID estable, título, tipo (acto físico/nota, Biblia, himno, video, audio, imagen, presentación/página, diseño, emblema, honores, aspirante, subprograma, acción explícita de audio), referencia del recurso, duración orientativa, responsable opcional, notas privadas, política de destino y estado. Referencias de Biblia incluyen traducción y rango, de presentación documento/página, de himno colección e ID/path, de aspirante ID del acto y plantilla. Guardar estilo si se solicita. No almacenar copias de todo el himnario por programa.

### PRG-02. Preparación y operación

| Control | Acción |
|---|---|
| Añadir desde módulo | Crear paso de recurso seleccionado sin emitir ni iniciar reproducción. |
| Añadir manual | Paso de acto físico/texto/nota/tiempo; elegir recurso opcional. |
| Reordenar | Flechas/arrastre de ID de paso, conservar subbloques y referencias. |
| Editar | Cambiar título, notas, duración, recurso y política; no cambia Programa al aire. |
| Validar programa | Informe de recursos faltantes, rutas, versiones bíblicas, fotos, destinos y variantes. |
| Preparar paso | Carga previa real según tipo; notas privadas, acto sin medio no publica. |
| Proyectar/ejecutar | Orden explícita al destino validado o acción de audio; confirma resultado. |
| Anterior/Siguiente | Selecciona/prepara otro paso; manual por defecto. |
| Marcar realizado | Estado de operador; no implica emisión, reproducción o certificación. |
| Saltar/Repetir | Acción consciente con registro; no reordena plantilla original. |
| Pausar cronómetro | Solo medición informativa, no afecta sesiones de medios salvo control separado. |
| Guardar/duplicar | Persistencia confirmada; nuevo ID si duplicado. |

Panel lateral persistente alterna lista musical y orden de culto. Muestra paso preparado, ejecutado, siguiente, pendientes, duración total estimada y tiempo transcurrido si iniciado. Notas del operador separadas de la salida pública. Un paso puede mantener música de fondo del anterior; audio inicia/detiene mediante acciones explícitas. Se permite proyección libre sin perder posición del programa. Al volver, recuperar borrador del siguiente paso bajo control, no sustituir programa al aire. Los subprogramas son grupos expandidos de pasos con resumen; evitar ciclos de referencias. Si un himno acaba, no avanzar programa automáticamente por evento EOF salvo futura política autorizada distinta; predeterminado manual.

### PRG — aceptación

A-PRG-01: crear programa mixto con 8 pasos, Biblia/himno/video/nota/presentación, reordenar y guardar. A-PRG-02: preparar paso de nota, imagen pública intacta; emitir otro solo con botón. A-PRG-03: música previa→bienvenida→lectura con audio persistente hasta Stop. A-PRG-04: incorporar Honores como bloque, tiempo no duplicado. A-PRG-05: recurso faltante, relocalizar y volver a validar. A-PRG-06: recuperar tras reinicio y reanudar manualmente, sin publicación involuntaria. A-PRG-07: alternar lista musical y programa, índices y controles independientes.

## 17. Manual de ceremonias (MAN)

### MAN-01. Consulta integrada

Vincular PDF original de 38 páginas (UMSE 2026). Mostrar índice/navegación por páginas, marcadores de Apertura, Pañoletas, Días Mundiales, Investidura y Honores. Abrir en visor privado integrado o sistema, buscar texto si PDF lo permite, zoom y referencia exacta de página impresa/PDF. Cada paso ceremonial tiene enlace «Ver manual p. X». Abrir manual no proyecta al público, no pausa audio ni cambia Programa. Si falta PDF, indicar ruta y solicitar vincular original; no generar un manual nuevo inventado. Exportar/consultar notas y checklist local sin alterar PDF.

### MAN-02. Uso normativo

Registrar edición, fuente, páginas y discrepancias. No transcribir ni corregir automáticamente ideales por IA. Las plantillas son modelos de software basados en manual, no producto avalado por UMSE; mantener distinción. No publicar notas del PDF como diapositivas automáticamente. Si usuario aporta una edición nueva, conservar versión anterior para eventos guardados y revisar migración con responsable. Nunca asumir que el nombre del archivo garantiza autenticidad o contenido.

### MAN — aceptación

A-MAN-01: desde Honores abrir p. 34, ver texto real, volver al mismo paso. A-MAN-02: desde Investidura abrir pp. 27–30, consultar sin alterar salida. A-MAN-03: mover PDF, mostrar pendiente y relocalizar sin perder referencias. A-MAN-04: abrir manual mientras suena música, sin interferencia.

## 18. Configuración, diagnóstico y persistencia (CFG)

### CFG-01. Pestañas de configuración

| Pestaña | Ajustes funcionales |
|---|---|
| Pantallas | Detectar, identificar, asignar, principal JA, auxiliares, operador, aspecto, abrir/ocultar, perfiles. |
| Audio | Dispositivo real, volumen por ruta, mute, política Solo audio y restauración, prueba de sonido explícita. |
| Bibliotecas | Raíces por Himnario/Cantos/Multimedia/Emblemas/fondos, selección directa, estado, actualizar, desvincular. |
| Biblias | Versiones instaladas, importación autorizada, licencia, integridad, preferida, eliminar vínculo. |
| Reproducción | Autoplay de previa silenciada, fin de himno, bucle, transición probada, política de autoavance. |
| Marca y diseños | Logos locales, aspecto, plantillas, colores de interfaz, escala de UI, fuente. |
| Atajos | Editar combinaciones sin duplicarlas, detectar conflictos y restaurar defaults. |
| Datos y respaldo | Exportación/importación, rutas, tamaño, caché, copia de seguridad, recuperación. |
| Diagnóstico | Versión/commit, errores recientes, monitores, dispositivos, rutas, formatos, pruebas reales. |

Cada ajuste indica si efecto inmediato es privado, preferencia futura o cambio de Programa que requiere confirmación. Ejemplo: cambiar tema UI no cambia pantalla pública; cambiar dispositivo audio público sí afecta sonido, avisar. Guardar confirma escritura real, si falla mantener cambios no guardados con aviso. Cancelar revierte solo cambios de borrador de configuración, no limpia sesión. Restablecer por ámbito: apariencia, atajos, reproducción, vínculos, pantallas. No botón global destructivo sin confirmación. No modificar OneDrive, drivers, permisos o configuración de Windows sin autorización.

### CFG-02. Diagnóstico de archivos y pantallas

Para cada biblioteca, mostrar raíz elegida/resuelta, accesible, último escaneo, cantidad de carpetas/archivos enumerados, compatibles e incompatibles por extensión, errores de lectura, límites si existen, ejemplos de rutas problemáticas y acción (actualizar, elegir archivos, relocalizar). No confundir cero detectado con cero existente. Para monitores: lista física real, perfiles asignados, estado de conexión, resolución, rol y último resultado de detección. Para audio: dispositivo, sesión, mute, volumen, ruta y errores reales (no medidor simulado). Botón Copiar diagnóstico local con opción de ocultar nombres/rutas sensibles. No transmitir logs automáticamente. Prueba de imagen/sonido solo por orden explícita y destino indicado; nunca tocar un culto activo sin advertencia.

### CFG-03. Almacenamiento y seguridad de datos

Guardar configuración, catálogos, programas, plantillas y referencias por esquema versionado, de forma atómica/transaccional, con respaldo antes de migrar. El experimental usa directorio y appId exclusivos. Separar caché de miniaturas/render y originales. Borrar caché elimina solo derivados regenerables. Exportar datos locales con versión y lista de referencias; opción de incluir archivos seleccionados con tamaño y advertencia de privacidad. Importar muestra vista previa y conflictos; no sobrescribir automáticamente. Si medio se mueve, relocalizar y actualizar referencias por ID. No guardar secretos en repositorio; no empaquetar contenido personal o protegido. En Electron, renderer sin Node arbitrario, IPC autorizado, contextIsolation, protocolos/rutas seguras; no desactivar seguridad para resolver errores. Si se usa otro motor, aplicar equivalentes.

### CFG — aceptación

A-CFG-01: guardar preferencias, reiniciar y conservar configuración; no autoemitir. A-CFG-02: carpeta real con redirección Windows, cero resultados/errores, diagnóstico y selección directa. A-CFG-03: exportar/importar y migrar, conflicto visible, archivos originales intactos. A-CFG-04: restablecer tema/atajos sin borrar himnario o programa. A-CFG-05: desconectar dispositivo/monitor, diagnóstico verdadero, recuperación segura. A-CFG-06: prueba de instalación aislada respecto a JA Proyecciones histórico.

## 19. Reglas de integración entre módulos: escenarios que NO pueden fallar

Estas pruebas reproducen la operación real; no sustituir por pruebas que solo busquen nombres de funciones en código.

| ID | Escenario | Invariante |
|---|---|---|
| X01 | Biblia en A, música MP3 independiente, preparar himno en previa | Texto y música no cambian por preparar. |
| X02 | Biblia A, video B, avance de versículos | B no se reinicia; audio principal según ruta. |
| X03 | Himno A en 00:30, enviar mismo a B | B sigue reloj de A; A no vuelve a 0. |
| X04 | Preparar otra traducción y pulsar flechas con búsqueda enfocada | No emisión inesperada. |
| X05 | Negro en A, seguir video, quitar Negro | Recupera contenido vigente; B y audio no alterados. |
| X06 | Logo en A, limpiar texto | Logo/fondo según política conservados, sin limpiar B. |
| X07 | Solo audio durante aspirantes | Música sigue al cambiar fotos. |
| X08 | Lista automática autorizada a A, se desconecta A | No enviar a B ni laptop; suspender autorización. |
| X09 | Conectar HDMI con Biblia local preparada | Ninguna emisión pública sin orden nueva. |
| X10 | Cambiar modo de módulo mientras se carga un recurso | Resultados anteriores no sobrescriben previa vigente. |
| X11 | Dispositivo de audio cambia y secundaria conecta/desconecta | Ruta principal estable o error/fallback explícito. |
| X12 | Proyectar imagen sobre pasaje bíblico de A | Retira texto residual solo en A. |
| X13 | Entradas oficiales, honores y ceremonia en programa | Orden manual y notas privadas, tiempo no duplicado. |
| X14 | Eliminar vínculo de raíz con archivos en disco | Ningún archivo original eliminado. |
| X15 | Cerrar y abrir tras una sesión | Preferencias y borradores recuperables; nunca salida automática. |
| X16 | PDF o captura en B, cambiar Biblia A | B se mantiene real y no se sustituye. |
| X17 | Usuario pulsa rápidamente Proyectar, Siguiente y Stop | IDs/revisiones cancelan operaciones obsoletas; no duplicación. |
| X18 | Ensayo completo de 45–60 min con HDMI y Spacedesk | Sin S0/S1 bloqueantes, sin degradación que impida operar. |

## 20. Plan de implementación y matriz de controles

Mantener fases P0–P8 del maestro 01. CAP se integra en P5 junto a Presentaciones, después de núcleo/multipantalla. No adelantar ceremonias sobre base inestable. P0 arquitectura y diseño; P1 consola y Programa local; P2 multipantalla/audio; P3 Biblia; P4 Himnario/Multimedia; P5 listas, YouTube, presentaciones, captura y fondos; P6 Emblemas/Honores; P7 ceremonias/aspirantes/programas; P8 regresión y entrega. Dentro de P5–P7, dividir en lotes verificables sin declarar fase cerrada si faltan requisitos.

Crear `docs/MATRIZ_CONTROLES.md` y mantener fila por cada control visible y cada atajo real del producto. No basta con la tabla de este documento; la matriz debe reflejar la UI compilada. Campos mínimos:

```text
ID requisito | módulo | control visible | acción | datos/estado que modifica |
condición habilitado | destino afectado | confirmación/error | prueba | resultado |
commit | validación física | incidencia | próximo paso
```

Ejemplo de trazabilidad:

| Requisito | Control | Estado afectado | Prueba |
|---|---|---|---|
| BIB-05 | Elegir imagen de fondo | Solo borrador + estilo local/destino | A-BIB-02/03 |
| BIB-06 | Siguiente | Borrador; Programa solo con seguimiento autorizado | A-BIB-01/04/05 |
| OUT-02 | Inspeccionar B | Monitor supervisado, NO grupo marcado | A-OUT-06 |
| LST-04 | Autoemisión | Autorización de lista + conjunto destino | A-LST-04/05 |
| IDE-02 | Desvincular | Referencias del catálogo, NO archivos | A-IDE-06 |
| PRG-02 | Marcar realizado | Estado operativo de paso, NO Programa | A-PRG-02 |

Para cada fase, primero implementar datos y lógica real, después controles, después pruebas de integración y UI, compilación, aceptación física. No reemplazar lógica con una maqueta visual. Hacer pruebas con archivos temporales reales y fixtures cuya naturaleza de prueba esté clara; no distribuir fixtures como biblioteca del usuario. Las pruebas unitarias validan estado y reglas; las E2E ejercitan botones reales, transportes y rutas; la prueba física confirma salida visible y sonido. Mantener regresiones de módulos previamente aprobados. Si no se dispone de hardware, registrar «pendiente de validación física», no simular resultado. Mantener fases sin cambiar alcance por iniciativa del agente.

## 21. Entrega y criterios de cierre

Cada incremento entrega código, versión/commit, lista de cambios, instrucciones de prueba, resultados reales y registro de limitaciones. Compilar EXE Windows x64 aislado, verificar existencia, tamaño, hash SHA-256 y manifiesto de build; si falla, informar error exacto y corregir sin desactivar pruebas. No anunciar descarga inexistente. Instalador no exige Node al usuario final. Mantener última versión conocida funcional como respaldo y evitar sobrescribir datos de la anterior. Registrar pendientes S0/S1/S2, incidentes, pasos para reproducir y evidencias. Cerrar solo requisitos comprobados. Toda decisión técnica no autorizada explícitamente se documenta como propuesta y no se presenta como preferencia del usuario.

### 21.1 Contexto histórico que se debe conservar, sin alterar repositorios

- Consola previa JA Proyecciones (Gemini + FreeShow) y JA Studio son referencias de comportamiento, no proyectos que Antigravity deba modificar. Rama histórica de integración: `development/ja-integracion-ceremonias-2026-12-04` en `IsaacMPP/Nuevo_prototipo`.
- Corrección histórica Biblia local: commit `e88066a9` (compilación exitosa y usuario confirma funcionamiento básico); no equivale a aceptación de todas las pruebas de Biblia.
- Operador confirmó funcionamiento del Himnario antes de autorizar Emblemas; no equivale a haber aprobado toda la matriz física de multipantalla/listas.
- Emblemas: commit `b4bb4b5a` incorporó biblioteca de 22 recursos y cinco pendientes; al último reporte, CI/validación física todavía no confirmadas. No afirmar aprobado en versión experimental.
- Fuentes de alcance: maestro 01 (4 dic 2026), manual UMSE 2026 y `inventario.txt` adjuntos. La captura de interfaz histórica y la referencia visual son ilustrativas de composición, no fuentes de datos ni pruebas de todas las funciones.
- La extensión de Programa local a todos los medios, los controles de fondo de video y captura, las opciones de editor, el control remoto y la matriz de pruebas son especificaciones operativas de la implementación experimental; no afirmar que estaban terminadas. No añadir NDI, streaming, teleprompter, nube, IA de generación de contenido, cuentas ni funciones administrativas sin autorización posterior.

## 22. Prompt de continuidad inicial (copiar en Antigravity)

```text
Continuaremos JA Proyecciones Lab. Lee completos docs/JA-PROYECCIONES-ARCHIVO-MAESTRO.md y docs/JA-PROYECCIONES-ESPECIFICACION-FUNCIONAL-DETALLADA.md, además del Manual UMSE 2026 e inventario de recursos. El maestro 01 define alcance y protocolo; el maestro 02 define cómo funciona cada control y cada módulo. Ambos son obligatorios. No reemplaces estos requisitos por tu interpretación de una app de iglesia.

Antes de editar, inspecciona el código experimental actual y compara con los requisitos CORE/BIB/HIM/MED/OUT/AUD/LST/YT/PRE/CAP/FON/IDE/HON/CER/ASP/PRG/MAN/CFG. Entrega diagnóstico breve, matriz de controles reales y fase activa. Si hay una implementación en curso, no reinicies el proyecto ni cambies el diseño sin autorización. Si falta algo, implementa el requisito de esa fase con código real y pruebas, conservando lo aprobado.

Ejemplos obligatorios: seleccionar un versículo prepara en privado; Biblia permite fondo de imagen, color, fuente, alineación y opacidad de placa. Proyectar local funciona con laptop sin HDMI. Flechas avanzan solo previa o Programa cuando el seguimiento explícito está activo. Himnario vincula carpetas reales, busca por número/título y reproduce videos con audio controlado. Multipantalla respeta principal con audio y auxiliares mudas. Solo audio conserva Biblia y fondos. Las listas no son el orden de culto. Emblemas usa rutas reales; Honores y Ceremonias respetan el manual; Aspirantes proyecta fotos y nombres manteniendo música. No inventar datos, no botones decorativos, no autoemitir al buscar o conectar pantallas.

Mantén docs/REGISTRO_MAESTRO.md, docs/MATRIZ_CONTROLES.md y docs/CONTINUIDAD.md al día. Una fase a la vez, resolver S0/S1 y aprobar pruebas antes de pasar. No modificar repositorios ni instalaciones históricos. Si propones algo distinto, explica impacto y pide aprobación antes de cambiar comportamiento. No declares terminado hasta tener pruebas reales y aceptación física de lo aplicable. Empieza comparando la fase actual con los requisitos del maestro 02, no creando otra aplicación.
```

FIN DEL CONTRATO FUNCIONAL.
