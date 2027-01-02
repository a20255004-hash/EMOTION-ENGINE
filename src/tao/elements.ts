import type { WorldId } from '../../shared/params';

/**
 * Los Cinco Elementos (五行, wǔ xíng): cinco fases del cambio que la
 * tradición china relaciona con estaciones, colores, tonos musicales,
 * virtudes y emociones. Aquí se usan como un lente contemplativo, no como
 * un diagnóstico: los paisajes y los sonidos son invitaciones.
 */
export type ElementId = 'wood' | 'fire' | 'earth' | 'metal' | 'water';

export interface ElementInfo {
  id: ElementId;
  glyph: string;
  pinyin: string;
  name: string;
  color: string;
  season: string;
  direction: string;
  /** Movimiento o cualidad de la fase. */
  quality: string;
  /** Emoción que la tradición asocia a la fase cuando está en exceso o desequilibrio. */
  emotion: { glyph: string; name: string };
  /** Virtud confuciana correspondiente (五常). */
  virtue: { glyph: string; name: string };
  /** Tono de la escala pentatónica china y su nota MIDI (sobre re). */
  tone: { glyph: string; pinyin: string; midi: number };
  /** Instrumento con el que suena su tono al pulsarlo. */
  voice: 'bowl' | 'pluck' | 'flute';
  /** Cómo serena esta fase a la que controla (Huangdi Neijing). */
  remedy: string;
  worlds: WorldId[];
  teaching: string;
}

export const ELEMENT_ORDER: ElementId[] = ['wood', 'fire', 'earth', 'metal', 'water'];

export const ELEMENTS: Record<ElementId, ElementInfo> = {
  wood: {
    id: 'wood',
    glyph: '木',
    pinyin: 'mù',
    name: 'Madera',
    color: '#3f8a5a',
    season: 'Primavera',
    direction: 'Este',
    quality: 'Crecer, expandirse, abrirse paso',
    emotion: { glyph: '怒', name: 'Enojo' },
    virtue: { glyph: '仁', name: 'Benevolencia' },
    tone: { glyph: '角', pinyin: 'jué', midi: 66 },
    voice: 'flute',
    remedy: 'la determinación que pone en marcha',
    worlds: ['bamboo', 'sakura', 'forest', 'storm'],
    teaching: 'La madera empuja hacia la luz. Su fuerza, bien dirigida, es la valentía de crecer; contenida, se vuelve enojo. El bambú se dobla con el viento y no se rompe.',
  },
  fire: {
    id: 'fire',
    glyph: '火',
    pinyin: 'huǒ',
    name: 'Fuego',
    color: '#c8402e',
    season: 'Verano',
    direction: 'Sur',
    quality: 'Ascender, irradiar, encender',
    emotion: { glyph: '喜', name: 'Euforia' },
    virtue: { glyph: '禮', name: 'Decoro y afecto' },
    tone: { glyph: '徵', pinyin: 'zhǐ', midi: 69 },
    voice: 'pluck',
    remedy: 'la alegría que vuelve a encender',
    worlds: ['lanterns', 'volcano', 'neon', 'vortex'],
    teaching: 'El fuego es la alegría que calienta y comunica. En exceso se agita y se consume; en su medida, ilumina a los demás sin quemarse.',
  },
  earth: {
    id: 'earth',
    glyph: '土',
    pinyin: 'tǔ',
    name: 'Tierra',
    color: '#b8862f',
    season: 'Final del verano',
    direction: 'Centro',
    quality: 'Sostener, nutrir, estabilizar',
    emotion: { glyph: '思', name: 'Preocupación' },
    virtue: { glyph: '信', name: 'Confianza' },
    tone: { glyph: '宮', pinyin: 'gōng', midi: 62 },
    voice: 'bowl',
    remedy: 'la reflexión serena que da asiento',
    worlds: ['zen', 'meadow', 'desert', 'atmosphere'],
    teaching: 'La tierra es el centro que sostiene. Cuando da vueltas sin descanso se vuelve preocupación; cuando se asienta, se vuelve confianza.',
  },
  metal: {
    id: 'metal',
    glyph: '金',
    pinyin: 'jīn',
    name: 'Metal',
    color: '#7d8590',
    season: 'Otoño',
    direction: 'Oeste',
    quality: 'Contraer, refinar, soltar',
    emotion: { glyph: '悲', name: 'Tristeza' },
    virtue: { glyph: '義', name: 'Rectitud' },
    tone: { glyph: '商', pinyin: 'shāng', midi: 64 },
    voice: 'bowl',
    remedy: 'el soltar que enfría y aclara',
    worlds: ['inkmountains', 'planet', 'crystal', 'cosmos'],
    teaching: 'El metal es el otoño que deja caer las hojas: separa lo esencial de lo que ya cumplió. Su emoción es la tristeza del soltar; su regalo, la claridad.',
  },
  water: {
    id: 'water',
    glyph: '水',
    pinyin: 'shuǐ',
    name: 'Agua',
    color: '#2f5f8a',
    season: 'Invierno',
    direction: 'Norte',
    quality: 'Descender, reposar, guardar',
    emotion: { glyph: '恐', name: 'Miedo' },
    virtue: { glyph: '智', name: 'Sabiduría' },
    tone: { glyph: '羽', pinyin: 'yǔ', midi: 71 },
    voice: 'pluck',
    remedy: 'la prudencia que recoge y calma',
    worlds: ['lotus', 'waterfall', 'winter', 'ocean', 'abyss', 'aurora'],
    teaching: 'El agua busca el lugar más bajo y por eso todo llega a ella. Guarda la energía en invierno; asustada se paraliza, serena se vuelve profunda.',
  },
};

/** Ciclo de generación (相生): cada fase nutre a la siguiente. */
export const GENERATES: Record<ElementId, ElementId> = { wood: 'fire', fire: 'earth', earth: 'metal', metal: 'water', water: 'wood' };

/**
 * Ciclo de control (相克). El Huangdi Neijing (Suwen, cap. 5) lo aplica a las
 * emociones: la tristeza vence al enojo, el miedo a la euforia, el enojo a la
 * preocupación, la alegría a la tristeza y la reflexión al miedo.
 */
export const CONTROLS: Record<ElementId, ElementId> = { wood: 'earth', earth: 'water', water: 'fire', fire: 'metal', metal: 'wood' };

/** Fase que equilibra a otra según el ciclo de control (la que la «controla»). */
export function balancerOf(id: ElementId): ElementId {
  return (Object.keys(CONTROLS) as ElementId[]).find((k) => CONTROLS[k] === id)!;
}

/** Elemento al que la tradición asocia cada escenario. */
export const WORLD_ELEMENT: Record<WorldId, ElementId> = Object.fromEntries(
  ELEMENT_ORDER.flatMap((e) => ELEMENTS[e].worlds.map((w) => [w, e])),
) as Record<WorldId, ElementId>;

/** Mirada de los Cinco Elementos sobre las emociones del módulo «Sentir». */
export const EMOTION_ELEMENT: Record<string, { element: ElementId; note: string } | undefined> = {
  calma: { element: 'earth', note: 'La calma es la tierra asentada: el centro que no necesita moverse para estar completo.' },
  tristeza: { element: 'metal', note: 'La tristeza pertenece al metal, el otoño que suelta. Llorar lo que importó también es una forma de honrarlo.' },
  ansiedad: { element: 'earth', note: 'La mente que da vueltas es la tierra sin asiento (思, rumiar). Volver al cuerpo y a la respiración es volver al centro.' },
  alegria: { element: 'fire', note: 'La alegría es el fuego del verano: calienta y se contagia. Compartirla es darle aire para que dure.' },
  enojo: { element: 'wood', note: 'El enojo es la madera que empuja: fuerza de crecer que encontró un obstáculo. Bien dirigida, se vuelve valentía.' },
  cansancio: { element: 'water', note: 'El cansancio pide agua e invierno: guardar, descender, reposar. El agua quieta recupera su claridad sola.' },
  nostalgia: { element: 'metal', note: 'La nostalgia es metal: atesora lo valioso de lo que fue. Su invitación es quedarse con la esencia y soltar la forma.' },
  gratitud: { element: 'fire', note: 'La gratitud es fuego del corazón: luz que se reconoce recibida y quiere devolverse.' },
};
