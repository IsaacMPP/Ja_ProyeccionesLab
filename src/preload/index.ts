import { contextBridge, ipcRenderer, webUtils } from 'electron';
import type { JaProyeccionesAPI } from '../shared/ipc';
import type { LiveState } from '../shared/types';

const api: JaProyeccionesAPI = {
  getAppInfo: () => ipcRenderer.invoke('app:getInfo'),
  getPathForFile: (file: File) => {
    try {
      return webUtils.getPathForFile(file) || '';
    } catch {
      return '';
    }
  },
  openPortableFolder: (subfolder) => ipcRenderer.invoke('app:openPortableFolder', subfolder),
  syncPortableFolders: () => ipcRenderer.invoke('app:syncPortableFolders'),
  pickCustomAppIcon: () => ipcRenderer.invoke('app:pickCustomAppIcon'),
  resetCustomAppIcon: () => ipcRenderer.invoke('app:resetCustomAppIcon'),
  openSettingsWindow: () => ipcRenderer.invoke('app:openSettingsWindow'),
  closeSettingsWindow: () => ipcRenderer.invoke('app:closeSettingsWindow'),
  getSettings: () => ipcRenderer.invoke('settings:get'),
  updateSettings: (patch) => ipcRenderer.invoke('settings:update', patch),

  listAssets: () => ipcRenderer.invoke('assets:list'),
  selectFolder: (title) => ipcRenderer.invoke('dialog:selectFolder', title),
  scanCeremonialLibrary: (rootPath) => ipcRenderer.invoke('assets:scanCeremonial', rootPath),
  addMultimediaFolder: (folderPath) => ipcRenderer.invoke('assets:addMultimediaFolder', folderPath),
  removeMultimediaFolder: (folderPath) => ipcRenderer.invoke('assets:removeMultimediaFolder', folderPath),
  rescanMultimedia: () => ipcRenderer.invoke('assets:rescanMultimedia'),
  importMediaFiles: (opts) => ipcRenderer.invoke('assets:importFiles', opts),
  updateAsset: (id, patch) => ipcRenderer.invoke('assets:update', id, patch),
  relinkAsset: (id) => ipcRenderer.invoke('assets:relink', id),
  deleteAsset: (id) => ipcRenderer.invoke('assets:delete', id),
  revealAssetInFolder: (id) => ipcRenderer.invoke('assets:reveal', id),
  readPdfBytes: (mediaUrl) => ipcRenderer.invoke('assets:readPdfBytes', mediaUrl),

  listHymnalItems: (collectionId) => ipcRenderer.invoke('hymnal:list', collectionId),
  addHymnalFolder: (collectionId, folderPath) =>
    ipcRenderer.invoke('hymnal:addFolder', collectionId, folderPath),
  removeHymnalFolder: (collectionId, folderPath) =>
    ipcRenderer.invoke('hymnal:removeFolder', collectionId, folderPath),
  rescanHymnalCollection: (collectionId) => ipcRenderer.invoke('hymnal:rescan', collectionId),
  pickDirectHymnalFiles: (collectionId) => ipcRenderer.invoke('hymnal:pickFiles', collectionId),
  removeHymnalItem: (collectionId, itemId) =>
    ipcRenderer.invoke('hymnal:removeItem', collectionId, itemId),
  getScanDiagnostics: () => ipcRenderer.invoke('hymnal:diagnostics'),

  listPrograms: () => ipcRenderer.invoke('programs:list'),
  saveProgram: (program) => ipcRenderer.invoke('programs:save', program),
  deleteProgram: (id) => ipcRenderer.invoke('programs:delete', id),
  duplicateProgram: (id) => ipcRenderer.invoke('programs:duplicate', id),
  exportProgramJson: (id) => ipcRenderer.invoke('programs:exportJson', id),
  importProgramJson: () => ipcRenderer.invoke('programs:importJson'),

  listPlaylists: () => ipcRenderer.invoke('playlists:list'),
  savePlaylist: (playlist) => ipcRenderer.invoke('playlists:save', playlist),
  deletePlaylist: (id) => ipcRenderer.invoke('playlists:delete', id),
  playlistStep: (opts) => ipcRenderer.invoke('playlists:step', opts),
  playlistPlayEntry: (opts) => ipcRenderer.invoke('playlists:playEntry', opts),
  playlistStop: () => ipcRenderer.invoke('playlists:stop'),

  listCandidates: (eventId) => ipcRenderer.invoke('candidates:list', eventId),
  saveCandidate: (candidate) => ipcRenderer.invoke('candidates:save', candidate),
  bulkSaveCandidates: (candidates) => ipcRenderer.invoke('candidates:bulkSave', candidates),
  deleteCandidate: (id) => ipcRenderer.invoke('candidates:delete', id),
  deleteCandidatesForEvent: (eventId) => ipcRenderer.invoke('candidates:deleteForEvent', eventId),
  pickCsvFileText: () => ipcRenderer.invoke('candidates:pickCsv'),
  pickPhotoFolderMatches: (candidateIds) =>
    ipcRenderer.invoke('candidates:matchPhotoFolder', candidateIds),
  assignPhotoToCandidate: (candidateId, filePath, copyManaged) =>
    ipcRenderer.invoke('candidates:assignPhoto', candidateId, filePath, copyManaged),

  listSlides: () => ipcRenderer.invoke('slides:list'),
  saveSlide: (slide) => ipcRenderer.invoke('slides:save', slide),
  deleteSlide: (id) => ipcRenderer.invoke('slides:delete', id),
  importPowerPointFile: (filePath) =>
    ipcRenderer.invoke('presentations:importPowerPoint', filePath),
  listBibleStyles: () => ipcRenderer.invoke('bibleStyles:list'),
  saveBibleStyle: (style) => ipcRenderer.invoke('bibleStyles:save', style),
  deleteBibleStyle: (id) => ipcRenderer.invoke('bibleStyles:delete', id),
  listCustomTemplates: () => ipcRenderer.invoke('customTemplates:list'),
  saveCustomTemplate: (tpl) => ipcRenderer.invoke('customTemplates:save', tpl),
  deleteCustomTemplate: (id) => ipcRenderer.invoke('customTemplates:delete', id),

  listSongs: () => ipcRenderer.invoke('songs:list'),
  saveSong: (song) => ipcRenderer.invoke('songs:save', song),
  deleteSong: (id) => ipcRenderer.invoke('songs:delete', id),

  listBibleVersions: () => ipcRenderer.invoke('bible:listVersions'),
  importBibleVersionFile: () => ipcRenderer.invoke('bible:importFile'),
  deleteBibleVersion: (id) => ipcRenderer.invoke('bible:deleteVersion', id),
  searchBibleVerses: (opts) => ipcRenderer.invoke('bible:search', opts),
  getBibleBooks: (versionId) => ipcRenderer.invoke('bible:books', versionId),
  getBibleChapters: (versionId, book) => ipcRenderer.invoke('bible:chapters', versionId, book),
  getBibleChapter: (versionId, book, chapter) =>
    ipcRenderer.invoke('bible:chapter', versionId, book, chapter),

  getLiveState: () => ipcRenderer.invoke('live:getState'),
  setSelection: (patch) => ipcRenderer.invoke('live:setSelection', patch),
  setPreviewScene: (scene) => ipcRenderer.invoke('live:setPreview', scene),
  inspectOutput: (outputId) => ipcRenderer.invoke('live:inspectOutput', outputId),
  setSelectedTargetOutputs: (targetIds) => ipcRenderer.invoke('live:setTargets', targetIds),
  publishToOutputs: (opts) => ipcRenderer.invoke('live:publish', opts),
  transferOutputContent: (src, dst) => ipcRenderer.invoke('live:transfer', src, dst),
  openOutputWindow: (outputId) => ipcRenderer.invoke('outputs:open', outputId),
  closeOutputWindow: (outputId) => ipcRenderer.invoke('outputs:close', outputId),
  openAllProjectionOutputs: () => ipcRenderer.invoke('outputs:openAll'),
  closeAllProjectionOutputs: () => ipcRenderer.invoke('outputs:closeAll'),
  identifyDisplays: () => ipcRenderer.invoke('outputs:identify'),
  setOutputAction: (outputId, action) => ipcRenderer.invoke('outputs:action', outputId, action),
  stepLivePresentation: (opts) => ipcRenderer.invoke('outputs:stepPresentation', opts),
  controlOutputSession: (outputId, cmd) => ipcRenderer.invoke('outputs:sessionCmd', outputId, cmd),
  reportOutputProgress: (outputId, data) => ipcRenderer.send('outputs:progress', outputId, data),
  toggleRehearsalMode: (force) => ipcRenderer.invoke('live:toggleRehearsal', force),
  toggleOutputsLock: (force) => ipcRenderer.invoke('live:toggleOutputsLock', force),
  applyBibleStyleToOutput: (opts) => ipcRenderer.invoke('live:applyBibleStyleToOutput', opts),
  setTransitionMs: (ms) => ipcRenderer.invoke('live:setTransitionMs', ms),
  listCaptureSources: () => ipcRenderer.invoke('capture:listSources'),
  pickBackgroundImageFile: () => ipcRenderer.invoke('assets:pickBackgroundImage'),

  controlSoloAudio: (cmd) => ipcRenderer.invoke('audio:soloCmd', cmd),
  reportSoloAudioProgress: (data) => ipcRenderer.send('audio:soloProgress', data),
  stopAllAudio: () => ipcRenderer.invoke('audio:stopAll'),

  onLiveStateChanged: (cb) => {
    const handler = (_evt: Electron.IpcRendererEvent, state: LiveState) => cb(state);
    ipcRenderer.on('live:stateChanged', handler);
    return () => ipcRenderer.removeListener('live:stateChanged', handler);
  },

  onOperationProgress: (cb) => {
    const handler = (_evt: Electron.IpcRendererEvent, prog: Parameters<typeof cb>[0]) => cb(prog);
    ipcRenderer.on('app:progress', handler);
    return () => ipcRenderer.removeListener('app:progress', handler);
  },

  onDataChanged: (cb) => {
    const handler = (_evt: Electron.IpcRendererEvent, reason: string) => cb(reason);
    ipcRenderer.on('app:dataChanged', handler);
    return () => ipcRenderer.removeListener('app:dataChanged', handler);
  },

  getRemoteControlStatus: () => ipcRenderer.invoke('remote:getStatus'),
  updateRemoteControlConfig: (patch) => ipcRenderer.invoke('remote:updateConfig', patch),
  openRemoteControlInBrowser: () => ipcRenderer.invoke('remote:openInBrowser'),
  onRemoteControlStatusChanged: (cb) => {
    const handler = (_evt: Electron.IpcRendererEvent, status: Parameters<typeof cb>[0]) =>
      cb(status);
    ipcRenderer.on('remote:statusChanged', handler);
    return () => ipcRenderer.removeListener('remote:statusChanged', handler);
  },

  exportBackup: () => ipcRenderer.invoke('backup:export'),
  restoreBackup: () => ipcRenderer.invoke('backup:restore'),
};

contextBridge.exposeInMainWorld('jaProyecciones', api);
