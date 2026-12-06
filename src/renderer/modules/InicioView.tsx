// =============================================================================
// JA PROYECCIONES LAB — Módulo Inicio (Panel de Estado Operativo)
// =============================================================================

import React from 'react';
import type {
  Asset,
  BibleVersion,
  HymnalMediaItem,
  LiveState,
  ModuleId,
  Playlist,
  Program,
} from '../../shared/types';

interface Props {
  liveState: LiveState;
  assets: Asset[];
  hymnalItems: HymnalMediaItem[];
  bibleVersions: BibleVersion[];
  programs: Program[];
  playlists: Playlist[];
  appInfo: {
    isPortable: boolean;
    portableDataRoot: string;
  } | null;
  onRefreshAll: () => Promise<void>;
  onNotify: (msg: string) => void;
  onNavigate: (mod: ModuleId) => void;
}

export const InicioView: React.FC<Props> = ({
  liveState,
  assets,
  hymnalItems,
  bibleVersions,
  programs,
  playlists,
  appInfo,
  onRefreshAll,
  onNotify,
  onNavigate,
}) => {
  const availableCatalog = assets.filter((a) => a.source === 'catalog-22' && a.status === 'available').length;
  const pendingCatalog = assets.filter((a) => a.source === 'catalog-pending' && a.status !== 'available').length;
  const himnarioCount = hymnalItems.filter((h) => h.collectionId === 'himnario').length;
  const cantosCount = hymnalItems.filter((h) => h.collectionId === 'cantos-juveniles').length;
  const projectionOutputs = liveState.outputs.filter((o) => o.role !== 'operator');

  return (
    <div className="col" style={{ gap: 12 }}>
      <div className="panel">
        <h2 className="panel-title">JA Proyecciones Lab — Consola Audiovisual de Culto y Ministerio Juvenil</h2>
        <p className="panel-subtitle">
          Entorno aislado de laboratorio con Multipantalla real, separación estricta Vista Previa / Programa, Solo Audio global, Biblia offline, Himnario/Cantos independientes y motor ceremonial UMSE 2026.
        </p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
        <div className="panel col">
          <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>MULTIPANTALLA</span>
          <strong style={{ fontSize: 20 }}>{projectionOutputs.length} salida(s)</strong>
          <span className="muted" style={{ fontSize: 11.5 }}>
            {projectionOutputs.filter((o) => o.visible).length} abierta(s) · Operador protegido
          </span>
          <button
            className="btn btn-xs btn-live"
            onClick={() => void window.jaProyecciones.openAllProjectionOutputs()}
          >
            Abrir salidas de proyección
          </button>
        </div>

        <div className="panel col">
          <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>HIMNARIO Y CANTOS</span>
          <strong style={{ fontSize: 20 }}>{himnarioCount + cantosCount} pistas</strong>
          <span className="muted" style={{ fontSize: 11.5 }}>
            Himnario: {himnarioCount} · Cantos Juveniles: {cantosCount}
          </span>
          <button className="btn btn-xs btn-primary" onClick={() => onNavigate('himnario')}>
            Abrir Himnario
          </button>
        </div>

        <div className="panel col">
          <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>BIBLIA OFFLINE</span>
          <strong style={{ fontSize: 20 }}>{bibleVersions.length} versión(es)</strong>
          <span className="muted" style={{ fontSize: 11.5 }}>
            {bibleVersions.length > 0 ? bibleVersions.map((v) => v.abbreviation).join(', ') : 'Sin archivo importado'}
          </span>
          <button className="btn btn-xs btn-primary" onClick={() => onNavigate('biblia')}>
            Abrir Biblia
          </button>
        </div>

        <div className="panel col">
          <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>MINISTERIO JUVENIL UMSE</span>
          <strong style={{ fontSize: 20 }}>{availableCatalog} / 22</strong>
          <span className="muted" style={{ fontSize: 11.5 }}>
            {programs.length} programas · {pendingCatalog} ranuras pendientes
          </span>
          <button className="btn btn-xs btn-primary" onClick={() => onNavigate('honores')}>
            Abrir Honores / Ceremonias
          </button>
        </div>

        <div className="panel col">
          <span className="muted" style={{ fontSize: 11, fontWeight: 700 }}>LISTAS MUSICALES</span>
          <strong style={{ fontSize: 20 }}>{playlists.length} lista(s)</strong>
          <span className="muted" style={{ fontSize: 11.5 }}>
            Separadas del Programa de culto
          </span>
          <button className="btn btn-xs" onClick={() => onNavigate('listas')}>
            Gestionar Listas
          </button>
        </div>
      </div>

      <div className="panel col" style={{ gap: 8 }}>
        <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
          <div>
            <strong>
              {appInfo?.isPortable
                ? 'Carpetas Internas Portables (autocontenidas junto al ejecutable)'
                : 'Carpetas Internas de Bibliotecas'}
            </strong>
            <div className="muted mono" style={{ fontSize: 11 }}>
              {appInfo?.portableDataRoot ?? 'JA-Proyecciones-Datos'}
            </div>
          </div>
          <div className="row-wrap" style={{ gap: 6 }}>
            <button
              className="btn btn-sm btn-primary"
              onClick={() => void window.jaProyecciones.openPortableFolder()}
            >
              📂 Abrir carpeta de datos
            </button>
            <button
              className="btn btn-sm btn-live"
              onClick={async () => {
                const res = await window.jaProyecciones.syncPortableFolders();
                await onRefreshAll();
                onNotify(
                  `Sincronizado: +${res.importedBiblesCount} Biblia(s), ${res.hymnalCount} himnos, ${res.cantosCount} cantos, +${res.multimediaAddedCount} multimedia, +${res.backgroundsAddedCount} fondos, +${res.pdfsAddedCount} PDF.`
                );
              }}
            >
              ↻ Sincronizar carpetas internas
            </button>
          </div>
        </div>
        <div className="row-wrap" style={{ gap: 5 }}>
          {[
            ['01-Biblias', '01 Biblias (.fsb/.json)'],
            ['02-Himnario-Adventista', '02 Himnario'],
            ['03-Cantos-Juveniles', '03 Cantos'],
            ['04-Multimedia', '04 Multimedia'],
            ['05-Fondos-y-Logos', '05 Fondos/Logos'],
            ['06-Emblemas-Ceremoniales', '06 Emblemas'],
            ['07-Presentaciones-PDF', '07 PDFs'],
          ].map(([sub, label]) => (
            <button
              key={sub}
              className="btn btn-xs"
              onClick={() => void window.jaProyecciones.openPortableFolder(sub)}
            >
              📁 {label}
            </button>
          ))}
        </div>
      </div>

      <div className="panel col">
        <strong>Atajos rápidos protegidos (no disparan mientras escribes)</strong>
        <div className="row-wrap" style={{ gap: 10, fontSize: 12 }}>
          <span className="badge badge-gold">F9 — Proyectar Vista Previa</span>
          <span className="badge badge-danger">F10 — Pantalla negra reversible</span>
          <span className="badge">Ctrl + ← / → — Cue anterior / siguiente</span>
          <span className="badge">Ctrl + Shift + M — Detener todo el audio</span>
        </div>
      </div>
    </div>
  );
};
