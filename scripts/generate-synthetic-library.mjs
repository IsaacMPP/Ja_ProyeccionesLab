import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Generates a real, playable synthetic 22-file test library matching inventario.txt
 * using local FFmpeg (13 valid PNG/JPG, 6 valid H.264/AAC MP4, 3 valid MP3/M4A/WAV)
 * for T01–T04 verification without inventing official logos or doctrinal lyrics.
 */
const targetRoot = path.resolve(process.argv[2] || 'tests/synthetic-library-demo');
fs.mkdirSync(targetRoot, { recursive: true });

const FILES = [
  'Entrada de banderas del MJ (para ceremonias).mp3',
  'Entrada oficiales y aspirantes.m4a',
  'Musica previa.wav',
  'AVENTUREROS/Aventureros.mp4',
  'AVENTUREROS/ley de aventureros.png',
  'AVENTUREROS/voto aventureros.png',
  'BANDERA MEXICANA/Dios guarde a Mexico.mp4',
  'BANDERA MEXICANA/Himno Nacional Mexicano.mp4',
  'BANDERA MEXICANA/juramento.png',
  'CONQUISTADORES/Conquistadores.mp4',
  'CONQUISTADORES/Ley del Conquistador.png',
  'CONQUISTADORES/Voto del conquistador_1.png',
  'GUIAS MAYORES/blanco guias.png',
  'GUIAS MAYORES/Guias Mayores.mp4',
  'GUIAS MAYORES/lema GUias.png',
  'GUIAS MAYORES/voto guias.png',
  'JA/Blanco.jpg',
  'JA/Lema.jpg',
  'JA/Mision.jpg',
  'JA/Quiero ser un JA fiel.mp4',
  'JA/Voto a la Biblia.jpg',
  'JA/Voto JA.jpg',
];

for (const rel of FILES) {
  const full = path.join(targetRoot, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  const ext = path.extname(rel).toLowerCase();

  if (ext === '.png' || ext === '.jpg') {
    execFileSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'color=c=#112240:s=1280x720:d=1', '-frames:v', '1', full],
      { stdio: 'ignore' }
    );
  } else if (ext === '.mp4') {
    execFileSync(
      'ffmpeg',
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'color=c=#0f172a:s=640x360:d=2',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=440:duration=2',
        '-c:v',
        'libx264',
        '-pix_fmt',
        'yuv420p',
        '-c:a',
        'aac',
        '-shortest',
        full,
      ],
      { stdio: 'ignore' }
    );
  } else if (ext === '.mp3') {
    execFileSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'sine=frequency=330:duration=3', '-c:a', 'libmp3lame', full],
      { stdio: 'ignore' }
    );
  } else if (ext === '.m4a') {
    execFileSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'sine=frequency=392:duration=3', '-c:a', 'aac', full],
      { stdio: 'ignore' }
    );
  } else if (ext === '.wav') {
    execFileSync(
      'ffmpeg',
      ['-y', '-f', 'lavfi', '-i', 'sine=frequency=262:duration=3', full],
      { stdio: 'ignore' }
    );
  }
}

fs.writeFileSync(path.join(targetRoot, 'inventario.txt'), 'Archivo de inventario de prueba\n');
fs.writeFileSync(path.join(targetRoot, 'BANDERA MEXICANA', '.DS_Store'), 'meta');
fs.writeFileSync(path.join(targetRoot, 'JA', '.DS_Store'), 'meta');
fs.mkdirSync(path.join(targetRoot, 'Videos'), { recursive: true });

console.log(`Biblioteca sintética (22 medios reales válidos) generada en: ${targetRoot}`);
