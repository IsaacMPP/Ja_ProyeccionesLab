import type {
  Asset,
  Candidate,
  CeremonyTypeId,
  ClubId,
  ConfirmedVariants,
  Cue,
  PreflightReport,
  Program,
  ProgramBlock,
  VenueType,
} from './types';
import {
  CEREMONY_CLUB_ORDER,
  CLUB_CLASSES,
  CLUB_LABELS,
  MANUAL_TEXTS,
} from '../data/catalog';
import { CEREMONY_TEMPLATES, TEMPLATE_VERSION } from '../data/templates';
import { generateId, normalizeSearchText } from './utils';

// =============================================================================
// 1. MOTOR NORMATIVO DE HONORES A BANDERAS (Sección 3 — UMSE 2026 pp. 31–37)
// =============================================================================

export interface BuildHonorsOptions {
  venue: VenueType;
  ceremonyType: CeremonyTypeId;
  enabledClubs: ClubId[];
  variants?: ConfirmedVariants;
  includeClosingPrayer?: boolean;
  /** Available assets map (optional) to know if ja.legion image is linked or use manual text fallback */
  availableAssetIds?: Set<string>;
}

/**
 * Generates the exact subcue sequence for Honores according to UMSE 2026 pp. 31–37 & p. 27.
 * Strictly enforces:
 * - Order: México -> Biblia -> Entrada Banderas MJ -> JA -> GM -> Conquistadores -> Aventureros -> Oración
 * - Inside vs Outside church for Mexico march & anthem
 * - Explicit march confirmation for Investidura (p. 27 vs p. 34) — never silent substitution
 * - LJ rule (p. 35): Voto a la Biblia + Legión de Honor (configurable placement)
 * - GM rule (p. 36): Legión de Honor ONLY in Investidura (independent of LJ)
 * - Partial clubs: exclude absent clubs while preserving relative order
 * - NEVER auto-inserts free resources (gm.voto, gm.blanco, gm.lema, ja.mision, ja.canto_fiel)
 */
export function buildHonorsSubcues(opts: BuildHonorsOptions): Cue[] {
  const {
    venue,
    ceremonyType,
    enabledClubs,
    variants = {},
    includeClosingPrayer = true,
    availableAssetIds,
  } = opts;

  const isInvestidura = ceremonyType === 'investidura';
  const hasLJ = enabledClubs.includes('lj');
  const hasGM = enabledClubs.includes('gm');
  const hasCO = enabledClubs.includes('conquistadores');
  const hasAV = enabledClubs.includes('aventureros');

  const cues: Cue[] = [];
  let order = 1;
  const pushCue = (cue: Omit<Cue, 'order'>) => {
    cues.push({ ...cue, order: order++ });
  };

  // --- 1. Entrada de Bandera de México ---
  let mexicoMarchAssetId: string;
  let mexicoMarchLabel: string;
  let mexicoMarchNote: string;

  if (isInvestidura) {
    // Discrepancy between p. 27 (Toque de bandera) and p. 34 (Dios Guarde a México sin cantarse inside)
    const chosen = variants.mexicoEntranceMarch;
    if (chosen === 'dios-guarde-instrumental') {
      mexicoMarchAssetId = 'mx.marcha_interior';
      mexicoMarchLabel = 'Entrada Bandera de México — Instrumental «Dios Guarde a México» (confirmado)';
      mexicoMarchNote =
        'Confirmado por responsable (regla interior p. 34). Órdenes privadas: Atención firmes ya → Flancos al centro ya → Saludar ya → Audio de fondo mientras pasa la bandera → Firmes ya → Flancos al frente ya → Se presenta la bandera.';
    } else if (chosen === 'toque-bandera') {
      mexicoMarchAssetId = 'mx.toque';
      mexicoMarchLabel = 'Entrada Bandera de México — Toque de Bandera (confirmado)';
      mexicoMarchNote =
        'Confirmado por responsable (Investidura p. 27). Órdenes privadas: Atención firmes ya → Flancos al centro ya → Saludar ya → Toque de Bandera → Firmes ya → Flancos al frente ya → Se presenta la bandera.';
    } else {
      // Explicit unconfirmed choice — pick the literal Investidura p. 27 reference ID and warn operator
      mexicoMarchAssetId = venue === 'outside' ? 'mx.toque' : 'mx.toque';
      mexicoMarchLabel = 'Entrada Bandera de México — [CONFIRMAR MARCHA: p. 27 vs. p. 34]';
      mexicoMarchNote =
        'ATENCIÓN: p. 27 (Investidura) indica «Toque de Bandera» y p. 34 (dentro de iglesia) indica «Dios Guarde a México» sin cantarse. Confirmar marcha con el responsable local; NO sustituir silenciosamente.';
    }
  } else if (venue === 'inside') {
    mexicoMarchAssetId = 'mx.marcha_interior';
    mexicoMarchLabel = 'Entrada Bandera de México — Instrumental «Dios Guarde a México» (dentro de iglesia)';
    mexicoMarchNote =
      'Manual p. 34 (dentro de la iglesia): «Dios Guarde a México» sin cantarse. Órdenes privadas: Atención firmes ya → Flancos al centro ya → Saludar ya → Firmes ya → Flancos al frente ya → Se presenta la bandera.';
  } else {
    mexicoMarchAssetId = 'mx.toque';
    mexicoMarchLabel = 'Entrada Bandera de México — Toque de Bandera (fuera de iglesia)';
    mexicoMarchNote =
      'Manual p. 34 (fuera de la iglesia): «Toque de Bandera». Órdenes privadas: Atención firmes ya → Flancos al centro ya → Saludar ya → Firmes ya → Flancos al frente ya → Se presenta la bandera.';
  }

  pushCue({
    id: 'hon-mx-entrada',
    title: mexicoMarchLabel,
    type: 'audio',
    assetId: mexicoMarchAssetId,
    clubTag: 'mexico',
    notes: mexicoMarchNote,
    sourcePages: isInvestidura ? [27, 34] : [34],
    advancePolicy: 'manual',
    enabled: true,
  });

  // --- 2. Honores a México: Juramento + Canto/Himno ---
  pushCue({
    id: 'hon-mx-juramento',
    title: 'México — Juramento a la Bandera',
    type: 'asset',
    assetId: 'mx.juramento',
    manualText: MANUAL_TEXTS.juramentoMexico,
    clubTag: 'mexico',
    notes:
      'Manual p. 34: Al decir “te prometemos”, todos extienden el brazo en dirección a la bandera. Al terminar: “Firmes ya”.',
    sourcePages: [34],
    advancePolicy: 'manual',
    enabled: true,
  });

  if (venue === 'inside') {
    pushCue({
      id: 'hon-mx-canto',
      title: 'México — Canto «Dios guarde a México» (dentro de iglesia)',
      type: 'asset',
      assetId: 'mx.dios',
      clubTag: 'mexico',
      notes:
        'Manual p. 34: Dentro de la Iglesia se entona «Dios Guarde a México». Luego saludo y entrega de bandera (el abanderado deja de saludar cuando se da la vuelta el que lleva la bandera).',
      sourcePages: [34],
      advancePolicy: 'manual',
      enabled: true,
    });
  } else {
    pushCue({
      id: 'hon-mx-himno',
      title: 'México — Himno Nacional Mexicano (fuera de iglesia)',
      type: 'asset',
      assetId: 'mx.himno',
      clubTag: 'mexico',
      notes:
        'Manual p. 34: Fuera de la Iglesia se entona el «Himno Nacional Mexicano». Luego saludo y entrega de bandera.',
      sourcePages: [34],
      advancePolicy: 'manual',
      enabled: true,
    });
  }

  // --- 3. Entrada de la Biblia ---
  pushCue({
    id: 'hon-biblia-entrada',
    title: 'Entrada de la Biblia (instrumental de marcha)',
    type: 'audio',
    assetId: 'biblia.marcha',
    clubTag: 'biblia',
    notes:
      'Manual pp. 34–35: Atención Firmes ya → Flancos al Centro ya → Saludar ya (mano derecha empuñada sobre el pecho a la altura del corazón; entra con instrumental de marcha) → Se presenta la Biblia.',
    sourcePages: [34, 35],
    advancePolicy: 'manual',
    enabled: true,
  });

  // --- 4. Voto a la Biblia ---
  const ljBibliaNote = hasLJ
    ? ' AVISO LJ (p. 35): En toda actividad de Líderes Juveniles (incluida Sociedad de Jóvenes) se dicen el Voto a la Biblia y la Legión de Honor.'
    : '';
  pushCue({
    id: 'hon-biblia-voto',
    title: 'Biblia — Voto a la Biblia',
    type: 'asset',
    assetId: 'ja.biblia',
    manualText: MANUAL_TEXTS.votoBiblia,
    clubTag: 'biblia',
    notes:
      'Manual p. 35: Quien recita toma la Biblia con mano izquierda y coloca mano derecha sobre ella. Los demás colocan mano derecha empuñada a la altura del corazón. Al terminar: Firmes ya.' +
      ljBibliaNote,
    sourcePages: [35],
    advancePolicy: 'manual',
    enabled: true,
  });

  // Helper to construct a Legion of Honor cue (uses linked image if available, otherwise faithful manual text slide)
  const makeLegionCue = (id: string, title: string, clubTag: 'ja' | 'gm' | 'lj', note: string, pages: number[]): Omit<Cue, 'order'> => {
    const hasLinkedImage = availableAssetIds?.has('ja.legion') ?? false;
    return {
      id,
      title,
      type: hasLinkedImage ? 'asset' : 'text',
      assetId: 'ja.legion',
      manualText: MANUAL_TEXTS.legionHonor,
      clubTag,
      notes: note,
      sourcePages: pages,
      advancePolicy: 'manual',
      enabled: true,
    };
  };

  const ljPlacement = variants.ljLegionPlacement ?? 'after-ja-ideals';
  const coordinateLegion = variants.coordinateGmLjLegion ?? 'separate-both';
  const shouldIncludeLjLegion = hasLJ;
  const shouldIncludeGmLegion = hasGM && isInvestidura;

  // Optional LJ Legion placement right after Biblia if operator chose 'after-biblia'
  if (shouldIncludeLjLegion && ljPlacement === 'after-biblia') {
    pushCue(
      makeLegionCue(
        'hon-lj-legion',
        'Líderes Juveniles — Legión de Honor (regla LJ p. 35)',
        'lj',
        'Manual p. 35: En toda actividad de Líderes Juveniles se dice el Voto a la Biblia y la Legión de Honor (ubicación ajustada tras Biblia). Al decir “prometiendo”, mano derecha abierta a la altura del corazón; al terminar, firmes.',
        [35, 36]
      )
    );
  }

  // --- 5. Entrada de Banderas del Ministerio Juvenil ---
  const mjParticipatingNames: string[] = [];
  if (hasLJ) mjParticipatingNames.push('Jóvenes Adventistas (JA)');
  if (hasGM) mjParticipatingNames.push('Guías Mayores');
  if (hasCO) mjParticipatingNames.push('Conquistadores');
  if (hasAV) mjParticipatingNames.push('Aventureros');

  if (mjParticipatingNames.length > 0) {
    const entryModeNote =
      mjParticipatingNames.length <= 2
        ? `Están presentes ${mjParticipatingNames.length} bandera(s) MJ (p. 34 especifica entrada conjunta cuando están todas o más de dos; modo configurado: ${variants.mjFlagsEntryMode === 'individual' ? 'individual' : 'conjunto'}). `
        : 'Manual pp. 34–35: Entran todas las banderas del MJ juntas en orden: ';

    pushCue({
      id: 'hon-mj-entrada',
      title: `Entrada de Banderas del MJ (${mjParticipatingNames.join(', ')})`,
      type: 'audio',
      assetId: 'audio.banderas',
      clubTag: 'ja',
      notes:
        `${entryModeNote}${mjParticipatingNames.join(' → ')}. ` +
        'Órdenes privadas: Atención Firmes ya → Flancos al Centro ya → Saludar ya (palma extendida y dedos juntos sobre el pecho a la altura del corazón) → Entran banderas y se colocan frente al pleno → Atención Firmes ya. Ver ubicación en plataforma pp. 31–33.',
      sourcePages: [31, 32, 33, 34, 35],
      advancePolicy: 'manual',
      enabled: true,
    });
  }

  // --- 6. Bandera JA (si participa LJ o hay banderas MJ con JA) ---
  if (hasLJ) {
    if (shouldIncludeLjLegion && ljPlacement === 'before-ja-ideals') {
      pushCue(
        makeLegionCue(
          'hon-lj-legion',
          'Líderes Juveniles — Legión de Honor (regla LJ p. 35)',
          'lj',
          'Manual p. 35: En toda actividad de Líderes Juveniles se dice la Legión de Honor (ubicación configurable antes de ideales JA). Al decir “prometiendo”, mano derecha abierta al corazón; luego firmes.',
          [35, 36]
        )
      );
    }

    pushCue({
      id: 'hon-ja-voto',
      title: 'JA — Voto JA',
      type: 'asset',
      assetId: 'ja.voto',
      manualText: MANUAL_TEXTS.votoJA,
      clubTag: 'lj',
      notes: 'Manual p. 35: Al decir “prometo”, mano derecha a la altura del corazón; al terminar, firmes.',
      sourcePages: [35],
      advancePolicy: 'manual',
      enabled: true,
    });

    pushCue({
      id: 'hon-ja-blanco',
      title: 'JA — Blanco JA',
      type: 'asset',
      assetId: 'ja.blanco',
      manualText: MANUAL_TEXTS.blancoJA,
      clubTag: 'lj',
      notes: 'Manual p. 35: “El mensaje del advenimiento a todo el mundo en mi generación”.',
      sourcePages: [35],
      advancePolicy: 'manual',
      enabled: true,
    });

    pushCue({
      id: 'hon-ja-lema',
      title: 'JA — Lema JA',
      type: 'asset',
      assetId: 'ja.lema',
      manualText: MANUAL_TEXTS.lemaJA,
      clubTag: 'lj',
      notes: 'Manual pp. 35–36: “El amor de Cristo me motiva”. Saludo y entrega de bandera JA (el abanderado deja de saludar cuando se da la vuelta quien lleva la bandera).',
      sourcePages: [35, 36],
      advancePolicy: 'manual',
      enabled: true,
    });

    if (shouldIncludeLjLegion && ljPlacement === 'after-ja-ideals') {
      pushCue(
        makeLegionCue(
          'hon-lj-legion',
          'Líderes Juveniles — Legión de Honor (regla LJ p. 35)',
          'lj',
          'Manual p. 35: En toda actividad de Líderes Juveniles se dice el Voto a la Biblia y la Legión de Honor. (El manual no fija su ubicación exacta dentro del bloque JA; editable por el operador). Al decir “prometiendo”, mano derecha abierta al corazón; luego firmes.',
          [35, 36]
        )
      );
    }
  }

  // --- 7. Bandera de Guías Mayores ---
  if (hasGM) {
    // STRICT RULE p. 36: GM uses Legion of Honor ONLY in Investidura!
    if (shouldIncludeGmLegion) {
      const skipBecauseCoordinated =
        shouldIncludeLjLegion && coordinateLegion === 'coordinated-once';
      if (!skipBecauseCoordinated) {
        pushCue(
          makeLegionCue(
            'hon-gm-legion',
            'Guías Mayores — Legión de Honor (solo en investidura, p. 36)',
            'gm',
            'Manual p. 36: Los Guías Mayores utilizan la Legión de Honor SOLAMENTE en investiduras (regla independiente de LJ). Al decir “prometiendo”, mano derecha abierta a la altura del corazón; al terminar, firmes.',
            [36]
          )
        );
      } else {
        pushCue({
          id: 'hon-gm-legion-coord-note',
          title: 'Guías Mayores — Nota: Legión de Honor coordinada con LJ',
          type: 'note',
          clubTag: 'gm',
          notes:
            'El responsable confirmó coordinar la Legión de Honor en una sola recitación con LJ (reglas pp. 35 y 36 vigentes).',
          sourcePages: [35, 36],
          advancePolicy: 'manual',
          enabled: true,
        });
      }
    }

    pushCue({
      id: 'hon-gm-himno',
      title: 'Guías Mayores — Himno «Guías Mayores»',
      type: 'asset',
      assetId: 'gm.himno',
      clubTag: 'gm',
      notes:
        'Manual p. 36: Atención Firmes ya → Se entona el himno «Guías Mayores» → Saludo y entrega de bandera. (NOTA: gm.voto, gm.blanco y gm.lema son recursos libres, NO obligatorios en honores).',
      sourcePages: [36],
      advancePolicy: 'manual',
      enabled: true,
    });
  }

  // --- 8. Bandera de Conquistadores ---
  if (hasCO) {
    pushCue({
      id: 'hon-co-voto',
      title: 'Conquistadores — Voto del Conquistador',
      type: 'asset',
      assetId: 'co.voto',
      manualText: MANUAL_TEXTS.votoConquistadores,
      clubTag: 'conquistadores',
      notes: 'Manual p. 36: Al decir el voto, mano derecha extendida a la altura del corazón; al terminar, firmes.',
      sourcePages: [36],
      advancePolicy: 'manual',
      enabled: true,
    });

    pushCue({
      id: 'hon-co-ley',
      title: 'Conquistadores — Ley del Conquistador',
      type: 'asset',
      assetId: 'co.ley',
      manualText: MANUAL_TEXTS.leyConquistadores,
      clubTag: 'conquistadores',
      notes: 'Manual p. 36: Recitación de la Ley del Conquistador.',
      sourcePages: [36],
      advancePolicy: 'manual',
      enabled: true,
    });

    pushCue({
      id: 'hon-co-himno',
      title: 'Conquistadores — Himno «Conquistadores»',
      type: 'asset',
      assetId: 'co.himno',
      clubTag: 'conquistadores',
      notes: 'Manual p. 36: Atención Firmes ya → Se entona el himno «Conquistadores» → Saludo y entrega de bandera.',
      sourcePages: [36],
      advancePolicy: 'manual',
      enabled: true,
    });
  }

  // --- 9. Bandera de Aventureros ---
  if (hasAV) {
    pushCue({
      id: 'hon-av-voto',
      title: 'Aventureros — Voto de Aventureros',
      type: 'asset',
      assetId: 'av.voto',
      manualText: MANUAL_TEXTS.votoAventureros,
      clubTag: 'aventureros',
      notes: 'Manual p. 37: Al decir el voto, mano derecha extendida a la altura del corazón; al terminar, firmes.',
      sourcePages: [37],
      advancePolicy: 'manual',
      enabled: true,
    });

    pushCue({
      id: 'hon-av-ley',
      title: 'Aventureros — Ley de Aventureros',
      type: 'asset',
      assetId: 'av.ley',
      manualText: MANUAL_TEXTS.leyAventureros,
      clubTag: 'aventureros',
      notes: 'Manual p. 37: Recitación de la Ley de Aventureros.',
      sourcePages: [37],
      advancePolicy: 'manual',
      enabled: true,
    });

    pushCue({
      id: 'hon-av-himno',
      title: 'Aventureros — Himno «Aventureros»',
      type: 'asset',
      assetId: 'av.himno',
      clubTag: 'aventureros',
      notes: 'Manual p. 37: Atención Firmes ya → Se entona el himno «Aventureros» → Saludo y entrega de bandera.',
      sourcePages: [37],
      advancePolicy: 'manual',
      enabled: true,
    });
  }

  // --- 10. Oración (cierre de honores) ---
  if (includeClosingPrayer) {
    pushCue({
      id: 'hon-oracion',
      title: 'Oración (cierre de honores — todos se sientan)',
      type: 'note',
      notes:
        'En Apertura (p. 7), Pañoletas (p. 12) e Investidura (p. 27): Oración dirigida por un Conquistador. Al finalizar, todos se sientan.',
      sourcePages: [7, 12, 27],
      advancePolicy: 'manual',
      enabled: true,
    });
  }

  return cues;
}

// =============================================================================
// 2. GENERADOR DE PROGRAMAS DESDE PLANTILLAS INMUTABLES UMSE-2026
// =============================================================================

export interface CreateProgramInput {
  title: string;
  date: string;
  church: string;
  district: string;
  association?: string;
  theme?: string;
  venue: VenueType;
  enabledClubs: ClubId[];
  templateId: CeremonyTypeId;
  confirmedVariants?: ConfirmedVariants;
  availableAssetIds?: Set<string>;
}

/**
 * Produces a deep-cloned, editable Program from an immutable UMSE-2026 template,
 * applying venue, participating clubs, and confirmed normative variants without mutating the template.
 */
export function generateProgramFromTemplate(input: CreateProgramInput): Program {
  const template = CEREMONY_TEMPLATES[input.templateId];
  const now = new Date().toISOString();
  const variants: ConfirmedVariants = { ...(input.confirmedVariants ?? {}) };

  const enabledClubsSet = new Set(input.enabledClubs);

  // Deep clone blocks from immutable template
  const blocks: ProgramBlock[] = [];
  for (const rawBlock of template.immutableBlocks) {
    const block: ProgramBlock = {
      ...rawBlock,
      sourcePages: rawBlock.sourcePages ? [...rawBlock.sourcePages] : undefined,
      subcues: rawBlock.subcues.map((c) => ({
        ...c,
        sourcePages: c.sourcePages ? [...c.sourcePages] : undefined,
        manualText: c.manualText ? { ...c.manualText, sourcePages: [...c.manualText.sourcePages] } : undefined,
      })),
      modifiedFromTemplate: false,
    };

    // Filter out subcues belonging to clubs NOT participating (preserving relative order — T17)
    if (block.subcues.length > 0) {
      block.subcues = block.subcues.filter((cue) => {
        if (!cue.clubTag) return true;
        if (cue.clubTag === 'mexico' || cue.clubTag === 'biblia' || cue.clubTag === 'ja') return true;
        return enabledClubsSet.has(cue.clubTag);
      });
    }

    // Partial club handling for club-specific top-level blocks in Investidura & Apertura
    if (input.templateId === 'investidura') {
      if ((block.id === 'inv-06' || block.id === 'inv-07') && !enabledClubsSet.has('aventureros')) {
        continue; // Omit Aventureros video & special song if Aventureros do not participate
      }
      if ((block.id === 'inv-08' || block.id === 'inv-09' || block.id === 'inv-16') && !enabledClubsSet.has('conquistadores')) {
        continue; // Omit Conquistadores video, special song & Barra de Buena Conducta if CO not participating
      }
      // Apply Video Conquistadores confirmed duration (1 vs 3 min)
      if (block.id === 'inv-08' && variants.conquistadoresVideoMinutes) {
        block.plannedMinutes = variants.conquistadoresVideoMinutes;
      }
      // Apply Clases Agrupadas SINGLE location (p. 29 vs p. 24 — T16)
      const groupedLoc = variants.clasesAgrupadasLocation ?? 'end-of-investidura';
      if (block.id === 'inv-14' && groupedLoc === 'end-of-investidura' && enabledClubsSet.has('gm')) {
        block.subcues.push({
          id: 'inv-14-clases-agrupadas',
          order: block.subcues.length + 1,
          title: 'Clases Agrupadas (ubicación elegida: final de Investidura, p. 29)',
          type: 'note',
          clubTag: 'gm',
          notes:
            'Manual p. 29: Al finalizar Aventureros, el director de Guías Mayores invita a investir a los GM que concluyeron Clases Agrupadas. (Ubicación única: no se repite en Reconocimientos).',
          sourcePages: [29],
          advancePolicy: 'manual',
          enabled: true,
        });
      }
      if (block.id === 'inv-17' && groupedLoc === 'recognitions' && enabledClubsSet.has('gm')) {
        block.subcues.push({
          id: 'inv-17-clases-agrupadas',
          order: block.subcues.length + 1,
          title: 'Clases Agrupadas (ubicación elegida: Reconocimientos, p. 24)',
          type: 'note',
          clubTag: 'gm',
          notes:
            'Manual p. 24: La entrega de botones de Clases Agrupadas se realiza en el espacio de reconocimientos. (Ubicación única: no se repite en Investidura).',
          sourcePages: [24],
          advancePolicy: 'manual',
          enabled: true,
        });
      }
      // Apply confirmed exit march for Salida de Banderas (p. 30 vs p. 34)
      if (block.id === 'inv-19') {
        const exitChoice = variants.mexicoExitMarch ?? variants.mexicoEntranceMarch;
        const exitCue = block.subcues.find((c) => c.id === 'inv-19-c1');
        if (exitCue && exitChoice) {
          exitCue.type = 'audio';
          exitCue.assetId =
            exitChoice === 'dios-guarde-instrumental' ? 'mx.marcha_interior' : 'mx.toque';
          exitCue.title =
            exitChoice === 'dios-guarde-instrumental'
              ? 'Salida Bandera de México — Instrumental «Dios Guarde a México» (confirmado)'
              : 'Salida Bandera de México — Toque de Bandera (confirmado)';
        }
      }
    }

    if (input.templateId === 'apertura') {
      if (block.id === 'ap-07' && !enabledClubsSet.has('gm')) continue;
      if (block.id === 'ap-13' && !enabledClubsSet.has('aventureros')) continue;
    }

    if (input.templateId === 'panoletas') {
      if (block.id === 'pa-06' && variants.includePanoletasExplanationSubblock === false) {
        block.enabled = false;
      }
    }

    // Populate Honors subcues for ceremonies with a Honores block
    // Note: Dia Conquistador Opción 2 does NOT have a Honores block — it already has Himno/Voto/Ley!
    const isHonorsBlock =
      block.id === 'ap-04' ||
      block.id === 'pa-04' ||
      block.id === 'inv-04' ||
      block.id === 'hon-01' ||
      block.id === 'avcd-03' ||
      block.id === 'co1-07';

    if (isHonorsBlock) {
      const includePrayer =
        input.templateId === 'apertura' ||
        input.templateId === 'panoletas' ||
        input.templateId === 'investidura' ||
        input.templateId === 'honores';

      block.subcues = buildHonorsSubcues({
        venue: input.venue,
        ceremonyType: input.templateId,
        enabledClubs: input.enabledClubs,
        variants,
        includeClosingPrayer: includePrayer,
        availableAssetIds: input.availableAssetIds,
      });
    }

    // Re-number subcues cleanly
    block.subcues = block.subcues.map((c, idx) => ({ ...c, order: idx + 1 }));
    blocks.push(block);
  }

  // Re-number top-level blocks cleanly
  const orderedBlocks = blocks.map((b, idx) => ({ ...b, order: idx + 1 }));

  return {
    id: generateId('prog'),
    title: input.title.trim() || template.title,
    date: input.date,
    church: input.church.trim(),
    district: input.district.trim(),
    association: input.association?.trim() || undefined,
    theme: input.theme?.trim() || undefined,
    venue: input.venue,
    enabledClubs: [...input.enabledClubs],
    templateId: input.templateId,
    templateVersion: TEMPLATE_VERSION,
    printedTotalMinutes: template.printedTotalMinutes,
    blocks: orderedBlocks,
    confirmedVariants: variants,
    createdAt: now,
    updatedAt: now,
  };
}

// =============================================================================
// 3. CÁLCULO DE TIEMPOS Y PREFLIGHT (T14, T15)
// =============================================================================

export interface ProgramDurationSummary {
  computedMinutes: number | null;
  printedMinutes: number | null;
  hasDiscrepancy: boolean;
  discrepancyNote?: string;
}

/**
 * Calculates total minutes strictly from enabled top-level blocks.
 * Subcues inherit block duration and NEVER add extra minutes.
 * Returns null if no block has plannedMinutes (e.g. World Days).
 */
export function calculateProgramDuration(program: Program): ProgramDurationSummary {
  const enabledBlocks = program.blocks.filter((b) => b.enabled);
  const timedBlocks = enabledBlocks.filter((b) => typeof b.plannedMinutes === 'number');

  if (timedBlocks.length === 0) {
    return {
      computedMinutes: null,
      printedMinutes: program.printedTotalMinutes,
      hasDiscrepancy: false,
    };
  }

  const computedMinutes = timedBlocks.reduce((acc, b) => acc + (b.plannedMinutes ?? 0), 0);
  const printedMinutes = program.printedTotalMinutes;
  const hasDiscrepancy =
    printedMinutes !== null && computedMinutes !== printedMinutes;

  let discrepancyNote: string | undefined;
  if (hasDiscrepancy && printedMinutes !== null) {
    discrepancyNote = `Suma calculada: ${computedMinutes} min vs. total impreso en manual: ${printedMinutes} min.`;
  }

  return {
    computedMinutes,
    printedMinutes,
    hasDiscrepancy,
    discrepancyNote,
  };
}

export function runPreflightCheck(program: Program, assets: Asset[]): PreflightReport {
  const assetMap = new Map(assets.map((a) => [a.id, a]));
  const missingAssets: PreflightReport['missingAssets'] = [];
  let totalCues = 0;

  for (const block of program.blocks) {
    if (!block.enabled) continue;
    for (const cue of block.subcues) {
      if (!cue.enabled) continue;
      totalCues++;
      if (cue.assetId) {
        const asset = assetMap.get(cue.assetId);
        // If cue is 'text' with manualText fallback (e.g. Legión de Honor using faithful manual text),
        // still report missing official image if it's an asset/audio cue, or info if missing.
        const isMissing = !asset || asset.status !== 'available';
        if (isMissing && (cue.type === 'asset' || cue.type === 'audio' || cue.type === 'pdf-page')) {
          missingAssets.push({
            blockId: block.id,
            blockTitle: block.title,
            cueId: cue.id,
            cueTitle: cue.title,
            assetId: cue.assetId,
            displayName: asset?.displayName ?? cue.assetId,
            relativePath: asset?.relativePath,
          });
        }
      }
    }
  }

  const unconfirmedDiscrepancies: PreflightReport['unconfirmedDiscrepancies'] = [];
  if (program.templateId === 'investidura') {
    if (!program.confirmedVariants.mexicoEntranceMarch) {
      unconfirmedDiscrepancies.push({
        id: 'investidura-mexico-march',
        title: 'Confirmar marcha de Bandera de México en Investidura (p. 27/30 vs. p. 34)',
        sourcePages: [27, 30, 34],
      });
    }
    if (!program.confirmedVariants.clasesAgrupadasLocation && program.enabledClubs.includes('gm')) {
      unconfirmedDiscrepancies.push({
        id: 'investidura-clases-agrupadas',
        title: 'Confirmar ubicación única de Clases Agrupadas (p. 24 vs. p. 29)',
        sourcePages: [24, 29],
      });
    }
  }

  const duration = calculateProgramDuration(program);

  return {
    programId: program.id,
    totalBlocks: program.blocks.length,
    enabledBlocks: program.blocks.filter((b) => b.enabled).length,
    totalCues,
    missingAssets,
    unconfirmedDiscrepancies,
    computedMinutes: duration.computedMinutes,
    printedMinutes: duration.printedMinutes,
    durationDiscrepancyNote: duration.discrepancyNote,
    readyToGoLive: missingAssets.length === 0 && unconfirmedDiscrepancies.length === 0,
  };
}

// =============================================================================
// 4. ORDENAMIENTO DE ASPIRANTES Y GENERACIÓN DE CUES DE INVESTIDURA / PAÑOLETAS
// =============================================================================

const CLASS_ORDER_MAP = new Map<string, number>(
  CLUB_CLASSES.map((c) => [c.id, c.order])
);

/**
 * Orders candidates strictly following UMSE 2026 pp. 12 & 28–29:
 * 1. Líderes Juveniles
 * 2. Guías Mayores
 * 3. Conquistadores (Amigo -> Compañero -> Explorador -> Orientador -> Viajero -> Guía)
 * 4. Aventureros (Corderitos -> Aves -> Abejitas -> Rayitos de Sol -> Constructores -> Manos Ayudadoras)
 * Within each class: manual displayOrder, then alphabetical name.
 */
export function orderCandidatesForCeremony(candidates: Candidate[]): Candidate[] {
  return [...candidates].sort((a, b) => {
    const clubA = CEREMONY_CLUB_ORDER.indexOf(a.ministry);
    const clubB = CEREMONY_CLUB_ORDER.indexOf(b.ministry);
    if (clubA !== clubB) return clubA - clubB;

    const classA = a.classId ? (CLASS_ORDER_MAP.get(a.classId) ?? 99) : 99;
    const classB = b.classId ? (CLASS_ORDER_MAP.get(b.classId) ?? 99) : 99;
    if (classA !== classB) return classA - classB;

    if (a.displayOrder !== b.displayOrder) return a.displayOrder - b.displayOrder;
    return a.fullName.localeCompare(b.fullName, 'es-MX');
  });
}

export function buildCertificationSummary(
  candidates: Candidate[],
  program: Pick<Program, 'title' | 'church' | 'association' | 'date'>
) {
  const classInvestCandidates = orderCandidatesForCeremony(
    candidates.filter((c) => c.category === 'clase')
  );
  const classLabelMap = new Map(CLUB_CLASSES.map((c) => [c.id, c.name]));

  const countsByMinistry = CEREMONY_CLUB_ORDER.map((ministry) => {
    const list = classInvestCandidates.filter((c) => c.ministry === ministry);
    const byClassMap = new Map<string, number>();
    for (const cand of list) {
      const cname = cand.classId ? (classLabelMap.get(cand.classId) ?? cand.classId) : CLUB_LABELS[ministry];
      byClassMap.set(cname, (byClassMap.get(cname) ?? 0) + 1);
    }
    return {
      ministry,
      label: CLUB_LABELS[ministry],
      total: list.length,
      byClass: Array.from(byClassMap.entries()).map(([className, count]) => ({ className, count })),
    };
  }).filter((m) => m.total > 0);

  return {
    eventTitle: program.title,
    church: program.church || 'Iglesia Adventista del Séptimo Día',
    association: program.association,
    year: (program.date || new Date().toISOString()).slice(0, 4),
    countsByMinistry,
    grandTotal: classInvestCandidates.length,
    disclaimer: 'Conteo operativo de aspirantes registrados · Certificación humana a cargo de directores y pastor oficiante (Manual UMSE p. 28).',
  };
}

/**
 * Integrates event candidates into the corresponding Investidura or Pañoletas program blocks
 * while respecting the single Clases Agrupadas location rule (T16) and Barra de Buena Conducta (Conquistadores only).
 */
export function syncCandidatesIntoProgram(program: Program, candidates: Candidate[]): Program {
  const eventCandidates = candidates.filter((c) => c.eventId === program.id);
  const orderedAll = orderCandidatesForCeremony(eventCandidates);

  const claseCands = orderedAll.filter((c) => c.category === 'clase');
  const panoletaCands = orderedAll.filter((c) => c.category === 'panoleta');
  const agrupadasCands = orderedAll.filter((c) => c.category === 'clases-agrupadas');
  const barraCands = orderedAll.filter(
    (c) => c.category === 'barra-buena-conducta' && c.ministry === 'conquistadores'
  );
  // Estrellas de servicio: Conquistadores BEFORE Aventureros (p. 30)
  const estrellaCands = orderedAll
    .filter((c) => c.category === 'estrella-servicio')
    .sort((a, b) => {
      const rank = (m: ClubId) => (m === 'conquistadores' ? 1 : m === 'aventureros' ? 2 : 3);
      return rank(a.ministry) - rank(b.ministry) || a.displayOrder - b.displayOrder;
    });

  const groupedLoc = program.confirmedVariants.clasesAgrupadasLocation ?? 'end-of-investidura';
  const classLabelMap = new Map(CLUB_CLASSES.map((c) => [c.id, c.name]));

  const toCandidateCue = (cand: Candidate, idx: number, prefix: string): Cue => {
    const classLabel = cand.classId ? classLabelMap.get(cand.classId) : undefined;
    const suffix = classLabel ? ` · ${classLabel}${cand.advanced ? ' + Avanzado' : ''}` : '';
    return {
      id: `${prefix}-cand-${cand.id}`,
      order: idx + 1,
      title: `${cand.fullName}${suffix}`,
      type: 'candidate',
      candidateId: cand.id,
      clubTag: cand.ministry,
      notes: cand.privateNotes || `${CLUB_LABELS[cand.ministry]}${suffix}`,
      sourcePages: program.templateId === 'panoletas' ? [12] : [28, 29],
      advancePolicy: 'manual',
      enabled: true,
    };
  };

  const updatedBlocks = program.blocks.map((block) => {
    if (block.candidateBlockRole === 'investidura') {
      const bgmIntro = block.subcues.find((c) => c.id === 'inv-14-c1');
      const nextSubcues: Cue[] = [];
      if (bgmIntro) nextSubcues.push(bgmIntro);
      claseCands.forEach((cand) =>
        nextSubcues.push(toCandidateCue(cand, nextSubcues.length, 'inv'))
      );
      if (groupedLoc === 'end-of-investidura') {
        agrupadasCands.forEach((cand) =>
          nextSubcues.push(toCandidateCue(cand, nextSubcues.length, 'agrup'))
        );
      }
      return {
        ...block,
        subcues: nextSubcues.map((c, i) => ({ ...c, order: i + 1 })),
      };
    }

    if (block.candidateBlockRole === 'panoletas') {
      const bgmIntro = block.subcues.find((c) => c.id === 'pa-07-c1');
      const nextSubcues: Cue[] = [];
      if (bgmIntro) nextSubcues.push(bgmIntro);
      panoletaCands.forEach((cand) =>
        nextSubcues.push(toCandidateCue(cand, nextSubcues.length, 'pan'))
      );
      return {
        ...block,
        subcues: nextSubcues.map((c, i) => ({ ...c, order: i + 1 })),
      };
    }

    if (block.candidateBlockRole === 'barra-conducta' && barraCands.length > 0) {
      const nextSubcues = barraCands.map((cand, idx) =>
        toCandidateCue(cand, idx, 'barra')
      );
      return { ...block, subcues: nextSubcues };
    }

    if (block.candidateBlockRole === 'estrellas-servicio') {
      const baseNote = block.subcues.find((c) => c.id === 'inv-17-c1');
      const nextSubcues: Cue[] = [];
      if (baseNote) nextSubcues.push(baseNote);
      estrellaCands.forEach((cand) =>
        nextSubcues.push(toCandidateCue(cand, nextSubcues.length, 'estrella'))
      );
      if (groupedLoc === 'recognitions') {
        agrupadasCands.forEach((cand) =>
          nextSubcues.push(toCandidateCue(cand, nextSubcues.length, 'agrup'))
        );
      }
      return {
        ...block,
        subcues: nextSubcues.map((c, i) => ({ ...c, order: i + 1 })),
      };
    }

    return block;
  });

  return {
    ...program,
    blocks: updatedBlocks,
    updatedAt: new Date().toISOString(),
  };
}

// =============================================================================
// 5. IMPORTACIÓN CSV UTF-8 DE ASPIRANTES CON PREVISUALIZACIÓN Y DUPLICADOS (T20)
// =============================================================================

export interface CsvCandidateRowPreview {
  rowNumber: number;
  raw: Record<string, string>;
  parsed?: Omit<Candidate, 'id' | 'eventId' | 'updatedAt'>;
  errors: string[];
  isDuplicate: boolean;
  duplicateReason?: string;
}

export interface CsvImportPreviewResult {
  headers: string[];
  rows: CsvCandidateRowPreview[];
  validCount: number;
  errorCount: number;
  duplicateCount: number;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if ((ch === ',' || ch === ';') && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function resolveClubFromText(val: string): ClubId | null {
  const n = normalizeSearchText(val);
  if (!n) return null;
  if (n.includes('aventur') || n === 'av') return 'aventureros';
  if (n.includes('conquist') || n === 'co') return 'conquistadores';
  if (n.includes('guia') || n === 'gm') return 'gm';
  if (n.includes('lider') || n === 'lj' || n === 'ja') return 'lj';
  return null;
}

function resolveClassIdFromText(val: string, ministry: ClubId): string | undefined {
  const n = normalizeSearchText(val);
  if (!n) return undefined;
  const match = CLUB_CLASSES.find(
    (c) =>
      c.club === ministry &&
      (normalizeSearchText(c.name) === n ||
        normalizeSearchText(c.name).includes(n) ||
        c.id === n)
  );
  return match?.id;
}

export function previewCandidatesCsv(
  csvText: string,
  existingCandidates: Candidate[]
): CsvImportPreviewResult {
  const cleanText = csvText.replace(/^\uFEFF/, '');
  const lines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { headers: [], rows: [], validCount: 0, errorCount: 0, duplicateCount: 0 };
  }

  const headers = parseCsvLine(lines[0]);
  const normHeaders = headers.map((h) => normalizeSearchText(h));

  const existingKeys = new Set(
    existingCandidates.map(
      (c) => `${normalizeSearchText(c.fullName)}|${c.ministry}|${c.category}|${c.classId ?? ''}`
    )
  );
  const seenInCsv = new Set<string>();

  const rows: CsvCandidateRowPreview[] = [];
  let validCount = 0;
  let errorCount = 0;
  let duplicateCount = 0;

  for (let i = 1; i < lines.length; i++) {
    const cols = parseCsvLine(lines[i]);
    const raw: Record<string, string> = {};
    headers.forEach((h, idx) => {
      raw[h] = cols[idx] ?? '';
    });

    const getField = (...aliases: string[]): string => {
      for (const alias of aliases) {
        const idx = normHeaders.findIndex((h) => h.includes(alias));
        if (idx >= 0 && cols[idx]) return cols[idx].trim();
      }
      return '';
    };

    const errors: string[] = [];
    const fullName = getField('nombre', 'name', 'aspirante');
    const ministryRaw = getField('ministerio', 'club');
    const classRaw = getField('clase', 'class');
    const advancedRaw = getField('avanzad', 'barra_avanzado');
    const church = getField('iglesia', 'church');
    const clubName = getField('nombre_club', 'club_nombre');
    const district = getField('distrito', 'district');
    const categoryRaw = getField('categoria', 'tipo', 'category');
    const recognition = getField('reconocimiento', 'recognition');
    const privateNotes = getField('nota', 'notes');

    if (!fullName) {
      errors.push('Falta el nombre completo (campo obligatorio).');
    }

    const ministry = resolveClubFromText(ministryRaw);
    if (!ministry) {
      errors.push(
        `Ministerio/Club inválido o vacío: "${ministryRaw || '(vacío)'}". Use Aventureros, Conquistadores, Guías Mayores o Líderes Juveniles.`
      );
    }

    let category: Candidate['category'] = 'clase';
    const normCat = normalizeSearchText(categoryRaw);
    if (normCat.includes('panoleta')) category = 'panoleta';
    else if (normCat.includes('agrup')) category = 'clases-agrupadas';
    else if (normCat.includes('conducta') || normCat.includes('barra')) category = 'barra-buena-conducta';
    else if (normCat.includes('estrella') || normCat.includes('servicio')) category = 'estrella-servicio';

    if (category === 'barra-buena-conducta' && ministry && ministry !== 'conquistadores') {
      errors.push('Barra de buena conducta solo aplica al Club de Conquistadores (Manual p. 25, 29).');
    }

    const classId = ministry ? resolveClassIdFromText(classRaw, ministry) : undefined;
    const advanced = ['si', 'sí', 'true', '1', 'x'].includes(normalizeSearchText(advancedRaw));

    const dupKey = ministry
      ? `${normalizeSearchText(fullName)}|${ministry}|${category}|${classId ?? ''}`
      : '';

    let isDuplicate = false;
    let duplicateReason: string | undefined;
    if (dupKey && existingKeys.has(dupKey)) {
      isDuplicate = true;
      duplicateReason = 'Ya existe en el registro actual del evento.';
    } else if (dupKey && seenInCsv.has(dupKey)) {
      isDuplicate = true;
      duplicateReason = 'Fila duplicada dentro del mismo archivo CSV.';
    }
    if (dupKey) seenInCsv.add(dupKey);

    if (errors.length > 0) {
      errorCount++;
    } else if (isDuplicate) {
      duplicateCount++;
    } else {
      validCount++;
    }

    rows.push({
      rowNumber: i + 1,
      raw,
      parsed:
        errors.length === 0 && ministry
          ? {
              fullName,
              ministry,
              classId,
              advanced: ministry === 'conquistadores' ? advanced : false,
              church: church || undefined,
              clubName: clubName || undefined,
              district: district || undefined,
              displayOrder: i,
              category,
              recognition: recognition || undefined,
              privateNotes: privateNotes || undefined,
              readyStatus: 'ready',
            }
          : undefined,
      errors,
      isDuplicate,
      duplicateReason,
    });
  }

  return { headers, rows, validCount, errorCount, duplicateCount };
}

// =============================================================================
// 6. PAGINACIÓN DE PASAJES BÍBLICOS SIN ALTERAR EL TEXTO (Sección 8)
// =============================================================================

export interface PaginatedBibleSlide {
  reference: string;
  versionName: string;
  text: string;
  slideIndex: number;
  totalSlides: number;
}

export function paginateBiblePassage(
  verses: { verse: number; text: string }[],
  reference: string,
  versionName: string,
  maxCharsPerSlide = 260
): PaginatedBibleSlide[] {
  if (verses.length === 0) return [];

  const chunks: string[] = [];
  let current = '';

  for (const v of verses) {
    const fragment = verses.length > 1 ? `${v.verse} ${v.text}` : v.text;
    if (current.length === 0) {
      if (fragment.length <= maxCharsPerSlide) {
        current = fragment;
      } else {
        // Split cleanly on word boundary without altering any character
        const words = fragment.split(' ');
        let buf = '';
        for (const w of words) {
          if (buf.length > 0 && buf.length + 1 + w.length > maxCharsPerSlide) {
            chunks.push(buf);
            buf = w;
          } else {
            buf = buf ? `${buf} ${w}` : w;
          }
        }
        if (buf) current = buf;
      }
    } else if (current.length + 1 + fragment.length <= maxCharsPerSlide) {
      current = `${current} ${fragment}`;
    } else {
      chunks.push(current);
      current = fragment;
    }
  }
  if (current) chunks.push(current);

  return chunks.map((text, idx) => ({
    reference,
    versionName,
    text,
    slideIndex: idx + 1,
    totalSlides: chunks.length,
  }));
}
