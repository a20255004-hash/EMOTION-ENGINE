export interface Emotion {
  id: string;
  label: string;
  /** Frase corta que aparece en la tarjeta de la emoción. */
  tagline: string;
  /** Color de la tarjeta (tono suave, nunca oscuro). */
  tint: string;
  /** Qué suele pasar, dicho con calidez. */
  message: string;
  /** Respiración sugerida: segundos de inhalar, sostener y exhalar. */
  breath: [number, number, number];
  /** Preguntas para escribir. */
  prompts: string[];
}

export const EMOTIONS: Emotion[] = [
  {
    id: 'calma',
    label: 'Calma',
    tagline: 'Todo va a su ritmo',
    tint: '#d8f0e6',
    message: 'La calma no es ausencia de ruido: es poder escucharte dentro de él. Quédate aquí un momento y registra qué la hizo posible.',
    breath: [4, 2, 6],
    prompts: ['¿Qué hizo posible esta calma hoy?', '¿Dónde la sientes en el cuerpo?', '¿Qué te gustaría repetir mañana?'],
  },
  {
    id: 'tristeza',
    label: 'Tristeza',
    tagline: 'Algo me pesa',
    tint: '#dbe7f7',
    message: 'La tristeza avisa que algo te importa. No tienes que resolverla ahora; basta con darle un lugar y dejar que se mueva como el agua.',
    breath: [4, 4, 6],
    prompts: ['¿Qué me importa tanto que me duele?', '¿Qué necesitaría escuchar de alguien que me quiere?', '¿Qué pequeño gesto de cuidado puedo darme hoy?'],
  },
  {
    id: 'ansiedad',
    label: 'Ansiedad',
    tagline: 'Mi mente va muy rápido',
    tint: '#e8e2f8',
    message: 'Cuando la mente corre, el cuerpo puede enseñarle otro ritmo. Sigue el círculo: exhalar más largo que inhalar le dice a tu sistema que está a salvo.',
    breath: [4, 0, 8],
    prompts: ['¿Qué es lo que más me preocupa en este momento?', '¿Qué parte de eso depende de mí hoy?', '¿Qué es lo único que puedo hacer en la próxima hora?'],
  },
  {
    id: 'alegria',
    label: 'Alegría',
    tagline: 'Hoy me siento ligera',
    tint: '#fdeccd',
    message: 'Las emociones agradables también merecen atención. Nómbrala, saboréala y anota qué la provocó para poder volver a ella.',
    breath: [4, 2, 4],
    prompts: ['¿Qué pasó para que me sienta así?', '¿Con quién me gustaría compartirlo?', '¿Qué quiero recordar de este momento?'],
  },
  {
    id: 'enojo',
    label: 'Enojo',
    tagline: 'Algo no me parece justo',
    tint: '#fbdcd6',
    message: 'El enojo suele proteger un límite o un valor. Deja que la escena se mueva con él y luego baja el ritmo contigo: primero el cuerpo, después las palabras.',
    breath: [4, 4, 8],
    prompts: ['¿Qué límite sentí que cruzaron?', '¿Qué necesito pedir o cambiar?', '¿Qué haré con esta energía en lugar de guardarla?'],
  },
  {
    id: 'cansancio',
    label: 'Cansancio',
    tagline: 'Necesito parar',
    tint: '#e6efd6',
    message: 'Estar cansada también es información. Descansar no es perder tiempo: es parte de poder seguir. Respira despacio y suelta los hombros.',
    breath: [5, 2, 7],
    prompts: ['¿Qué me está quitando más energía últimamente?', '¿Qué puedo soltar o postergar esta semana?', '¿Cómo se vería un descanso real para mí?'],
  },
  {
    id: 'nostalgia',
    label: 'Nostalgia',
    tagline: 'Extraño algo que fue',
    tint: '#f3e0ee',
    message: 'Recordar es una forma de querer. Mira ese recuerdo con ternura y pregúntate qué parte de él todavía puedes llevar contigo.',
    breath: [4, 3, 6],
    prompts: ['¿Qué recuerdo me visita hoy?', '¿Qué sentía yo en esa época que quisiera conservar?', '¿Cómo puedo traer un poco de eso al presente?'],
  },
  {
    id: 'gratitud',
    label: 'Gratitud',
    tagline: 'Algo me llenó el corazón',
    tint: '#fde3d8',
    message: 'Agradecer entrena la atención hacia lo que sí está. Escribir tres cosas concretas hace que el sentimiento dure más que el momento.',
    breath: [4, 4, 4],
    prompts: ['¿Qué tres cosas concretas agradezco hoy?', '¿Quién me ayudó, aunque sea sin saberlo?', '¿Cómo puedo devolver un poco de esto?'],
  },
  {
    id: 'otra',
    label: 'Otra',
    tagline: 'No sé ponerle nombre',
    tint: '#e4e4f4',
    message: 'No todo lo que sientes cabe en una palabra, y está bien. Quédate un momento con este paisaje, nota dónde lo sientes en el cuerpo y deja que el nombre aparezca solo, o no.',
    breath: [4, 2, 6],
    prompts: ['Si esta sensación tuviera forma o color, ¿cómo sería?', '¿En qué parte del cuerpo la noto?', '¿Qué me está queriendo decir?'],
  },
];
