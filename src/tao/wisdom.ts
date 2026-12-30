/**
 * Versos y conceptos de la tradición taoísta, confuciana y del budismo zen.
 * Los textos chinos originales son de dominio público; las versiones en
 * español son traducciones propias, libres y breves.
 */
export interface Verse {
  zh: string;
  es: string;
  source: string;
}

export const VERSES: Verse[] = [
  { zh: '上善若水。水善利萬物而不爭。', es: 'El bien más alto es como el agua: nutre a todas las cosas y no compite con ninguna.', source: 'Laozi, Tao Te Ching, 8' },
  { zh: '孰能濁以靜之徐清', es: '¿Quién puede aclarar el agua turbia? Quédate quieto y se aclarará despacio.', source: 'Laozi, Tao Te Ching, 15' },
  { zh: '致虛極，守靜篤。', es: 'Alcanza el vacío más hondo; guarda una quietud firme.', source: 'Laozi, Tao Te Ching, 16' },
  { zh: '曲則全', es: 'Lo que se dobla permanece entero.', source: 'Laozi, Tao Te Ching, 22' },
  { zh: '知人者智，自知者明。', es: 'Conocer a los demás es inteligencia; conocerse a uno mismo es claridad.', source: 'Laozi, Tao Te Ching, 33' },
  { zh: '知足者富', es: 'Quien sabe que tiene suficiente es rico.', source: 'Laozi, Tao Te Ching, 33' },
  { zh: '反者道之動，弱者道之用。', es: 'Volver es el movimiento del Tao; la suavidad, su manera de obrar.', source: 'Laozi, Tao Te Ching, 40' },
  { zh: '天下之至柔，馳騁天下之至堅。', es: 'Lo más blando del mundo vence a lo más duro.', source: 'Laozi, Tao Te Ching, 43' },
  { zh: '知足不辱，知止不殆。', es: 'Quien sabe cuándo basta no sufre deshonra; quien sabe detenerse no corre peligro.', source: 'Laozi, Tao Te Ching, 44' },
  { zh: '為學日益，為道日損。', es: 'Quien busca saber, cada día añade; quien sigue el Tao, cada día suelta.', source: 'Laozi, Tao Te Ching, 48' },
  { zh: '圖難於其易，為大於其細。', es: 'Atiende lo difícil mientras es fácil; lo grande mientras aún es pequeño.', source: 'Laozi, Tao Te Ching, 63' },
  { zh: '千里之行，始於足下。', es: 'Un viaje de mil li comienza bajo tus pies.', source: 'Laozi, Tao Te Ching, 64' },
  { zh: '堅強者死之徒，柔弱者生之徒。', es: 'Lo rígido acompaña a la muerte; lo flexible y tierno, a la vida.', source: 'Laozi, Tao Te Ching, 76' },
  { zh: '三十輻共一轂，當其無，有車之用。', es: 'Treinta radios se unen en el cubo; es su vacío lo que hace útil la rueda.', source: 'Laozi, Tao Te Ching, 11' },
  { zh: '功遂身退，天之道。', es: 'Terminada la obra, retirarse: ese es el camino del cielo.', source: 'Laozi, Tao Te Ching, 9' },
  { zh: '昔者莊周夢為胡蝶', es: 'Zhuang Zhou soñó que era una mariposa. Al despertar no sabía si era Zhou que soñaba ser mariposa, o una mariposa que soñaba ser Zhou.', source: 'Zhuangzi, cap. 2' },
  { zh: '水靜則明燭鬚眉', es: 'El agua quieta refleja con nitidez hasta la barba y las cejas. Así la mente en calma.', source: 'Zhuangzi, cap. 13' },
  { zh: '知之為知之，不知為不知，是知也。', es: 'Saber que sabes lo que sabes y que no sabes lo que no sabes: eso es saber.', source: 'Confucio, Analectas, 2.17' },
  { zh: '三人行，必有我師焉。', es: 'Caminando con otros dos, siempre encuentro un maestro.', source: 'Confucio, Analectas, 7.22' },
  { zh: '一期一会', es: 'Un encuentro, una sola vez: este momento no se repetirá.', source: 'Proverbio de la ceremonia del té' },
];

/** Verso del día: el mismo para todo el día, distinto al siguiente. */
export function verseOfDay(date = new Date()): Verse {
  const start = new Date(date.getFullYear(), 0, 0);
  const day = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  return VERSES[day % VERSES.length];
}

export interface Concept {
  glyph: string;
  name: string;
  origin: string;
  meaning: string;
}

export const CONCEPTS: Concept[] = [
  { glyph: '道', name: 'Tao', origin: 'China', meaning: 'El camino: el curso natural de las cosas, que se puede seguir pero no poseer ni nombrar del todo.' },
  { glyph: '無為', name: 'Wu wei', origin: 'China', meaning: 'Actuar sin forzar. Como el agua que rodea la piedra, hacer lo justo en el momento justo.' },
  { glyph: '自然', name: 'Ziran', origin: 'China', meaning: 'Lo que es así por sí mismo: la espontaneidad de lo que crece sin artificio.' },
  { glyph: '氣', name: 'Qi', origin: 'China', meaning: 'Aliento, energía vital. La respiración es la forma más sencilla de sentirlo.' },
  { glyph: '間', name: 'Ma', origin: 'Japón', meaning: 'El intervalo con sentido: el silencio entre notas, el espacio vacío que da forma.' },
  { glyph: '侘寂', name: 'Wabi-sabi', origin: 'Japón', meaning: 'La belleza de lo imperfecto, lo impermanente y lo incompleto.' },
  { glyph: 'もののあはれ', name: 'Mono no aware', origin: 'Japón', meaning: 'La dulce melancolía ante lo que pasa: los pétalos que caen nos conmueven porque caen.' },
  { glyph: '一期一会', name: 'Ichigo ichie', origin: 'Japón', meaning: 'Cada encuentro ocurre una sola vez: vivirlo con atención plena.' },
];
