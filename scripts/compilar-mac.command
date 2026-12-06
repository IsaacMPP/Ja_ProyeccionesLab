#!/bin/bash
# ==============================================================================
# JA Proyecciones Lab — Compilador automático para MacBook (Apple Silicon + Intel)
# Doble clic en Finder (o ejecutar en Terminal: bash scripts/compilar-mac.command)
# ==============================================================================
set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
cd "$PROJECT_DIR"

echo "============================================================"
echo "  JA Proyecciones Lab — Empaquetado para macOS (.dmg / .zip)"
echo "============================================================"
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

echo "[1/4] Instalando dependencias..."
if [ -f "package-lock.json" ]; then
  npm ci
else
  npm install
fi

echo ""
echo "[2/4] Verificando tipos y pruebas automatizadas..."
npm run typecheck
npm test

echo ""
echo "[3/4] Compilando aplicación y empaquetando .dmg + .zip (Apple Silicon M1-M4 y Intel)..."
export CSC_IDENTITY_AUTO_DISCOVERY=false
npm run build
npx electron-builder --mac dmg zip --arm64 --x64 --config.directories.output=release-mac

echo ""
echo "[4/4] ¡Listo! Instaladores generados en: $PROJECT_DIR/release-mac"
ls -lh "$PROJECT_DIR/release-mac"/*.dmg "$PROJECT_DIR/release-mac"/*.zip 2>/dev/null || true

open "$PROJECT_DIR/release-mac"
echo ""
read -r -p "Presiona Enter para cerrar..."
