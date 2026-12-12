# Reproducción AVI

Importa videos AVI desde Multimedia, Himnario o Cantos. Al abrirlos por primera vez se convierte una copia local a MP4 H.264/AAC. El original no cambia. La copia se reutiliza en la vista previa y las salidas. El primer uso puede tardar; prepara el video antes de proyectarlo. Las copias se guardan en avi-cache dentro de los datos de la aplicación; se pueden borrar con la aplicación cerrada.

Requisito: FFmpeg con libx264 y AAC. En macOS instala con `brew install ffmpeg`; en Windows, instala FFmpeg y agrega su carpeta bin al PATH. Reinicia la aplicación. Los AVI dañados o con códecs no soportados pueden fallar.
