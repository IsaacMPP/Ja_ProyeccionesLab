import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve('dist-electron');
fs.mkdirSync(outDir, { recursive: true });

const sharedConfig = {
  bundle: true,
  platform: 'node',
  target: 'node20',
  format: 'cjs',
  minify: true,
  sourcemap: false,
  external: ['electron'],
};

await esbuild.build({
  ...sharedConfig,
  entryPoints: ['src/main/index.ts'],
  outfile: 'dist-electron/main.cjs',
});

await esbuild.build({
  ...sharedConfig,
  entryPoints: ['src/preload/index.ts'],
  outfile: 'dist-electron/preload.cjs',
});

// Copy sql-wasm.wasm alongside dist-electron for local/dev runs
const wasmSrc = path.resolve('node_modules/sql.js/dist/sql-wasm.wasm');
if (fs.existsSync(wasmSrc)) {
  fs.copyFileSync(wasmSrc, path.join(outDir, 'sql-wasm.wasm'));
}

console.log('Electron main & preload built successfully.');
