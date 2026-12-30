import { clampParam, type NumericParamId, type VisualParams } from '../../shared/params';

/**
 * Equilibrio yin-yang de la escena. -1 es yin pleno (quietud, recogimiento,
 * niebla, colores apagados) y +1 yang pleno (movimiento, luz, energía).
 * Se calcula siempre desde la escena de partida (`base`), así que volver al
 * centro devuelve exactamente lo que había.
 */
const WEIGHTS: Partial<Record<NumericParamId, number>> = {
  speed: 0.55,
  turbulence: 0.6,
  waveAmplitude: 0.35,
  intensity: 0.6,
  lightIntensity: 0.25,
  exposure: 0.08,
  fogDensity: -0.45,
  particleSpeed: 0.5,
  cameraSpeed: 0.6,
  saturation: 0.18,
};

export function yinYangPatch(base: VisualParams, v: number): Partial<VisualParams> {
  const t = Math.max(-1, Math.min(1, v));
  const out: Partial<VisualParams> = {};
  for (const [id, w] of Object.entries(WEIGHTS) as [NumericParamId, number][]) {
    out[id] = t === 0 ? base[id] : Number(clampParam(id, base[id] * (1 + w * t)).toFixed(3));
  }
  return out;
}

/** Texto que acompaña a cada posición del deslizador. */
export function yinYangLabel(v: number): { title: string; text: string } {
  if (v <= -0.6) return { title: 'Yin pleno · 陰', text: 'Quietud, frescor y recogimiento. El paisaje se vuelve lento, brumoso y silencioso, como el agua en invierno.' };
  if (v < -0.15) return { title: 'Hacia el yin', text: 'Todo se suaviza: menos movimiento, más niebla, la luz se retira un poco.' };
  if (v <= 0.15) return { title: 'Centro · 中', text: 'Yin y yang en equilibrio: cada uno contiene la semilla del otro.' };
  if (v < 0.6) return { title: 'Hacia el yang', text: 'Despierta el movimiento: más luz, más brillo, el aire se aclara.' };
  return { title: 'Yang pleno · 陽', text: 'Energía, calor y expansión. El paisaje se mueve con fuerza, como el sol del mediodía.' };
}
