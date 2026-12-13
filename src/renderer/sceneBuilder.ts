// =============================================================================
// JA PROYECCIONES LAB — Scene Builders (Asset, Hymnal, Bible, YouTube, Cue, etc.)
// =============================================================================

import type {
  Asset,
  BibleStyleConfig,
  Candidate,
  ClubId,
  Cue,
  HymnalMediaItem,
  ManualTextSlideData,
  Program,
  ScenePayload,
  Slide,
  Song,
} from '../shared/types';
import { CLUB_CLASSES, CLUB_LABELS } from '../data/catalog';
import { buildCertificationSummary } from '../shared/ceremonyEngine';
import { DEFAULT_BIBLE_STYLE } from '../shared/utils';

export function buildAssetMediaUrl(assetId: string): string {
  return `ja-media://asset/${encodeURIComponent(assetId)}`;
}

export function buildHymnalMediaUrl(hymnalItemId: string): string {
  return `ja-media://hymnal-item/${encodeURIComponent(hymnalItemId)}`;
}

export function buildSceneFromAsset(
  asset: Asset,
  aspectFit: 'contain' | 'cover' = 'contain',
  extra?: { sourceCueId?: string; sourceBlockId?: string }
): ScenePayload {
  const mediaUrl = buildAssetMediaUrl(asset.id);
  const missingWarning =
    asset.status !== 'available'
      ? `Recurso pendiente o faltante: ${asset.displayName}${asset.relativePath ? ` (${asset.relativePath})` : ''}`
      : undefined;

  if (asset.mediaType === 'image') {
    return {
      id: `asset-img-${asset.id}`,
      label: asset.displayName,
      type: 'asset-image',
      assetId: asset.id,
      mediaUrl,
      mimeType: asset.mimeType,
      aspectFit,
      missingWarning,
      ...extra,
    };
  }
  if (asset.mediaType === 'video') {
    return {
      id: `asset-vid-${asset.id}`,
      label: asset.displayName,
      type: 'asset-video',
      assetId: asset.id,
      mediaUrl,
      mimeType: asset.mimeType,
      aspectFit,
      missingWarning,
      ...extra,
    };
  }
  if (asset.mediaType === 'audio') {
    return {
      id: `asset-aud-${asset.id}`,
      label: asset.displayName,
      type: 'asset-audio',
      assetId: asset.id,
      mediaUrl,
      mimeType: asset.mimeType,
      aspectFit,
      missingWarning,
      ...extra,
    };
  }
  if (asset.mediaType === 'pdf') {
    return {
      id: `asset-pdf-${asset.id}-p1`,
      label: `${asset.displayName} (p. 1)`,
      type: 'pdf-page',
      assetId: asset.id,
      aspectFit: 'contain',
      pdfPage: {
        pdfUrl: mediaUrl,
        pageNumber: 1,
        title: asset.displayName,
      },
      missingWarning,
      ...extra,
    };
  }
  return {
    id: `asset-other-${asset.id}`,
    label: asset.displayName,
    type: 'manual-text',
    aspectFit: 'contain',
    manualText: {
      title: asset.displayName,
      body: 'Tipo de archivo no reproducible directamente en escenario.',
      sourcePages: [],
    },
    missingWarning,
    ...extra,
  };
}

export function buildSceneFromHymnalItem(
  item: HymnalMediaItem,
  aspectFit: 'contain' | 'cover' = 'contain'
): ScenePayload {
  const mediaUrl = buildHymnalMediaUrl(item.id);
  const label = item.numberLabel ? `${item.numberLabel} · ${item.title}` : item.title;
  return {
    id: `hymnal-${item.id}`,
    label,
    type: item.mediaType === 'video' ? 'asset-video' : 'asset-audio',
    mediaUrl,
    mimeType: item.mimeType,
    aspectFit,
    missingWarning: !item.playbackCompatible ? item.compatibilityNote : undefined,
  };
}

export function buildSceneFromManualText(
  manualText: ManualTextSlideData,
  extra?: { id?: string; sourceCueId?: string; sourceBlockId?: string }
): ScenePayload {
  return {
    id: extra?.id ?? `manual-text-${Date.now()}`,
    label: manualText.title,
    type: 'manual-text',
    aspectFit: 'contain',
    manualText,
    sourceCueId: extra?.sourceCueId,
    sourceBlockId: extra?.sourceBlockId,
  };
}

export function buildSceneFromSlide(
  slide: Slide,
  extra?: { sourceCueId?: string; sourceBlockId?: string }
): ScenePayload {
  return {
    id: `slide-${slide.id}`,
    label: slide.title,
    type: 'slide',
    aspectFit: 'contain',
    slide,
    ...extra,
  };
}

export function buildSceneFromBible(opts: {
  reference: string;
  versionName: string;
  text: string;
  slideIndex?: number;
  totalSlides?: number;
  style?: BibleStyleConfig;
}): ScenePayload {
  return {
    id: `bible-${opts.reference}-${opts.slideIndex ?? 0}`,
    label: `${opts.reference} (${opts.versionName})`,
    type: 'bible',
    aspectFit: 'contain',
    bible: {
      reference: opts.reference,
      versionName: opts.versionName,
      text: opts.text,
      slideIndex: opts.slideIndex ?? 0,
      totalSlides: opts.totalSlides ?? 1,
      style: opts.style ?? DEFAULT_BIBLE_STYLE,
    },
  };
}

export function buildSceneFromYouTube(opts: {
  videoId: string;
  title: string;
  embedUrl: string;
  originalUrl: string;
}): ScenePayload {
  return {
    id: `yt-${opts.videoId}`,
    label: opts.title || `YouTube (${opts.videoId})`,
    type: 'youtube',
    aspectFit: 'contain',
    youtube: {
      videoId: opts.videoId,
      title: opts.title || `YouTube (${opts.videoId})`,
      embedUrl: opts.embedUrl,
      originalUrl: opts.originalUrl,
    },
  };
}

export function buildSceneFromSongSection(song: Song, sectionIndex: number): ScenePayload {
  const sec = song.sections[sectionIndex] ?? song.sections[0];
  return {
    id: `song-${song.id}-${sectionIndex}`,
    label: `${song.number ? `#${song.number} ` : ''}${song.title} — ${sec?.label ?? ''}`,
    type: 'song-section',
    aspectFit: 'contain',
    songSection: {
      songTitle: song.title,
      songNumber: song.number,
      sectionLabel: sec?.label ?? 'Estrofa',
      lines: sec?.lines ?? '',
    },
  };
}

export function buildSceneFromPdfPage(opts: {
  assetId: string;
  title: string;
  pageNumber: number;
  totalPages?: number;
}): ScenePayload {
  return {
    id: `pdf-${opts.assetId}-p${opts.pageNumber}`,
    label: `${opts.title} (p. ${opts.pageNumber}${opts.totalPages ? `/${opts.totalPages}` : ''})`,
    type: 'pdf-page',
    assetId: opts.assetId,
    aspectFit: 'contain',
    pdfPage: {
      pdfUrl: buildAssetMediaUrl(opts.assetId),
      pageNumber: opts.pageNumber,
      totalPages: opts.totalPages,
      title: opts.title,
    },
  };
}

const CLUB_LOGO_ASSET_IDS: Record<ClubId, string> = {
  aventureros: 'av.voto',
  conquistadores: 'co.voto',
  gm: 'gm.emblema',
  lj: 'ja.emblema',
};

export function buildSceneFromCandidate(
  candidate: Candidate,
  assetsById: Map<string, Asset>,
  program?: Program | null
): ScenePayload {
  const clubLabel = CLUB_LABELS[candidate.ministry];
  const classDef = CLUB_CLASSES.find((c) => c.id === candidate.classId);
  const photoAsset = candidate.photoAssetId ? assetsById.get(candidate.photoAssetId) : undefined;
  const logoAsset = assetsById.get(CLUB_LOGO_ASSET_IDS[candidate.ministry]);
  return {
    id: `candidate-${candidate.id}`,
    label: `${candidate.fullName} (${clubLabel})`,
    type: 'candidate',
    aspectFit: 'contain',
    candidate: {
      id: candidate.id,
      fullName: candidate.fullName,
      ministry: candidate.ministry,
      ministryLabel: clubLabel,
      className: classDef?.name ?? candidate.classId,
      advanced: candidate.advanced,
      church: candidate.church || program?.church,
      clubName: candidate.clubName,
      recognition: candidate.recognition,
      category: candidate.category,
      photoUrl: photoAsset?.status === 'available' ? buildAssetMediaUrl(photoAsset.id) : undefined,
      logoUrl: logoAsset?.status === 'available' ? buildAssetMediaUrl(logoAsset.id) : undefined,
      eventTheme: program?.theme,
      eventTitle: program?.title,
    },
  };
}

export function buildSceneFromCertification(
  program: Program,
  candidates: Candidate[]
): ScenePayload {
  const summary = buildCertificationSummary(candidates, program);
  return {
    id: `certification-${program.id}`,
    label: `Certificación de aspirantes (${summary.grandTotal})`,
    type: 'certification',
    aspectFit: 'contain',
    certification: summary,
  };
}

export function buildSceneFromCue(
  cue: Cue,
  ctx: {
    blockId?: string;
    assetsById: Map<string, Asset>;
    slidesById: Map<string, Slide>;
    candidatesById: Map<string, Candidate>;
    songsById: Map<string, Song>;
    hymnalItemsById: Map<string, HymnalMediaItem>;
    program?: Program | null;
    allCandidates?: Candidate[];
    defaultAspectFit?: 'contain' | 'cover';
  }
): ScenePayload {
  const extra = { sourceCueId: cue.id, sourceBlockId: ctx.blockId };
  const fit = cue.aspectFit ?? ctx.defaultAspectFit ?? 'contain';

  if (cue.hymnalItemId) {
    const hItem = ctx.hymnalItemsById.get(cue.hymnalItemId);
    if (hItem) {
      return { ...buildSceneFromHymnalItem(hItem, fit), ...extra };
    }
  }

  if (cue.type === 'asset' || cue.type === 'audio') {
    const asset = cue.assetId ? ctx.assetsById.get(cue.assetId) : undefined;
    if (asset) {
      return buildSceneFromAsset(asset, fit, extra);
    }
    return {
      id: `cue-missing-${cue.id}`,
      label: cue.title,
      type: 'manual-text',
      aspectFit: 'contain',
      manualText: cue.manualText ?? {
        title: cue.title,
        subtitle: 'Recurso pendiente de vincular',
        body: cue.notes || 'Vincula un archivo local o selecciona un recurso disponible para este cue.',
        sourcePages: cue.sourcePages ?? [],
      },
      missingWarning: `Recurso pendiente: ${cue.title}`,
      ...extra,
    };
  }

  if (cue.type === 'slide' && cue.slideId) {
    const slide = ctx.slidesById.get(cue.slideId);
    if (slide) return buildSceneFromSlide(slide, extra);
  }

  if (cue.type === 'candidate' && cue.candidateId) {
    const cand = ctx.candidatesById.get(cue.candidateId);
    if (cand) return { ...buildSceneFromCandidate(cand, ctx.assetsById, ctx.program), ...extra };
  }

  if (cue.type === 'certification' && ctx.program) {
    return {
      ...buildSceneFromCertification(ctx.program, ctx.allCandidates ?? []),
      ...extra,
    };
  }

  if (cue.type === 'bible' && cue.bibleReference && cue.bibleText) {
    return {
      ...buildSceneFromBible({
        reference: cue.bibleReference,
        versionName: cue.bibleVersionName || 'Biblia local',
        text: cue.bibleText,
        style: cue.bibleStyle,
      }),
      ...extra,
    };
  }

  if (cue.type === 'youtube' && cue.youtubeId) {
    return {
      ...buildSceneFromYouTube({
        videoId: cue.youtubeId,
        title: cue.title,
        embedUrl: `https://www.youtube-nocookie.com/embed/${cue.youtubeId}?rel=0&modestbranding=1&playsinline=1`,
        originalUrl: `https://www.youtube.com/watch?v=${cue.youtubeId}`,
      }),
      ...extra,
    };
  }

  if (cue.type === 'pdf-page' && (cue.pdfAssetId || cue.assetId)) {
    return {
      ...buildSceneFromPdfPage({
        assetId: (cue.pdfAssetId || cue.assetId)!,
        title: cue.title,
        pageNumber: cue.pdfPage ?? 1,
      }),
      ...extra,
    };
  }

  if (cue.type === 'song' && cue.songId) {
    const song = ctx.songsById.get(cue.songId);
    if (song) return { ...buildSceneFromSongSection(song, cue.songVerseIndex ?? 0), ...extra };
  }

  if (cue.type === 'black') {
    return { id: `cue-black-${cue.id}`, label: cue.title, type: 'black', aspectFit: 'contain', ...extra };
  }

  return buildSceneFromManualText(
    cue.manualText ?? {
      title: cue.title,
      body: cue.notes || '',
      sourcePages: cue.sourcePages ?? [],
    },
    { id: `cue-text-${cue.id}`, ...extra }
  );
}
