# Empaquetar e instalar JA Proyecciones Lab en MacBook (Universal macOS)

## Compatibilidad entre versiones de macOS (¿requiere actualizar en cada macOS nuevo?)
- **Un solo instalador Universal (`arm64 + x64`):** configurado para generar **un único archivo `.dmg`** (`JA-Proyecciones-Lab-1.0.0-lab.1-mac-universal.dmg`) que incluye tanto el binario Universal de la app como un **FFmpeg Universal (`lipo`)** para videos `.avi`, por lo que funciona de forma nativa en **cualquier MacBook Apple Silicon (M1, M2, M3, M4 y futuros)** y también en **MacBook Intel**.
- **Compatible hacia adelante sin recompilar:** al no depender de librerías C++ compiladas contra una versión fija de macOS (`sql.js` es WebAssembly y el resto es JavaScript puro + APIs estables de Electron), **seguirá funcionando en actualizaciones futuras de macOS** (Ventura, Sonoma, Sequoia, Tahoe y posteriores) sin tener que sacar versiones solo porque Apple actualizó macOS.
- **Límite mínimo técnico (versión más antigua):** Electron 45 (Chromium moderno) exige **macOS 12 Monterey / macOS 13 Ventura o superior**. En MacBooks muy antiguas atrapadas en macOS 10.15 Catalina o macOS 11 Big Sur, Apple/Chromium ya no permiten ejecutar binarios modernos de Electron (para esas Macs de 2013–2015 habría que compilar una rama especial con Electron antiguo).

---

## Opción A — Compilar gratis en la nube con GitHub Actions (recomendada)

El proyecto ya incluye [.github/workflows/build-mac.yml](../.github/workflows/build-mac.yml):
1. Sube este proyecto a un repositorio nuevo en GitHub (`main`).
2. Apenas haces `push` (o desde **Actions → Build macOS Universal → Run workflow**), GitHub compila en un servidor `macos-14`, fusiona FFmpeg Universal (`arm64 + x64`), corre las 43 pruebas y genera **`JA-Proyecciones-Lab-macOS-Universal`** listo para descargar (`.dmg` y `.zip`).

---

## Opción B — Compilar directo en cualquier MacBook (2 minutos)

1. Copia el paquete **`JA-Proyecciones-Lab-Para-MacBook.zip`** (de `release-v23-mac-source/`) al MacBook y descomprímelo.
2. Instala [Node.js LTS](https://nodejs.org/) si el MacBook aún no lo tiene.
3. En **Terminal**, dentro de la carpeta descomprimida, ejecuta:
   ```bash
   chmod +x scripts/compilar-mac.command
   ./scripts/compilar-mac.command
   ```
4. Al terminar se abrirá Finder en **`release-mac/`** con el instalador único **`JA-Proyecciones-Lab-1.0.0-lab.1-mac-universal.dmg`**.

---

## Primera apertura en MacBook (macOS Gatekeeper)
Al no contar con un certificado de pago de Apple Developer (\$99 USD/año), la primera vez macOS puede avisar que no pudo verificar el desarrollador.

**Solución (solo 1 vez tras copiar a Aplicaciones):**
```bash
xattr -cr "/Applications/JA Proyecciones Lab.app"
```
Después ábrelo normalmente desde **Aplicaciones** o **Spotlight**.
