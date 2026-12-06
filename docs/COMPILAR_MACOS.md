# Empaquetar e instalar JA Proyecciones Lab en MacBook (macOS)

## ¿Por qué no se puede generar el `.dmg` / `.app` directamente desde Windows?
El código de **JA Proyecciones Lab** ya es **100% compatible con macOS** (no usa módulos nativos C++ — `sql.js` es WebAssembly y todas las dependencias son JavaScript puro, además ya incluye soporte para proyección sin bordes en segundo monitor en macOS, icono en Dock, evento `activate`, protección de modo portable fuera del paquete `.app` y detección de LibreOffice en macOS).

Sin embargo, **`electron-builder` v26 exige ejecutarse en macOS** para generar paquetes `.dmg` y `.zip` válidos (`Build for macOS is supported only on macOS`), debido a:
1. Enlaces simbólicos POSIX y permisos ejecutables de `Electron Framework.framework` dentro de `.app`.
2. Firma Mach-O *ad-hoc* obligatoria (`codesign`) para que la app abra en **MacBook Apple Silicon (M1 / M2 / M3 / M4)**.
3. Herramienta `hdiutil` exclusiva de macOS para crear discos `.dmg`.

---

## Opción A — Compilar directo en cualquier MacBook (2 minutos)

1. Copia el archivo **`JA-Proyecciones-Lab-Para-MacBook.zip`** (de `release-v20-mac-source/`) al MacBook (por USB, AirDrop o Google Drive) y descomprímelo.
2. Si el MacBook aún no tiene Node.js, instala **Node.js LTS (v20 o v22)** desde [nodejs.org](https://nodejs.org/).
3. Abre la app **Terminal** en el MacBook, arrastra la carpeta descomprimida o entra a ella y ejecuta:
   ```bash
   chmod +x scripts/compilar-mac.command
   ./scripts/compilar-mac.command
   ```
   *(O manualmente: `npm ci && CSC_IDENTITY_AUTO_DISCOVERY=false npm run dist:mac`)*
4. Al terminar se abrirá Finder en **`release-mac/`** con los instaladores listos:
   - **`JA-Proyecciones-Lab-1.0.0-lab.1-mac-arm64.dmg`** → para **MacBook M1, M2, M3, M4** (Apple Silicon).
   - **`JA-Proyecciones-Lab-1.0.0-lab.1-mac-x64.dmg`** → para **MacBook Intel**.
   - Más sus equivalentes `.zip`.

---

## Opción B — Compilar gratis en la nube con GitHub Actions (sin tener MacBook a la mano)

El proyecto ya incluye el flujo **`.github/workflows/build-mac.yml`**:
1. Sube la carpeta descomprimida de `JA-Proyecciones-Lab-Para-MacBook.zip` a un repositorio privado o público en GitHub.
2. En GitHub entra a la pestaña **Actions** → selecciona **Build macOS (Apple Silicon & Intel)** → pulsa **Run workflow**.
3. En ~3 minutos GitHub compilará en un servidor `macos-14` real y podrás descargar el artefacto **`JA-Proyecciones-Lab-macOS`** con los `.dmg` y `.zip` listos para ambos procesadores.

---

## Primera apertura en MacBook (aviso de macOS Gatekeeper)

Como la compilación no está firmada con un certificado de pago de Apple Developer (\$99 USD/año), la primera vez macOS puede mostrar *"No se puede verificar el desarrollador"* o *"está dañada"*.

**Solución (solo se hace 1 vez):**
1. Arrastra **`JA Proyecciones Lab.app`** a tu carpeta **Aplicaciones** (`/Applications`).
2. Abre **Terminal** y ejecuta:
   ```bash
   xattr -cr "/Applications/JA Proyecciones Lab.app"
   ```
3. Abre **JA Proyecciones Lab** normalmente desde Aplicaciones o Spotlight.

---

## Notas útiles en macOS
- **Carpetas de datos:** por defecto guarda la base de datos y respaldos en `~/Library/Application Support/JA Proyecciones Lab/JA-Proyecciones-Datos/`. Si colocas un archivo vacío `portable.flag` junto a `JA Proyecciones Lab.app` (por ejemplo en una USB con permisos de escritura), usará modo portable automáticamente.
- **Presentaciones PowerPoint (`.pptx`):** funciona sin instalar nada usando el motor nativo integrado. Si deseas fidelidad visual 100% idéntica al diseño original de PowerPoint en Mac, instala **LibreOffice** gratuito en `/Applications/LibreOffice.app` y JA Proyecciones Lab lo detectará automáticamente.
- **Segundo monitor / Proyector HDMI:** en macOS la salida pública abre en modo sin bordes sobre la pantalla externa a nivel de proyección (`screen-saver`), evitando que macOS cree un Escritorio/Space separado que oculte la consola del operador.
