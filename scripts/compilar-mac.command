#!/bin/bash
# ==============================================================================
# JA Proyecciones Lab — Compilador Universal para MacBook (Apple Silicon + Intel)
# Genera UN SOLO .dmg y .zip Universal con FFmpeg Universal integrado (.avi nativo)
# ==============================================================================
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_DIR"

echo "=================================================================="
echo "  JA Proyecciones Lab — Empaquetado Universal macOS (.dmg / .zip)"
echo "=================================================================="
echo ""

if ! command -v node >/dev/null 2>&1; then
  echo "[ERROR] Node.js no está instalado en este MacBook."
  echo "Instala Node.js LTS (v20 o v22) desde: https://nodejs.org/"
  echo ""
  read -r -p "Presiona Enter para cerrar..."
  exit 1
fi

echo "Node detectado: $(node -v)"
echo "npm detectado:  $(npm -v)"
echo ""

echo "[1/5] Instalando dependencias..."
if [ -f "package-lock.json" ]; then
  npm ci
else
  npm install
fi

echo ""
echo "[2/5] Fusionando FFmpeg Universal (arm64 + x64) para soporte nativo .avi..."
cp node_modules/ffmpeg-static/ffmpeg /tmp/ffmpeg-host
rm -f node_modules/ffmpeg-static/ffmpeg
OTHER_ARCH=$([ "$(uname -m)" = "arm64" ] && echo "x64" || echo "arm64")
npm_config_arch="$OTHER_ARCH" node node_modules/ffmpeg-static/install.js
mv node_modules/ffmpeg-static/ffmpeg /tmp/ffmpeg-other
lipo -create /tmp/ffmpeg-host /tmp/ffmpeg-other -output node_modules/ffmpeg-static/ffmpeg
chmod +x node_modules/ffmpeg-static/ffmpeg
lipo -info node_modules/ffmpeg-static/ffmpeg

echo ""
echo "[3/5] Verificando tipos y pruebas automatizadas..."
npm run typecheck
npm test

echo ""
echo "[4/5] Compilando e integrando instalador Universal (.dmg + .zip)..."
export CSC_IDENTITY_AUTO_DISCOVERY=false
npm run build
npx electron-builder --mac dmg zip --universal --config.directories.output=release-mac

echo ""
echo "[5/5] ¡Listo! Instalador Universal generado en: $PROJECT_DIR/release-mac"
ls -lh "$PROJECT_DIR/release-mac"/*.dmg "$PROJECT_DIR/release-mac"/*.zip 2>/dev/null || true

open "$PROJECT_DIR/release-mac"
echo ""
read -r -p "Presiona Enter para cerrar..."
