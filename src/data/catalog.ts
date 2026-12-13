import type { Asset, ClubId, ManualTextSlideData, MinistryId } from '../shared/types';

// =============================================================================
// CATÁLOGO INICIAL REAL (22 ARCHIVOS MULTIMEDIA — inventario.txt)
// Preserva exactamente nombres, espacios, mayúsculas y extensiones.
// =============================================================================

export interface CatalogSeedEntry {
  id: string;
  relativePath: string;
  displayName: string;
  category: Asset['category'];
  ministry: MinistryId;
  mediaType: Asset['mediaType'];
  mimeType: string;
  tags: string[];
  freeResourceOnly?: boolean;
  verificationNote?: string;
}

export const REAL_INVENTORY_CATALOG: readonly CatalogSeedEntry[] = [
  // Audios raíz (3)
  {
    id: 'audio.banderas',
    relativePath: 'Entrada de banderas del MJ (para ceremonias).mp3',
    displayName: 'Entrada de banderas del MJ (para ceremonias)',
    category: 'musica-ceremonial',
    ministry: 'ja',
    mediaType: 'audio',
    mimeType: 'audio/mpeg',
    tags: ['entrada', 'banderas', 'mj', 'honores', 'ceremonia', 'audio'],
    verificationNote: 'Audio de entrada de banderas del Ministerio Juvenil (pp. 34–35).',
  },
  {
    id: 'audio.oficiales',
    relativePath: 'Entrada oficiales y aspirantes.m4a',
    displayName: 'Entrada de oficiales y aspirantes',
    category: 'musica-ceremonial',
    ministry: 'general',
    mediaType: 'audio',
    mimeType: 'audio/mp4',
    tags: ['entrada', 'oficiales', 'aspirantes', 'clubes', 'ceremonia', 'audio'],
    verificationNote: 'Música de entrada para oficiales y clubes/aspirantes.',
  },
  {
    id: 'audio.previa',
    relativePath: 'Musica previa.wav',
    displayName: 'Música previa',
    category: 'musica-ceremonial',
    ministry: 'general',
    mediaType: 'audio',
    mimeType: 'audio/wav',
    tags: ['previa', 'fondo', 'inicio', 'ceremonia', 'audio'],
    verificationNote: 'Música previa antes del inicio del programa.',
  },

  // AVENTUREROS (3)
  {
    id: 'av.himno',
    relativePath: 'AVENTUREROS/Aventureros.mp4',
    displayName: 'Himno de Aventureros',
    category: 'aventureros',
    ministry: 'aventureros',
    mediaType: 'video',
    mimeType: 'video/mp4',
    tags: ['aventureros', 'himno', 'honores', 'video'],
    verificationNote: 'Himno/video de Aventureros — verificar contenido real al vincular.',
  },
  {
    id: 'av.ley',
    relativePath: 'AVENTUREROS/ley de aventureros.png',
    displayName: 'Ley de Aventureros',
    category: 'aventureros',
    ministry: 'aventureros',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['aventureros', 'ley', 'ideales', 'honores'],
  },
  {
    id: 'av.voto',
    relativePath: 'AVENTUREROS/voto aventureros.png',
    displayName: 'Voto de Aventureros',
    category: 'aventureros',
    ministry: 'aventureros',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['aventureros', 'voto', 'ideales', 'honores'],
  },

  // BANDERA MEXICANA (3)
  {
    id: 'mx.dios',
    relativePath: 'BANDERA MEXICANA/Dios guarde a Mexico.mp4',
    displayName: 'Dios guarde a México',
    category: 'honores-mexico',
    ministry: 'mexico',
    mediaType: 'video',
    mimeType: 'video/mp4',
    tags: ['mexico', 'bandera', 'dios guarde', 'iglesia', 'honores', 'canto'],
    verificationNote: 'Canto en iglesia (p. 34). No asumir que es instrumental para la entrada.',
  },
  {
    id: 'mx.himno',
    relativePath: 'BANDERA MEXICANA/Himno Nacional Mexicano.mp4',
    displayName: 'Himno Nacional Mexicano',
    category: 'honores-mexico',
    ministry: 'mexico',
    mediaType: 'video',
    mimeType: 'video/mp4',
    tags: ['mexico', 'bandera', 'himno nacional', 'exterior', 'honores'],
    verificationNote: 'Himno fuera de la iglesia según Manual UMSE p. 34.',
  },
  {
    id: 'mx.juramento',
    relativePath: 'BANDERA MEXICANA/juramento.png',
    displayName: 'Juramento a la Bandera de México',
    category: 'honores-mexico',
    ministry: 'mexico',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['mexico', 'bandera', 'juramento', 'honores'],
  },

  // CONQUISTADORES (3)
  {
    id: 'co.himno',
    relativePath: 'CONQUISTADORES/Conquistadores.mp4',
    displayName: 'Himno de Conquistadores',
    category: 'conquistadores',
    ministry: 'conquistadores',
    mediaType: 'video',
    mimeType: 'video/mp4',
    tags: ['conquistadores', 'himno', 'honores', 'video'],
    verificationNote: 'Himno/video de Conquistadores — verificar contenido real al vincular.',
  },
  {
    id: 'co.ley',
    relativePath: 'CONQUISTADORES/Ley del Conquistador.png',
    displayName: 'Ley del Conquistador',
    category: 'conquistadores',
    ministry: 'conquistadores',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['conquistadores', 'ley', 'ideales', 'honores'],
  },
  {
    id: 'co.voto',
    relativePath: 'CONQUISTADORES/Voto del conquistador_1.png',
    displayName: 'Voto del Conquistador',
    category: 'conquistadores',
    ministry: 'conquistadores',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['conquistadores', 'voto', 'ideales', 'honores'],
  },

  // GUÍAS MAYORES (4)
  {
    id: 'gm.blanco',
    relativePath: 'GUIAS MAYORES/blanco guias.png',
    displayName: 'Blanco de Guías Mayores (recurso libre)',
    category: 'guias-mayores',
    ministry: 'gm',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['guias mayores', 'gm', 'blanco', 'recurso libre'],
    freeResourceOnly: true,
    verificationNote: 'Recurso libre de biblioteca; NO se inserta automáticamente en los honores de pp. 35–37.',
  },
  {
    id: 'gm.himno',
    relativePath: 'GUIAS MAYORES/Guias Mayores.mp4',
    displayName: 'Himno de Guías Mayores',
    category: 'guias-mayores',
    ministry: 'gm',
    mediaType: 'video',
    mimeType: 'video/mp4',
    tags: ['guias mayores', 'gm', 'himno', 'honores', 'video'],
    verificationNote: 'Himno/video de Guías Mayores — verificar contenido real al vincular.',
  },
  {
    id: 'gm.lema',
    relativePath: 'GUIAS MAYORES/lema GUias.png',
    displayName: 'Lema de Guías Mayores (recurso libre)',
    category: 'guias-mayores',
    ministry: 'gm',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['guias mayores', 'gm', 'lema', 'recurso libre'],
    freeResourceOnly: true,
    verificationNote: 'Recurso libre de biblioteca; NO se inserta automáticamente en los honores de pp. 35–37.',
  },
  {
    id: 'gm.voto',
    relativePath: 'GUIAS MAYORES/voto guias.png',
    displayName: 'Voto de Guías Mayores (recurso libre)',
    category: 'guias-mayores',
    ministry: 'gm',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['guias mayores', 'gm', 'voto', 'recurso libre'],
    freeResourceOnly: true,
    verificationNote: 'Recurso libre de biblioteca; NO se inserta automáticamente en los honores de pp. 35–37.',
  },

  // JA (6)
  {
    id: 'ja.blanco',
    relativePath: 'JA/Blanco.jpg',
    displayName: 'Blanco JA',
    category: 'ja-lj',
    ministry: 'ja',
    mediaType: 'image',
    mimeType: 'image/jpeg',
    tags: ['ja', 'jovenes adventistas', 'blanco', 'ideales', 'honores'],
  },
  {
    id: 'ja.lema',
    relativePath: 'JA/Lema.jpg',
    displayName: 'Lema JA',
    category: 'ja-lj',
    ministry: 'ja',
    mediaType: 'image',
    mimeType: 'image/jpeg',
    tags: ['ja', 'jovenes adventistas', 'lema', 'ideales', 'honores'],
  },
  {
    id: 'ja.mision',
    relativePath: 'JA/Mision.jpg',
    displayName: 'Misión JA (recurso libre)',
    category: 'ja-lj',
    ministry: 'ja',
    mediaType: 'image',
    mimeType: 'image/jpeg',
    tags: ['ja', 'jovenes adventistas', 'mision', 'recurso libre'],
    freeResourceOnly: true,
    verificationNote: 'Recurso libre; NO se inserta automáticamente en los honores de pp. 35–37.',
  },
  {
    id: 'ja.canto_fiel',
    relativePath: 'JA/Quiero ser un JA fiel.mp4',
    displayName: 'Quiero ser un JA fiel (canto JA)',
    category: 'ja-lj',
    ministry: 'ja',
    mediaType: 'video',
    mimeType: 'video/mp4',
    tags: ['ja', 'jovenes adventistas', 'canto', 'quiero ser un ja fiel', 'recurso libre'],
    freeResourceOnly: true,
    verificationNote: 'Canto JA libre; no declararlo himno oficial sin comprobación local.',
  },
  {
    id: 'ja.biblia',
    relativePath: 'JA/Voto a la Biblia.jpg',
    displayName: 'Voto a la Biblia',
    category: 'honores-biblia',
    ministry: 'biblia',
    mediaType: 'image',
    mimeType: 'image/jpeg',
    tags: ['biblia', 'voto a la biblia', 'honores', 'ja', 'lj'],
  },
  {
    id: 'ja.voto',
    relativePath: 'JA/Voto JA.jpg',
    displayName: 'Voto JA',
    category: 'ja-lj',
    ministry: 'ja',
    mediaType: 'image',
    mimeType: 'image/jpeg',
    tags: ['ja', 'jovenes adventistas', 'voto', 'ideales', 'honores'],
  },
] as const;

// =============================================================================
// RECURSOS PENDIENTES DE VINCULAR (Sección 2.2) — estado 'missing', nunca ficticios
// =============================================================================

export interface PendingCatalogEntry {
  id: string;
  displayName: string;
  category: Asset['category'];
  ministry: MinistryId;
  mediaType: Asset['mediaType'];
  mimeType: string;
  tags: string[];
  verificationNote: string;
}

export const PENDING_RESOURCE_SLOTS: readonly PendingCatalogEntry[] = [
  {
    id: 'mx.marcha_interior',
    displayName: 'Instrumental Dios guarde a México (entrada interior)',
    category: 'honores-mexico',
    ministry: 'mexico',
    mediaType: 'audio',
    mimeType: 'audio/mpeg',
    tags: ['mexico', 'marcha', 'entrada', 'interior', 'pendiente'],
    verificationNote: 'Manual p. 34: «Dios Guarde a México» sin cantarse dentro de la iglesia. No asumir que el MP4 es instrumental.',
  },
  {
    id: 'mx.toque',
    displayName: 'Toque de Bandera',
    category: 'honores-mexico',
    ministry: 'mexico',
    mediaType: 'audio',
    mimeType: 'audio/mpeg',
    tags: ['mexico', 'toque de bandera', 'marcha', 'exterior', 'pendiente'],
    verificationNote: 'Manual p. 34 (fuera de iglesia) y pp. 27/30 (investidura). Pendiente de vincular por el operador.',
  },
  {
    id: 'biblia.marcha',
    displayName: 'Instrumental de entrada de la Biblia',
    category: 'honores-biblia',
    ministry: 'biblia',
    mediaType: 'audio',
    mimeType: 'audio/mpeg',
    tags: ['biblia', 'marcha', 'entrada', 'instrumental', 'pendiente'],
    verificationNote: 'Manual pp. 34–35: entra con instrumental de marcha. Pendiente de vincular.',
  },
  {
    id: 'ja.legion',
    displayName: 'Legión de Honor (imagen oficial pendiente)',
    category: 'ja-lj',
    ministry: 'ja',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['legion de honor', 'ja', 'lj', 'gm', 'honores', 'pendiente'],
    verificationNote: 'Imagen oficial pendiente. Disponible plantilla neutra con texto fiel del Manual UMSE pp. 35–36.',
  },
  {
    id: 'ja.cada_iglesia',
    displayName: 'En cada Iglesia un Club / canto tema del año',
    category: 'himnos',
    ministry: 'ja',
    mediaType: 'audio',
    mimeType: 'audio/mpeg',
    tags: ['en cada iglesia un club', 'canto congregacional', 'tema', 'pendiente'],
    verificationNote: 'Citado en Apertura (p. 9), Pañoletas (pp. 11, 13) e Investidura (p. 28). Pendiente de vincular.',
  },
  {
    id: 'audio.investidura',
    displayName: 'Música de fondo para investidura',
    category: 'musica-ceremonial',
    ministry: 'general',
    mediaType: 'audio',
    mimeType: 'audio/mpeg',
    tags: ['investidura', 'fondo', 'musica', 'pendiente'],
    verificationNote: 'Manual pp. 4, 28: música continua de fondo seleccionada por el operador durante entrega de insignias.',
  },
  {
    id: 'audio.salida',
    displayName: 'Música de salida',
    category: 'musica-ceremonial',
    ministry: 'general',
    mediaType: 'audio',
    mimeType: 'audio/mpeg',
    tags: ['salida', 'oficiales', 'clubes', 'musica', 'pendiente'],
    verificationNote: 'Música de salida para oficiales y clubes seleccionada por el operador.',
  },
  {
    id: 'logos.aventureros',
    displayName: 'Logo oficial Club de Aventureros',
    category: 'logos-clases',
    ministry: 'aventureros',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['logo', 'emblema', 'aventureros', 'pendiente'],
    verificationNote: 'Vincular archivo oficial del usuario. JA Studio nunca redibuja ni altera logos oficiales.',
  },
  {
    id: 'logos.conquistadores',
    displayName: 'Logo oficial Club de Conquistadores',
    category: 'logos-clases',
    ministry: 'conquistadores',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['logo', 'emblema', 'conquistadores', 'pendiente'],
    verificationNote: 'Vincular archivo oficial del usuario. JA Studio nunca redibuja ni altera logos oficiales.',
  },
  {
    id: 'logos.gm',
    displayName: 'Logo oficial Guías Mayores',
    category: 'logos-clases',
    ministry: 'gm',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['logo', 'emblema', 'guias mayores', 'gm', 'pendiente'],
    verificationNote: 'Vincular archivo oficial del usuario. JA Studio nunca redibuja ni altera logos oficiales.',
  },
  {
    id: 'logos.lj',
    displayName: 'Logo oficial Líderes Juveniles (LJ)',
    category: 'logos-clases',
    ministry: 'lj',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['logo', 'emblema', 'lideres juveniles', 'lj', 'pendiente'],
    verificationNote: 'Vincular archivo oficial del usuario. JA Studio nunca redibuja ni altera logos oficiales.',
  },
  {
    id: 'logos.ja',
    displayName: 'Logo oficial Jóvenes Adventistas (JA)',
    category: 'logos-clases',
    ministry: 'ja',
    mediaType: 'image',
    mimeType: 'image/png',
    tags: ['logo', 'emblema', 'ja', 'jovenes adventistas', 'pendiente'],
    verificationNote: 'Vincular archivo oficial del usuario. JA Studio nunca redibuja ni altera logos oficiales.',
  },
] as const;

// =============================================================================
// CLASES OFICIALES CON DESCRIPCIONES FIELES AL MANUAL UMSE 2026 (pp. 8–9, 28–29)
// =============================================================================

export interface ClubClassDefinition {
  id: string;
  club: ClubId;
  order: number;
  name: string;
  candleDescription: string;
  sourcePage: number;
  supportsAdvancedBar?: boolean;
}

export const CLUB_CLASSES: readonly ClubClassDefinition[] = [
  // Líderes Juveniles (p. 8)
  {
    id: 'lj.lider-juvenil',
    club: 'lj',
    order: 1,
    name: 'Líder Juvenil',
    candleDescription:
      '“La clase de Líder Juvenil es la preparación y dedicación de jóvenes a una vida de servicio en la iglesia y en el cumplimiento de la misión de Dios de predicar que Cristo viene pronto”.',
    sourcePage: 8,
  },
  // Guías Mayores (p. 8)
  {
    id: 'gm.guia-mayor',
    club: 'gm',
    order: 1,
    name: 'Guía Mayor',
    candleDescription:
      '“La Clase de Guía Mayor es una clase de estudio que ayuda a los jóvenes a un mayor conocimiento y relación con Jesús. Con el compromiso de siempre servir donde haya necesidad de guiar a otros”.',
    sourcePage: 8,
  },
  // Conquistadores — menor a mayor (pp. 8–9)
  {
    id: 'co.amigo',
    club: 'conquistadores',
    order: 1,
    name: 'Amigo',
    candleDescription:
      '“Es un curso en el que se aprende a cómo ser amigo de Dios ahora y por la eternidad”',
    sourcePage: 8,
    supportsAdvancedBar: true,
  },
  {
    id: 'co.companero',
    club: 'conquistadores',
    order: 2,
    name: 'Compañero',
    candleDescription:
      '“Es un curso donde se aprende a cómo ser compañero de Cristo Jesús, cada hora de cada día”',
    sourcePage: 8,
    supportsAdvancedBar: true,
  },
  {
    id: 'co.explorador',
    club: 'conquistadores',
    order: 3,
    name: 'Explorador',
    candleDescription:
      '“Es un curso en el que se aprende a cómo ser alguien que estudia la existencia de Dios, mediante la exploración de su Palabra y sus obras creadas”',
    sourcePage: 8,
    supportsAdvancedBar: true,
  },
  {
    id: 'co.orientador',
    club: 'conquistadores',
    order: 4,
    name: 'Orientador',
    candleDescription:
      '“Es un curso a través del cual se aprende a cómo orientar a otros, para llevarlos a los pies de Jesucristo”',
    sourcePage: 8,
    supportsAdvancedBar: true,
  },
  {
    id: 'co.viajero',
    club: 'conquistadores',
    order: 5,
    name: 'Viajero',
    candleDescription:
      '“Es un curso en el que se aprende a cómo vivir en el mundo agradando a Dios, mientras viajamos a la Patria Celestial”',
    sourcePage: 8,
    supportsAdvancedBar: true,
  },
  {
    id: 'co.guia',
    club: 'conquistadores',
    order: 6,
    name: 'Guía',
    candleDescription:
      '“Es un curso donde se aprende a cómo guiar debidamente a otros, para que ellos también puedan conseguir la verdadera y genuina felicidad en esta vida”',
    sourcePage: 9,
    supportsAdvancedBar: true,
  },
  // Aventureros — menor a mayor (p. 9)
  {
    id: 'av.corderitos',
    club: 'aventureros',
    order: 1,
    name: 'Corderitos',
    candleDescription:
      '“Es un curso donde los niños aprende el tierno cuidado de Jesús”.',
    sourcePage: 9,
  },
  {
    id: 'av.aves',
    club: 'aventureros',
    order: 2,
    name: 'Aves',
    candleDescription:
      '“Es un curso donde los niños aprende a estar seguro en el refugio de su hogar con Jesús y sus padres”.',
    sourcePage: 9,
  },
  {
    id: 'av.abejitas',
    club: 'aventureros',
    order: 3,
    name: 'Abejitas',
    candleDescription:
      '“Es un curso donde los niños comprenden que Jesús es su creador y viene pronto a salvarnos”',
    sourcePage: 9,
  },
  {
    id: 'av.rayitos-de-sol',
    club: 'aventureros',
    order: 4,
    name: 'Rayitos de Sol',
    candleDescription:
      '“Es un curso donde los niños llegan a amar la vida y muerte de Jesús, el rayo de justicia”.',
    sourcePage: 9,
  },
  {
    id: 'av.constructores',
    club: 'aventureros',
    order: 5,
    name: 'Constructores',
    candleDescription:
      '“Es un curso donde los niños construyen su fe en Jesús y comienza la decisión de un día bautizarse”',
    sourcePage: 9,
  },
  {
    id: 'av.manos-ayudadoras',
    club: 'aventureros',
    order: 6,
    name: 'Manos Ayudadoras',
    candleDescription:
      '“Es un curso donde los niños deciden servir a Jesús y a su prójimo”.',
    sourcePage: 9,
  },
] as const;

export const CLUB_LABELS: Record<ClubId, string> = {
  lj: 'Líderes Juveniles',
  gm: 'Guías Mayores',
  conquistadores: 'Conquistadores',
  aventureros: 'Aventureros',
};

export const MINISTRY_LABELS: Record<string, string> = {
  mexico: 'Bandera de México',
  biblia: 'Biblia',
  ja: 'Jóvenes Adventistas',
  lj: 'Líderes Juveniles',
  gm: 'Guías Mayores',
  conquistadores: 'Conquistadores',
  aventureros: 'Aventureros',
  mm: 'Ministerio de la Mujer (MM)',
  mia: 'Ministerio Infantil (MIA)',
  'escuela-sabatica': 'Escuela Sabática',
  mayordomia: 'Mayordomía',
  'ministerio-personal': 'Ministerio Personal',
  familia: 'Ministerio de la Familia',
  musica: 'Ministerio de Música',
  general: 'Culto Divino / General',
};

/** Investidura & Imposición presentation order: LJ -> GM -> Conquistadores -> Aventureros (pp. 12, 28–29) */
export const CEREMONY_CLUB_ORDER: readonly ClubId[] = [
  'lj',
  'gm',
  'conquistadores',
  'aventureros',
];

// =============================================================================
// TEXTOS FIELES DEL MANUAL UMSE 2026 (cotejados con el PDF original)
// Marcados explícitamente como texto del manual, NO como imagen oficial suministrada.
// =============================================================================

export const MANUAL_TEXTS: Record<string, ManualTextSlideData> = {
  juramentoMexico: {
    title: 'Juramento a la Bandera de México',
    body: '“Bandera de México, legado de nuestros héroes, símbolo de la unidad de nuestros padres y nuestros hermanos. Te prometemos ser siempre fieles a los principios de libertad y de justicia que hacen de nuestra patria la nación independiente, humana y generosa a la que entregamos nuestra existencia”',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 34',
    ministry: 'mexico',
    sourcePages: [34],
    isManualTextFallback: true,
  },
  votoBiblia: {
    title: 'Voto a la Biblia',
    body: '“Prometo lealtad a la Biblia, la Santa Palabra de Dios. Haré de ella una lámpara a mis pies y una luz a mi camino. Y guardare sus palabras en mi corazón para no pecar contra Dios”.',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 35',
    ministry: 'biblia',
    sourcePages: [35],
    isManualTextFallback: true,
  },
  votoJA: {
    title: 'Voto JA',
    body: '“Por amor al Señor Jesús prometo: Tomar parte activa en la obra de los Ministerios Juveniles Adventistas, haciendo cuanto pueda para ayudar a otros, y para terminar la obra del evangelio en todo el mundo”',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 35',
    ministry: 'ja',
    sourcePages: [35],
    isManualTextFallback: true,
  },
  votoJACordonMando: {
    title: 'Voto JA — Imposición de Cordón de Mando',
    body: '“Por amor al Señor Jesús prometo: Tomar parte activa en la obra de la Sociedad de Jóvenes Adventistas, haciendo cuanto pueda para ayudar a otros, y para terminar la obra del evangelio en todo el mundo”.',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · pp. 7–8',
    ministry: 'ja',
    sourcePages: [7, 8],
    isManualTextFallback: true,
  },
  blancoJA: {
    title: 'Blanco JA',
    body: '“El mensaje del advenimiento a todo el mundo en mi generación”',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 35',
    ministry: 'ja',
    sourcePages: [35],
    isManualTextFallback: true,
  },
  lemaJA: {
    title: 'Lema JA',
    body: '“El amor de Cristo me motiva”',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 35',
    ministry: 'ja',
    sourcePages: [35],
    isManualTextFallback: true,
  },
  legionHonor: {
    title: 'Legión de Honor',
    subtitle: 'Jóvenes Adventistas',
    body:
      '“Por la gracia y el poder de Dios, me uno voluntariamente a la Legión de Honor de los Jóvenes Adventistas, prometiendo:\n\n' +
      'HONRAR A CRISTO en lo que escoja VER\n' +
      'HONRAR A CRISTO en lo que escoja OIR\n' +
      'HONRAR A CRISTO en los lugares donde escoja IR\n' +
      'HONRAR A CRISTO en la selección de mis COMPAÑEROS\n' +
      'HONRAR A CRISTO en la selección de mis PALABRAS Y PENSAMIENTOS\n' +
      'HONRAR A CRISTO en el cuidado esmerado del TEMPLO DE MI CUERPO”',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · pp. 35–36 (Plantilla textual neutra)',
    ministry: 'ja',
    sourcePages: [35, 36],
    isManualTextFallback: true,
  },
  votoConquistadores: {
    title: 'Voto del Conquistador',
    body: '“Por la gracia de Dios, seré puro, bondadoso y leal. Guardaré la ley del Conquistador, seré siervo de Dios y amigo de la humanidad”.',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 36',
    ministry: 'conquistadores',
    sourcePages: [36],
    isManualTextFallback: true,
  },
  leyConquistadores: {
    title: 'Ley del Conquistador',
    body: '“La ley del Conquistador me manda:\nObservar la devoción matutina. Cumplir con la parte que me toca. Cuidar mi cuerpo. Tener una mirada franca. Ser cortés y obediente. Andar con reverencia en la casa de Dios. Conservar una canción en el corazón. Trabajar para Dios”.',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 36',
    ministry: 'conquistadores',
    sourcePages: [36],
    isManualTextFallback: true,
  },
  votoAventureros: {
    title: 'Voto de Aventureros',
    body: '“Por amor a Jesús siempre haré lo mejor”',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 37',
    ministry: 'aventureros',
    sourcePages: [37],
    isManualTextFallback: true,
  },
  leyAventureros: {
    title: 'Ley de Aventureros',
    body: '“Jesús puede ayudarme a: Ser obediente, ser puro, ser leal, ser bondadoso, ser respetuoso, ser atento, ser útil, ser alegre, ser considerado, ser reverente”',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 37',
    ministry: 'aventureros',
    sourcePages: [37],
    isManualTextFallback: true,
  },
  encomiendaParte1: {
    title: 'Encomienda y Desafío — Parte 1',
    subtitle: 'Pastor o invitado',
    body: '“Ustedes terminaron un programa de estudios y de auto perfeccionamiento; a partir de ahora están listos para asumir nuevas responsabilidades en la iglesia y en el Club. Cada uno de ustedes concluyó los requisitos de una clase de los Conquistadores o más de una. La insignia que están recibiendo representa los ideales más elevados del Ministerio de Conquistadores de la Iglesia Adventista del Séptimo Día”.',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 29',
    ministry: 'general',
    sourcePages: [29],
    isManualTextFallback: true,
  },
  encomiendaParte2: {
    title: 'Encomienda y Desafío — Repetición (1/2)',
    subtitle: 'Extender la mano en protesta y repetir frase por frase',
    body: '“Por lo tanto, con mi confianza y amor puesto en Dios, me esforzare cada día a cultivar y cumplir los altos principios de la Biblia a través de mis palabras y acciones.”',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 29',
    ministry: 'general',
    sourcePages: [29],
    isManualTextFallback: true,
  },
  encomiendaParte3: {
    title: 'Encomienda y Desafío — Repetición (2/2)',
    subtitle: 'Extender la mano en protesta y repetir frase por frase',
    body: '“Si por cualquier razón pierdo de vista los ideales y ya no los practico. Es mi deber devolver a mi Iglesia la insignia que me otorgó. Pero, confío en Dios que seré fiel y los conservare”.',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 29',
    ministry: 'general',
    sourcePages: [29],
    isManualTextFallback: true,
  },
  declaratoriaApertura: {
    title: 'Declaratoria de Apertura',
    subtitle: 'Pastor o anciano asesor',
    body: '“Declaro aperturado el trabajo de los clubes de la iglesia ________________ en este año ________ con la ayuda de Dios”',
    footer: 'Texto fiel del Manual de Ceremonias UMSE 2026 · p. 8',
    ministry: 'general',
    sourcePages: [8],
    isManualTextFallback: true,
  },
};

export const MANUAL_TOC = [
  { title: 'Portada', page: 1 },
  { title: 'Créditos y Edición UMSE 2026', page: 2 },
  { title: 'Ceremonias — Fundamento', page: 3 },
  { title: 'Orientaciones para Programas Más Interesantes', page: 4 },
  { title: 'Lista de Ceremonias Oficiales', page: 5 },
  { title: '1. Apertura de Clubes — Materiales y Velas', page: 6 },
  { title: 'Programa de Apertura de Clubes', page: 7 },
  { title: 'Ceremonia de Velas (LJ, GM, Conquistadores)', page: 8 },
  { title: 'Ceremonia de Velas (Aventureros) y Cierre', page: 9 },
  { title: 'Salida de Banderas y Total Apertura (131 min)', page: 10 },
  { title: '2. Imposición de Pañoletas — Requisitos y Materiales', page: 11 },
  { title: 'Programa de Imposición de Pañoletas', page: 12 },
  { title: 'Llamado, Compromiso y Salida (109 min impreso)', page: 13 },
  { title: 'Sermón Sugerente: A Tu Servicio Señor (Isaías 6:8)', page: 14 },
  { title: 'Sermón Sugerente (continuación y llamado)', page: 15 },
  { title: '3. Día Mundial de los Aventureros', page: 16 },
  { title: 'Guion Escuela Sabática — Introducción', page: 17 },
  { title: 'Guion Escuela Sabática — Representación', page: 18 },
  { title: 'Guion Final y Programa Culto Divino (Aventureros)', page: 19 },
  { title: '4. Día Mundial de los Conquistadores — Opción 1', page: 20 },
  { title: 'Día Mundial de los Conquistadores — Opción 2', page: 21 },
  { title: '5. Programa de Investidura — Requisitos', page: 22 },
  { title: 'Procedimiento Administrativo y Razones de Denegación', page: 23 },
  { title: 'Nota sobre Pañoletas, Clases Agrupadas y Barra', page: 24 },
  { title: 'Barra de Buena Conducta — Procedimiento', page: 25 },
  { title: 'Estrella de Servicio', page: 26 },
  { title: 'Programa de Investidura — Bloques 1 a 8', page: 27 },
  { title: 'Programa de Investidura — Certificación e Investidura', page: 28 },
  { title: 'Investidura (cont.), Encomienda y Barra', page: 29 },
  { title: 'Estrellas de Servicio, Salida y Total (138 min impreso)', page: 30 },
  { title: 'Honores a Banderas — Ubicación en Plataforma', page: 31 },
  { title: 'Diagramas de Ubicación de Banderas (Centro Elevado)', page: 32 },
  { title: 'Diagrama Alternativo (Lado Derecho)', page: 33 },
  { title: 'Orden de Honores — Bandera de México y Biblia', page: 34 },
  { title: 'Voto a la Biblia y Banderas MJ / Bandera JA', page: 35 },
  { title: 'Guías Mayores (Legión de Honor) y Conquistadores', page: 36 },
  { title: 'Bandera de Aventureros (Voto, Ley, Himno)', page: 37 },
] as const;

export function createInitialAssets(nowIso: string = new Date().toISOString()): Asset[] {
  const realAssets: Asset[] = REAL_INVENTORY_CATALOG.map((item) => ({
    id: item.id,
    category: item.category,
    ministry: item.ministry,
    displayName: item.displayName,
    relativePath: item.relativePath,
    mimeType: item.mimeType,
    mediaType: item.mediaType,
    tags: [...item.tags],
    status: 'missing',
    source: 'catalog-22',
    freeResourceOnly: item.freeResourceOnly,
    verificationNote: item.verificationNote,
    updatedAt: nowIso,
  }));

  const pendingAssets: Asset[] = PENDING_RESOURCE_SLOTS.map((item) => ({
    id: item.id,
    category: item.category,
    ministry: item.ministry,
    displayName: item.displayName,
    mimeType: item.mimeType,
    mediaType: item.mediaType,
    tags: [...item.tags],
    status: 'missing',
    source: 'catalog-pending',
    verificationNote: item.verificationNote,
    updatedAt: nowIso,
  }));

  return [...realAssets, ...pendingAssets];
}
