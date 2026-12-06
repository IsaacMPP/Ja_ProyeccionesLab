# Guía Rápida del Operador — JA Proyecciones Lab

## 1. Inicio rápido antes del culto
1. Conecta el proyector HDMI (y opcionalmente pantallas auxiliares/Spacedesk) en modo **Extender estas pantallas** en Windows 11.
2. Abre **JA Proyecciones Lab**. En la franja superior derecha verás **Salidas Multipantalla**:
   - La pantalla de tu laptop queda marcada como **Operador (protegida)** y nunca se cubrirá por accidente.
   - La primera pantalla externa se asigna como **Principal JA** (con audio).
   - Cualquier pantalla adicional queda como **Auxiliar** (silenciosa por defecto).
3. Pulsa **Identificar** para confirmar físicamente qué monitor corresponde a cada tarjeta y luego pulsa **Abrir salidas**.

## 2. Regla de oro: Vista Previa vs. Programa
- Un clic en cualquier himno, versículo, video o cue **solo lo prepara en Vista Previa** (por seguridad, el doble clic para publicar está desactivado por defecto).
- Puedes reproducir, adelantar o escuchar en audífonos dentro de **Vista Previa** sin afectar lo que el público está viendo en **Programa**.
- Para mandar al público, verifica qué salidas tienen marcada la casilla **Destino** y pulsa **Proyectar (F9)** o el botón **▶** del elemento.

## 3. Puente de Control en vivo
- **Proyectar (F9):** Publica la escena de Vista Previa hacia todas las salidas marcadas como destino.
- **Cortar / Fundido:** Alterna entre corte instantáneo (0 ms) y transición suave (250 ms).
- **Negro (F10):** Oscurece de forma reversible la salida inspeccionada sin borrar la escena cargada.
- **Logo:** Superpone el logo institucional configurado en el módulo **Fondos**.
- **Limpiar txt:** Oculta únicamente el texto bíblico/diapositiva conservando el fondo visual.
- **Congelar:** Mantiene fija la salida inspeccionada mientras puedes seguir operando otras salidas.
- **Limpiar Programa:** Retira la escena de la salida inspeccionada.

## 4. Canal único Solo Audio (barra inferior)
- Desde **Himnario**, **Multimedia** o **Listas**, pulsa **Solo audio** para reproducir música ambiental o la pista de audio de un himno/MP4 sin quitar un versículo, fondo o foto proyectada.
- Si inicias un video con audio en **Principal JA**, la barra inferior atenuará o pausará automáticamente el canal Solo Audio según el selector (**Atenuar / Pausar / Mezclar**).

## 5. Himnario y Cantos Juveniles
- Usa las pestañas **Himnario Adventista** y **Cantos Juveniles** de forma independiente.
- Pulsa **+ Vincular carpeta** o **+ Seleccionar archivos**.
- Si alguna carpeta muestra `0 archivos`, pulsa **Diagnóstico** para inspeccionar la ruta resuelta, subcarpetas, extensiones detectadas y posibles permisos bloqueados.

## 6. Atajos de teclado protegidos
Los atajos **no se disparan** mientras escribes en buscadores, formularios, selectores o controles de volumen:
- `F9`: Proyectar Vista Previa
- `F10`: Alternar Pantalla Negra en la salida inspeccionada
- `Ctrl + ←` / `Ctrl + →`: Cue anterior / siguiente del Programa de culto
- `Ctrl + Shift + M`: Detener todo el audio de inmediato

## 7. Respaldo y recuperación
En **Configuración → Respaldo Atómico SQLite**, exporta un respaldo `.json` antes de cada evento especial (Investidura, Pañoletas, Día del Conquistador). Puedes restaurarlo en segundos sin perder tus archivos multimedia del disco.
