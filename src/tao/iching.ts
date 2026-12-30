import type { WorldId } from '../../shared/params';

/**
 * El Libro de los Cambios (易經, I Ching). Los nombres chinos son los
 * tradicionales; los títulos en español y las reflexiones son propios y
 * breves, pensados para la contemplación, no para la adivinación.
 */
export type TrigramId = 'qian' | 'dui' | 'li' | 'zhen' | 'xun' | 'kan' | 'gen' | 'kun';

export interface Trigram {
  id: TrigramId;
  glyph: string;
  zh: string;
  pinyin: string;
  image: string;
  /** Líneas de abajo arriba: 1 = yang (entera), 0 = yin (partida). */
  lines: [number, number, number];
  world: WorldId;
}

export const TRIGRAMS: Record<TrigramId, Trigram> = {
  qian: { id: 'qian', glyph: '☰', zh: '乾', pinyin: 'qián', image: 'el Cielo', lines: [1, 1, 1], world: 'cosmos' },
  dui: { id: 'dui', glyph: '☱', zh: '兌', pinyin: 'duì', image: 'el Lago', lines: [1, 1, 0], world: 'lotus' },
  li: { id: 'li', glyph: '☲', zh: '離', pinyin: 'lí', image: 'el Fuego', lines: [1, 0, 1], world: 'lanterns' },
  zhen: { id: 'zhen', glyph: '☳', zh: '震', pinyin: 'zhèn', image: 'el Trueno', lines: [1, 0, 0], world: 'vortex' },
  xun: { id: 'xun', glyph: '☴', zh: '巽', pinyin: 'xùn', image: 'el Viento', lines: [0, 1, 1], world: 'bamboo' },
  kan: { id: 'kan', glyph: '☵', zh: '坎', pinyin: 'kǎn', image: 'el Agua', lines: [0, 1, 0], world: 'ocean' },
  gen: { id: 'gen', glyph: '☶', zh: '艮', pinyin: 'gèn', image: 'la Montaña', lines: [0, 0, 1], world: 'inkmountains' },
  kun: { id: 'kun', glyph: '☷', zh: '坤', pinyin: 'kūn', image: 'la Tierra', lines: [0, 0, 0], world: 'zen' },
};

const ORDER: TrigramId[] = ['qian', 'zhen', 'kan', 'gen', 'kun', 'xun', 'li', 'dui'];
/** Secuencia del rey Wen: KING_WEN[trigrama inferior][trigrama superior] = número de hexagrama. */
const KING_WEN: number[][] = [
  [1, 34, 5, 26, 11, 9, 14, 43],
  [25, 51, 3, 27, 24, 42, 21, 17],
  [6, 40, 29, 4, 7, 59, 64, 47],
  [33, 62, 39, 52, 15, 53, 56, 31],
  [12, 16, 8, 23, 2, 20, 35, 45],
  [44, 32, 48, 18, 46, 57, 50, 28],
  [13, 55, 63, 22, 36, 37, 30, 49],
  [10, 54, 60, 41, 19, 61, 38, 58],
];

/** [nombre chino, pinyin, título, reflexión] por número de hexagrama (1..64). */
const HEX: [string, string, string, string][] = [
  ['乾', 'qián', 'La fuerza creadora', 'Como el cielo que no se detiene, persevera sin prisa: la constancia es tu fuerza.'],
  ['坤', 'kūn', 'La tierra receptiva', 'Recibir también es actuar. Sostén, acoge y deja que las cosas maduren en ti.'],
  ['屯', 'zhūn', 'La dificultad del comienzo', 'Todo brote rompe la tierra con esfuerzo. Lo confuso del inicio es señal de vida.'],
  ['蒙', 'méng', 'La mente de principiante', 'No saber es el umbral del aprender. Pregunta con humildad y escucha.'],
  ['需', 'xū', 'La espera', 'Las nubes ya están en el cielo; la lluvia llegará. Nutre tu calma mientras esperas.'],
  ['訟', 'sòng', 'El conflicto', 'No todo choque se gana empujando. Busca el punto medio antes de que crezca.'],
  ['師', 'shī', 'La disciplina compartida', 'Un propósito claro ordena muchas fuerzas. Guía con justicia y serás seguido.'],
  ['比', 'bǐ', 'La unión', 'Acércate a quienes comparten tu camino. Juntos el agua y la tierra dan fruto.'],
  ['小畜', 'xiǎo chù', 'La pequeña contención', 'Aún no es momento de grandes gestos: cuida los detalles y acumula suavemente.'],
  ['履', 'lǚ', 'El paso cuidadoso', 'Camina con delicadeza incluso cerca de lo peligroso; la cortesía abre caminos.'],
  ['泰', 'tài', 'La armonía', 'Cielo y tierra se encuentran. Disfruta este tiempo fluido y siembra para después.'],
  ['否', 'pǐ', 'El estancamiento', 'Cuando nada se mueve, recógete y conserva tu integridad. Todo ciclo cambia.'],
  ['同人', 'tóng rén', 'La comunidad', 'Lo que compartes con los demás es más grande que lo que te separa de ellos.'],
  ['大有', 'dà yǒu', 'La gran abundancia', 'Tienes mucho: ilumínalo con generosidad y modestia para que dure.'],
  ['謙', 'qiān', 'La humildad', 'La montaña que se pone bajo la tierra: lo alto que no presume, permanece.'],
  ['豫', 'yù', 'El entusiasmo', 'El trueno despierta la tierra. Deja que la alegría te mueva, sin perder el rumbo.'],
  ['隨', 'suí', 'Seguir', 'Adaptarse no es rendirse: seguir el momento justo también es sabiduría.'],
  ['蠱', 'gǔ', 'Reparar lo dañado', 'Lo descuidado puede sanarse. Mira con calma qué necesita arreglo y empieza.'],
  ['臨', 'lín', 'El acercamiento', 'Algo bueno se aproxima. Recíbelo con apertura y cuida a quienes te rodean.'],
  ['觀', 'guān', 'La contemplación', 'Antes de actuar, observa. El viento recorre la tierra y lo ve todo.'],
  ['噬嗑', 'shì kè', 'Morder lo que estorba', 'Hay un obstáculo claro: nómbralo y atraviésalo con decisión justa.'],
  ['賁', 'bì', 'La gracia', 'La belleza adorna, pero no sustituye a la esencia. Cuida la forma y el fondo.'],
  ['剝', 'bō', 'El desprendimiento', 'Algo se desgasta y cae. No lo retengas: guarda la semilla.'],
  ['復', 'fù', 'El retorno', 'Tras la noche más larga vuelve la luz. Un pequeño regreso al camino lo cambia todo.'],
  ['無妄', 'wú wàng', 'La inocencia', 'Actúa sin segundas intenciones. Lo espontáneo y sincero encuentra su lugar.'],
  ['大畜', 'dà chù', 'La gran reserva', 'Contén tu fuerza y nútrela de conocimiento. Llegará el momento de usarla.'],
  ['頤', 'yí', 'La nutrición', 'Mira qué te alimenta: palabras, comida, compañías. Elige lo que te hace bien.'],
  ['大過', 'dà guò', 'El peso excesivo', 'La viga se curva por el peso. Busca apoyo y alivia la carga antes de quebrarte.'],
  ['坎', 'kǎn', 'El agua profunda', 'El agua atraviesa el abismo sin perder su naturaleza. Fluye y sigue adelante.'],
  ['離', 'lí', 'El fuego que se adhiere', 'La luz necesita en qué apoyarse. Encuentra lo que te sostiene y brilla con claridad.'],
  ['咸', 'xián', 'La atracción', 'Lo que conmueve de verdad nace del vacío receptivo. Deja que te toque.'],
  ['恆', 'héng', 'La constancia', 'Lo que dura no es rígido: se renueva sin perder su centro.'],
  ['遯', 'dùn', 'La retirada', 'Retirarse a tiempo no es huir: es guardar la fuerza para lo que importa.'],
  ['大壯', 'dà zhuàng', 'El gran poder', 'Tienes fuerza; úsala con justicia. El poder verdadero no necesita imponerse.'],
  ['晉', 'jìn', 'El avance', 'El sol se eleva sobre la tierra. Progresa con naturalidad y deja ver tu luz.'],
  ['明夷', 'míng yí', 'La luz oculta', 'En tiempos oscuros, guarda tu luz por dentro. No se apaga: espera.'],
  ['家人', 'jiā rén', 'El hogar', 'Lo que ordena el mundo empieza en casa: palabras verdaderas y cuidado diario.'],
  ['睽', 'kuí', 'La divergencia', 'Fuego y lago van en direcciones distintas. Aun en la diferencia, hay pequeños acuerdos.'],
  ['蹇', 'jiǎn', 'El obstáculo', 'Ante la montaña, detente y mira hacia dentro. Pedir ayuda también es avanzar.'],
  ['解', 'xiè', 'La liberación', 'La tormenta pasa y el aire se aclara. Suelta lo que ya se resolvió.'],
  ['損', 'sǔn', 'La disminución', 'Quitar lo superfluo enriquece lo esencial. Menos puede ser más.'],
  ['益', 'yì', 'El aumento', 'Tiempo de crecer. Lo que das al viento vuelve multiplicado.'],
  ['夬', 'guài', 'La resolución', 'Ha llegado el momento de decidir. Hazlo con claridad y sin violencia.'],
  ['姤', 'gòu', 'El encuentro', 'Algo inesperado sale a tu paso. Recíbelo con atención y sin perder tu centro.'],
  ['萃', 'cuì', 'La reunión', 'Las aguas se juntan en el lago. Busca lo que congrega y celébralo.'],
  ['升', 'shēng', 'El ascenso', 'Como el árbol que crece desde la tierra, sube paso a paso, sin saltos.'],
  ['困', 'kùn', 'El agotamiento', 'El lago se ha secado. Cuando faltan fuerzas, conserva la palabra y la fe en ti.'],
  ['井', 'jǐng', 'El pozo', 'El pozo da agua a todos y no se agota. Vuelve a tu fuente interior.'],
  ['革', 'gé', 'La transformación', 'Como el animal que muda la piel, cambia lo que ya no te sirve, a su tiempo.'],
  ['鼎', 'dǐng', 'El caldero', 'Lo crudo se vuelve alimento con fuego paciente. Cocina tus ideas con cuidado.'],
  ['震', 'zhèn', 'El trueno', 'El sobresalto despierta. Tras el estruendo, ríe y recupera la calma.'],
  ['艮', 'gèn', 'La quietud', 'La montaña no se mueve. Detén pensamientos y pasos: en la quietud hay respuesta.'],
  ['漸', 'jiàn', 'El progreso gradual', 'El árbol en la montaña crece despacio y por eso echa raíces firmes.'],
  ['歸妹', 'guī mèi', 'El compromiso', 'Los comienzos imperfectos piden paciencia. Cuida lo que dura más allá del impulso.'],
  ['豐', 'fēng', 'La plenitud', 'El sol en su cenit. Disfruta la plenitud sin miedo a que pase.'],
  ['旅', 'lǚ', 'El viajero', 'De paso por lugares ajenos, sé ligero, amable y atento.'],
  ['巽', 'xùn', 'El viento suave', 'Lo que penetra no es la fuerza, sino la persistencia suave del viento.'],
  ['兌', 'duì', 'La alegría serena', 'El lago refleja el cielo. La alegría compartida se vuelve más honda.'],
  ['渙', 'huàn', 'La dispersión', 'El hielo se deshace con el viento. Disuelve lo rígido que te separa de los demás.'],
  ['節', 'jié', 'La medida', 'Los nudos dan fuerza al bambú. Ponte límites que te sostengan, no que te ahoguen.'],
  ['中孚', 'zhōng fú', 'La verdad interior', 'Un corazón sincero conmueve incluso a los peces. Sé fiel a lo que sientes.'],
  ['小過', 'xiǎo guò', 'Lo pequeño en exceso', 'El pájaro no debe volar demasiado alto. Hoy conviene lo modesto y cercano.'],
  ['既濟', 'jì jì', 'Después del logro', 'Todo está en su lugar. Cuida lo alcanzado: el equilibrio pide atención.'],
  ['未濟', 'wèi jì', 'Antes del logro', 'Aún no se ha cruzado el río. Con cuidado y paciencia, la orilla está cerca.'],
];

export interface Hexagram {
  number: number;
  glyph: string;
  zh: string;
  pinyin: string;
  title: string;
  reflection: string;
  lower: Trigram;
  upper: Trigram;
  /** Seis líneas de abajo arriba. */
  lines: number[];
}

function trigramOf(lines: number[]): Trigram {
  return Object.values(TRIGRAMS).find((t) => t.lines.every((l, i) => l === lines[i]))!;
}

export function hexagramFromLines(lines: number[]): Hexagram {
  const lower = trigramOf(lines.slice(0, 3));
  const upper = trigramOf(lines.slice(3, 6));
  const number = KING_WEN[ORDER.indexOf(lower.id)][ORDER.indexOf(upper.id)];
  const [zh, pinyin, title, reflection] = HEX[number - 1];
  return { number, glyph: String.fromCodePoint(0x4dc0 + number - 1), zh, pinyin, title, reflection, lower, upper, lines: [...lines] };
}

/**
 * Método de las tres monedas: cara = 3, cruz = 2. La suma da 6 (yin
 * mutable), 7 (yang), 8 (yin) o 9 (yang mutable).
 */
export function tossLine(random: () => number = Math.random): 6 | 7 | 8 | 9 {
  let sum = 0;
  for (let i = 0; i < 3; i++) sum += random() < 0.5 ? 3 : 2;
  return sum as 6 | 7 | 8 | 9;
}

export interface Reading {
  tosses: (6 | 7 | 8 | 9)[];
  primary: Hexagram;
  /** Hexagrama al que se transforma si hay líneas mutables. */
  changed: Hexagram | null;
  changing: number[];
}

export function readingFromTosses(tosses: (6 | 7 | 8 | 9)[]): Reading {
  const lines = tosses.map((t) => (t === 7 || t === 9 ? 1 : 0));
  const changing = tosses.flatMap((t, i) => (t === 6 || t === 9 ? [i] : []));
  const primary = hexagramFromLines(lines);
  const changed = changing.length ? hexagramFromLines(lines.map((l, i) => (changing.includes(i) ? 1 - l : l))) : null;
  return { tosses, primary, changed, changing };
}
