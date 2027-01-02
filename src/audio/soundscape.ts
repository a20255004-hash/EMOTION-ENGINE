/**
 * Paisajes sonoros generativos: cada escenario tiene su propio ambiente,
 * sintetizado en tiempo real con la Web Audio API (osciladores, ruido,
 * filtros y eventos aleatorios). Nada está pregrabado: se adapta a los
 * parámetros de la escena (velocidad, turbulencia, ondas) y, al pasar por el
 * analizador, también puede mover la imagen con las vinculaciones de audio.
 */
import type { VisualParams, WorldId } from '../../shared/params';
import { audioEngine } from './AudioEngine';

interface Voice {
  /** Se llama ~5 veces por segundo para programar eventos y seguir los parámetros. */
  tick(now: number, p: VisualParams): void;
  stop(at: number): void;
  /** Sonido al tocar la escena (si no se define, suena una campana pentatónica). */
  tap?(t: number): void;
}

interface Kit {
  ctx: AudioContext;
  out: GainNode;
  noise: AudioBuffer;
  brown: AudioBuffer;
  nodes: AudioScheduledSourceNode[];
}

export const SOUNDSCAPE_INFO: Record<WorldId, string> = {
  ocean: 'Oleaje que respira, espuma y campanas lejanas',
  cosmos: 'Drones profundos, brillo estelar y pulsos de radio',
  atmosphere: 'Viento entre montañas y pájaros',
  aurora: 'Viento polar, coro etéreo y destellos de hielo',
  forest: 'Grillos, brisa entre hojas y un búho',
  neon: 'Synthwave a tempo con la velocidad de la escena',
  desert: 'Ráfagas de arena y una melodía de duduk',
  abyss: 'Rumor profundo, burbujas, sonar y cantos de ballena',
  crystal: 'Campanas de cristal con eco de caverna',
  vortex: 'Drone pulsante y ráfagas de energía',
  zen: 'Agua que gotea, shishi-odoshi de bambú, shakuhachi y un cuenco lejano',
  bamboo: 'Viento entre cañas, chasquidos de bambú y una flauta dizi',
  lotus: 'Agua mansa, ranas, gotas y un guzheng al amanecer',
  inkmountains: 'Guqin grave, campana de templo, viento y grullas',
  lanterns: 'Grillos, crepitar del fuego, agua y un erhu nocturno',
  sakura: 'Brisa, ruiseñor japonés y arpegios de koto',
  storm: 'Lluvia intensa, viento y truenos que retumban',
  volcano: 'Rugido profundo, lava que burbujea y estallidos',
  waterfall: 'El estruendo del agua, aves tropicales y cigarras',
  meadow: 'Brisa entre la lavanda, abejas, alondras y una campana lejana',
  winter: 'Viento suave, chimenea que crepita, cascabeles y un búho',
  planet: 'Drone cósmico, brillo de anillos y pulsos de púlsar',
};

/**
 * Escalas pentatónicas (en notas MIDI). Las cinco notas chinas
 * 宮 gōng, 商 shāng, 角 jué, 徵 zhǐ y 羽 yǔ corresponden a do-re-mi-sol-la.
 */
export const PENTA = {
  gong: [62, 64, 66, 69, 71],
  yu: [57, 60, 62, 64, 67],
  yo: [62, 64, 67, 69, 71],
  in: [64, 65, 69, 71, 72],
} as const;

// ---------- utilidades ----------
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

function makeNoise(ctx: AudioContext, brown: boolean): AudioBuffer {
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (brown) {
      last = (last + 0.02 * w) / 1.02;
      d[i] = last * 3.5;
    } else d[i] = w;
  }
  return buf;
}

function loopNoise(k: Kit, brown = false): AudioBufferSourceNode {
  const s = k.ctx.createBufferSource();
  s.buffer = brown ? k.brown : k.noise;
  s.loop = true;
  s.loopStart = Math.random() * 2;
  s.start(0, Math.random() * 3);
  k.nodes.push(s);
  return s;
}

function lfo(k: Kit, freq: number, depth: number, target: AudioParam, type: OscillatorType = 'sine') {
  const o = k.ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = k.ctx.createGain();
  g.gain.value = depth;
  o.connect(g).connect(target);
  o.start();
  k.nodes.push(o);
  return o;
}

function filter(k: Kit, type: BiquadFilterType, freq: number, q = 0.7) {
  const f = k.ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

function gain(k: Kit, v: number) {
  const g = k.ctx.createGain();
  g.gain.value = v;
  return g;
}

/** Nota con envolvente; se limpia sola al terminar. */
function note(
  k: Kit,
  dest: AudioNode,
  o: { freq: number; t: number; dur: number; vol: number; type?: OscillatorType; attack?: number; glideTo?: number; detune?: number },
) {
  const osc = k.ctx.createOscillator();
  osc.type = o.type ?? 'sine';
  osc.frequency.setValueAtTime(o.freq, o.t);
  if (o.glideTo) osc.frequency.exponentialRampToValueAtTime(o.glideTo, o.t + o.dur);
  if (o.detune) osc.detune.value = o.detune;
  const g = k.ctx.createGain();
  const a = o.attack ?? 0.01;
  g.gain.setValueAtTime(0.0001, o.t);
  g.gain.exponentialRampToValueAtTime(o.vol, o.t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, o.t + o.dur);
  osc.connect(g).connect(dest);
  osc.start(o.t);
  osc.stop(o.t + o.dur + 0.05);
  osc.onended = () => g.disconnect();
}

/** Campana inarmónica (cristal, metal). */
function bell(k: Kit, dest: AudioNode, freq: number, t: number, vol: number, dur = 3) {
  for (const [ratio, v] of [
    [1, 1],
    [2.76, 0.45],
    [5.4, 0.25],
    [8.93, 0.12],
  ] as const) {
    note(k, dest, { freq: freq * ratio, t, dur: dur / Math.sqrt(ratio), vol: vol * v, attack: 0.003 });
  }
}

function noiseBurst(k: Kit, dest: AudioNode, t: number, dur: number, vol: number, f0: number, f1: number, q = 1) {
  const s = k.ctx.createBufferSource();
  s.buffer = k.noise;
  const f = filter(k, 'bandpass', f0, q);
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(dest);
  s.start(t, Math.random() * 2, dur + 0.1);
  s.onended = () => g.disconnect();
}

function echo(k: Kit, time: number, fb: number, wet: number): AudioNode {
  const input = k.ctx.createGain();
  const d = k.ctx.createDelay(2);
  d.delayTime.value = time;
  const f = k.ctx.createGain();
  f.gain.value = fb;
  const w = k.ctx.createGain();
  w.gain.value = wet;
  const lp = filter(k, 'lowpass', 3500);
  input.connect(k.out);
  input.connect(d);
  d.connect(lp).connect(f).connect(d);
  lp.connect(w).connect(k.out);
  return input;
}

/** Planificador de eventos aleatorios con intervalo variable. */
function every(min: number, max: number, fn: (t: number) => void) {
  let next = 0;
  return (now: number, scale = 1) => {
    if (next === 0) next = now + rand(min, max) * 0.4;
    while (next < now + 0.3) {
      fn(Math.max(next, now + 0.02));
      next += rand(min, max) / Math.max(0.2, scale);
    }
  };
}


// ---------- instrumentos de inspiración oriental ----------

/** Cuerda pulsada (guzheng, koto, guqin): sierra filtrada que se apaga, con un leve doblado de afinación. */
function pluck(k: Kit, dest: AudioNode, freq: number, t: number, vol: number, dur = 2.6, bend = 0) {
  const o = k.ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(freq * (1 + bend), t);
  if (bend) o.frequency.exponentialRampToValueAtTime(freq, t + 0.16);
  const o2 = k.ctx.createOscillator();
  o2.type = 'triangle';
  o2.frequency.setValueAtTime(freq * 2.003, t);
  const f = k.ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.Q.value = 1.5;
  f.frequency.setValueAtTime(Math.min(9000, freq * 9), t);
  f.frequency.exponentialRampToValueAtTime(Math.max(200, freq * 1.3), t + dur * 0.45);
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
  g.gain.exponentialRampToValueAtTime(vol * 0.35, t + 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const g2 = k.ctx.createGain();
  g2.gain.value = 0.25;
  o.connect(f);
  o2.connect(g2).connect(f);
  f.connect(g).connect(dest);
  for (const x of [o, o2]) {
    x.start(t);
    x.stop(t + dur + 0.05);
  }
  o.onended = () => g.disconnect();
}

/** Flauta de bambú (shakuhachi, dizi): seno con soplo de aire y vibrato que llega tarde. */
function flute(k: Kit, dest: AudioNode, freq: number, t: number, dur: number, vol: number, from?: number) {
  const o = k.ctx.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(from ?? freq, t);
  if (from) o.frequency.exponentialRampToValueAtTime(freq, t + 0.25);
  const vib = k.ctx.createOscillator();
  vib.frequency.value = 5 + Math.random();
  const vibDepth = k.ctx.createGain();
  vibDepth.gain.setValueAtTime(0, t);
  vibDepth.gain.linearRampToValueAtTime(freq * 0.012, t + Math.min(dur * 0.6, 0.9));
  vib.connect(vibDepth).connect(o.frequency);
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.22);
  g.gain.setValueAtTime(vol, t + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(dest);
  const air = k.ctx.createBufferSource();
  air.buffer = k.noise;
  const bp = filter(k, 'bandpass', freq * 2, 1.4);
  const ga = k.ctx.createGain();
  ga.gain.setValueAtTime(0.0001, t);
  ga.gain.exponentialRampToValueAtTime(vol * 0.5, t + 0.08);
  ga.gain.exponentialRampToValueAtTime(vol * 0.12, t + 0.4);
  ga.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  air.connect(bp).connect(ga).connect(dest);
  air.start(t, Math.random() * 2, dur + 0.1);
  for (const x of [o, vib]) {
    x.start(t);
    x.stop(t + dur + 0.05);
  }
  o.onended = () => {
    g.disconnect();
    ga.disconnect();
  };
}

/** Frase melódica lenta sobre una escala: el gesto típico de flauta o erhu. */
function phrase(k: Kit, dest: AudioNode, scale: readonly number[], t: number, vol: number, octave = 0, voice: 'flute' | 'erhu' = 'flute') {
  const len = 3 + Math.floor(Math.random() * 3);
  let idx = Math.floor(Math.random() * scale.length);
  let at = t;
  let prev: number | undefined;
  for (let i = 0; i < len; i++) {
    idx = Math.max(0, Math.min(scale.length - 1, idx + pick([-2, -1, 1, 1, 2])));
    const f = mtof(scale[idx] + octave);
    const dur = i === len - 1 ? rand(2.2, 3.2) : rand(0.6, 1.4);
    if (voice === 'flute') flute(k, dest, f, at, dur, vol, prev && Math.random() < 0.4 ? prev : undefined);
    else erhu(k, dest, f, at, dur, vol, prev);
    prev = f;
    at += dur * 0.92;
  }
}

/** Erhu: cuerda frotada nasal, con portamento entre notas y vibrato amplio. */
function erhu(k: Kit, dest: AudioNode, freq: number, t: number, dur: number, vol: number, from?: number) {
  const o = k.ctx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(from ?? freq, t);
  if (from) o.frequency.exponentialRampToValueAtTime(freq, t + 0.18);
  const vib = k.ctx.createOscillator();
  vib.frequency.value = 5.5;
  const vd = k.ctx.createGain();
  vd.gain.setValueAtTime(0, t);
  vd.gain.linearRampToValueAtTime(freq * 0.018, t + dur * 0.5);
  vib.connect(vd).connect(o.frequency);
  const f1 = filter(k, 'bandpass', 900, 2.5);
  const f2 = filter(k, 'lowpass', 2600);
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.18);
  g.gain.setValueAtTime(vol * 0.9, t + dur * 0.75);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f1).connect(f2).connect(g).connect(dest);
  for (const x of [o, vib]) {
    x.start(t);
    x.stop(t + dur + 0.05);
  }
  o.onended = () => g.disconnect();
}

/** Cuenco tibetano o campana de templo: parciales inarmónicos con batido lento y cola larga. */
function bowl(k: Kit, dest: AudioNode, freq: number, t: number, vol: number, dur = 9) {
  for (const [ratio, v] of [
    [1, 1],
    [2.71, 0.5],
    [5.12, 0.22],
    [8.3, 0.08],
  ] as const) {
    for (const beat of [-0.6, 0.6]) {
      note(k, dest, { freq: freq * ratio + beat, t, dur: dur / Math.sqrt(ratio), vol: (vol * v) / 2, attack: 0.008 });
    }
  }
}

/** Bloque de madera, golpe de caña o shishi-odoshi: tono que cae muy rápido más un chasquido. */
function wood(k: Kit, dest: AudioNode, freq: number, t: number, vol: number) {
  note(k, dest, { freq, glideTo: freq * 0.55, t, dur: 0.18, vol, attack: 0.002 });
  noiseBurst(k, dest, t, 0.05, vol * 0.5, 2500, 1800, 2);
}

/** Gota de agua: un silbido corto que sube. */
function drip(k: Kit, dest: AudioNode, t: number, vol: number) {
  const f = rand(700, 1300);
  note(k, dest, { freq: f, glideTo: f * 2.4, t, dur: 0.09, vol, attack: 0.002 });
}

const stopAll = (k: Kit, at: number) => {
  for (const n of k.nodes) {
    try {
      n.stop(at);
    } catch {
      /* ya detenido */
    }
  }
};

// ---------- recetas por escenario ----------
type Recipe = (k: Kit) => Voice;

const ocean: Recipe = (k) => {
  const surf = gain(k, 0.0);
  loopNoise(k, true).connect(filter(k, 'lowpass', 500)).connect(surf).connect(k.out);
  const swell = lfo(k, 0.1, 0.35, surf.gain);
  surf.gain.value = 0.45;
  const foam = gain(k, 0.02);
  loopNoise(k).connect(filter(k, 'highpass', 3000)).connect(foam).connect(k.out);
  lfo(k, 0.1, 0.02, foam.gain);
  const sub = k.ctx.createOscillator();
  sub.frequency.value = 55;
  sub.connect(gain(k, 0.03)).connect(k.out);
  sub.start();
  k.nodes.push(sub);
  const bells = echo(k, 0.45, 0.4, 0.5);
  const chimes = every(3, 8, (t) => bell(k, bells, mtof(pick([72, 74, 76, 79, 81, 84])), t, 0.04, 4));
  return {
    tick(now, p) {
      swell.frequency.setTargetAtTime(0.06 + p.speed * 0.06, now, 0.5);
      surf.gain.setTargetAtTime(0.25 + p.waveAmplitude * 0.25, now, 0.5);
      chimes(now, 0.5 + p.speed * 0.5);
    },
    stop: (at) => stopAll(k, at),
  };
};

const cosmos: Recipe = (k) => {
  const lp = filter(k, 'lowpass', 600, 2);
  const drone = gain(k, 0.05);
  for (const [f, d] of [
    [55, -6],
    [82.4, 5],
    [110, 0],
  ]) {
    const o = k.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = f;
    o.detune.value = d;
    o.connect(lp);
    o.start();
    k.nodes.push(o);
  }
  lp.connect(drone).connect(k.out);
  const sweep = lfo(k, 0.04, 450, lp.frequency);
  const shimmer = gain(k, 0.012);
  for (const f of [1760, 2637]) {
    const o = k.ctx.createOscillator();
    o.frequency.value = f;
    o.connect(shimmer);
    o.start();
    k.nodes.push(o);
  }
  shimmer.connect(k.out);
  lfo(k, 0.3, 0.01, shimmer.gain);
  const space = echo(k, 0.6, 0.5, 0.6);
  const pings = every(1.5, 4.5, (t) => note(k, space, { freq: mtof(pick([81, 84, 86, 88, 91, 93])), t, dur: 1.2, vol: 0.05, type: 'triangle' }));
  return {
    tick(now, p) {
      sweep.frequency.setTargetAtTime(0.02 + p.speed * 0.05, now, 1);
      lp.Q.setTargetAtTime(1 + p.turbulence * 6, now, 1);
      pings(now, 0.5 + p.speed * 0.6);
    },
    stop: (at) => stopAll(k, at),
  };
};

function wind(k: Kit, center: number, vol: number, q = 0.8) {
  const bp = filter(k, 'bandpass', center, q);
  const g = gain(k, vol);
  loopNoise(k).connect(bp).connect(g).connect(k.out);
  const sweep = lfo(k, 0.07, center * 0.5, bp.frequency);
  const gust = lfo(k, 0.11, vol * 0.6, g.gain);
  return { bp, g, sweep, gust };
}

const atmosphere: Recipe = (k) => {
  const w = wind(k, 600, 0.12);
  const birds = every(4, 11, (t) => {
    const n = 2 + Math.floor(Math.random() * 4);
    const base = rand(2400, 3600);
    for (let i = 0; i < n; i++) note(k, k.out, { freq: base, glideTo: base * rand(1.2, 1.6), t: t + i * 0.13, dur: 0.09, vol: 0.03 });
  });
  return {
    tick(now, p) {
      w.g.gain.setTargetAtTime(0.06 + p.turbulence * 0.08, now, 1);
      w.sweep.frequency.setTargetAtTime(0.04 + p.speed * 0.06, now, 1);
      birds(now);
    },
    stop: (at) => stopAll(k, at),
  };
};

const aurora: Recipe = (k) => {
  const w = wind(k, 1800, 0.035, 0.5);
  const choir = gain(k, 0.0);
  const lp = filter(k, 'lowpass', 1800);
  choir.connect(lp).connect(k.out);
  const chords = [
    [62, 65, 69, 76],
    [58, 65, 70, 74],
    [60, 64, 67, 74],
    [57, 64, 69, 72],
  ];
  const voices: OscillatorNode[] = [];
  for (let i = 0; i < 4; i++) {
    const o = k.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = mtof(chords[0][i]);
    lfo(k, 4 + i * 0.3, 3, o.detune);
    o.connect(choir);
    o.start();
    k.nodes.push(o);
    voices.push(o);
  }
  choir.gain.value = 0.025;
  let ci = 0;
  const change = every(10, 14, (t) => {
    ci = (ci + 1) % chords.length;
    voices.forEach((o, i) => o.frequency.setTargetAtTime(mtof(chords[ci][i]), t, 1.5));
  });
  const ice = echo(k, 0.33, 0.45, 0.6);
  const tinkles = every(0.8, 3, (t) => note(k, ice, { freq: mtof(pick([86, 88, 91, 93, 96, 98])), t, dur: 0.6, vol: 0.025 }));
  return {
    tick(now, p) {
      w.g.gain.setTargetAtTime(0.02 + p.turbulence * 0.04, now, 1);
      change(now);
      tinkles(now, 0.4 + p.particleDensity);
    },
    stop: (at) => stopAll(k, at),
  };
};

const forest: Recipe = (k) => {
  const crickets: GainNode[] = [];
  for (const [f, rate] of [
    [4300, 28],
    [5100, 34],
  ]) {
    const o = k.ctx.createOscillator();
    o.frequency.value = f;
    const am = gain(k, 0);
    const env = gain(k, 0.012);
    o.connect(am).connect(env).connect(k.out);
    o.start();
    k.nodes.push(o);
    lfo(k, rate, 1, am.gain, 'square');
    lfo(k, rand(0.3, 0.6), 0.012, env.gain);
    crickets.push(env);
  }
  const leaves = wind(k, 2200, 0.015, 0.6);
  const owl = every(12, 22, (t) => {
    for (const [dt, f] of [
      [0, 390],
      [0.55, 370],
      [0.9, 370],
    ]) note(k, k.out, { freq: f, glideTo: f * 0.92, t: t + dt, dur: 0.35, vol: 0.05, attack: 0.05 });
  });
  return {
    tick(now, p) {
      leaves.g.gain.setTargetAtTime(0.008 + p.turbulence * 0.02, now, 1);
      owl(now);
    },
    stop: (at) => stopAll(k, at),
  };
};

const neon: Recipe = (k) => {
  const lp = filter(k, 'lowpass', 1400, 4);
  const synth = gain(k, 0.05);
  lp.connect(synth).connect(echo(k, 0.375, 0.3, 0.35));
  lfo(k, 0.05, 700, lp.frequency);
  const prog = [
    [57, 60, 64, 67],
    [53, 57, 60, 65],
    [48, 52, 55, 60],
    [55, 59, 62, 67],
  ];
  let step = 0;
  let next = 0;
  return {
    tick(now, p) {
      const bpm = 84 + p.speed * 36;
      const s16 = 60 / bpm / 4;
      if (next < now) next = now + 0.05;
      while (next < now + 0.3) {
        const bar = Math.floor(step / 16) % 4;
        const chord = prog[bar];
        const n = chord[step % 4] + (step % 8 >= 4 ? 12 : 0);
        note(k, lp, { freq: mtof(n), t: next, dur: s16 * 0.9, vol: 0.5, type: 'sawtooth', detune: 6 });
        if (step % 2 === 0) note(k, k.out, { freq: mtof(chord[0] - 24), t: next, dur: s16 * 1.8, vol: 0.08, type: 'sawtooth' });
        if (step % 4 === 0) note(k, k.out, { freq: 120, glideTo: 40, t: next, dur: 0.25, vol: 0.18 });
        if (step % 8 === 4) noiseBurst(k, k.out, next, 0.18, 0.08, 1800, 1200, 0.8);
        step++;
        next += s16;
      }
      lp.Q.setTargetAtTime(2 + p.turbulence * 6, now, 0.5);
    },
    stop: (at) => stopAll(k, at),
  };
};

const desert: Recipe = (k) => {
  const w = wind(k, 300, 0.12, 0.6);
  const hiss = gain(k, 0.01);
  loopNoise(k).connect(filter(k, 'highpass', 4500)).connect(hiss).connect(k.out);
  lfo(k, 0.11, 0.01, hiss.gain);
  const drone = gain(k, 0.03);
  for (const f of [98, 146.8]) {
    const o = k.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    lfo(k, 0.2, 4, o.detune);
    o.connect(drone);
    o.start();
    k.nodes.push(o);
  }
  drone.connect(k.out);
  const duduk = filter(k, 'lowpass', 1600, 1);
  duduk.connect(echo(k, 0.5, 0.35, 0.4));
  const scale = [64, 65, 68, 69, 71, 72, 74, 76];
  const melody = every(8, 14, (t) => {
    let idx = Math.floor(Math.random() * 4);
    let tt = t;
    for (let i = 0; i < 4; i++) {
      idx = Math.max(0, Math.min(scale.length - 1, idx + pick([-1, 1, 1, 2, -2])));
      const dur = pick([0.6, 0.9, 1.4]);
      note(k, duduk, { freq: mtof(scale[idx]), t: tt, dur, vol: 0.06, type: 'sawtooth', attack: 0.12 });
      tt += dur * 0.85;
    }
  });
  return {
    tick(now, p) {
      w.g.gain.setTargetAtTime(0.06 + p.turbulence * 0.12, now, 1);
      melody(now);
    },
    stop: (at) => stopAll(k, at),
  };
};

const abyss: Recipe = (k) => {
  const rumble = gain(k, 0.5);
  loopNoise(k, true).connect(filter(k, 'lowpass', 180)).connect(rumble).connect(k.out);
  lfo(k, 0.05, 0.2, rumble.gain);
  const water = filter(k, 'lowpass', 900);
  water.connect(echo(k, 0.7, 0.45, 0.5));
  const bubbles = every(0.4, 2.2, (t) => {
    const n = 1 + Math.floor(Math.random() * 5);
    for (let i = 0; i < n; i++) {
      const f = rand(250, 700);
      note(k, k.out, { freq: f, glideTo: f * rand(2, 3), t: t + i * rand(0.04, 0.12), dur: 0.06, vol: 0.05 });
    }
  });
  const sonar = every(9, 14, (t) => note(k, water, { freq: 1180, t, dur: 2.2, vol: 0.05 }));
  const whale = every(14, 24, (t) => {
    const o = k.ctx.createOscillator();
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(120, t + 1.8);
    o.frequency.exponentialRampToValueAtTime(260, t + 4);
    const g = k.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.06, t + 0.8);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4.2);
    const vib = k.ctx.createOscillator();
    vib.frequency.value = 5;
    const vg = k.ctx.createGain();
    vg.gain.value = 8;
    vib.connect(vg).connect(o.detune);
    vib.start(t);
    vib.stop(t + 4.3);
    o.connect(g).connect(water);
    o.start(t);
    o.stop(t + 4.3);
    o.onended = () => g.disconnect();
  });
  return {
    tick(now, p) {
      bubbles(now, 0.4 + p.particleDensity);
      sonar(now);
      whale(now);
    },
    stop: (at) => stopAll(k, at),
  };
};

const crystal: Recipe = (k) => {
  const cave = echo(k, 0.42, 0.55, 0.7);
  const drone = k.ctx.createOscillator();
  drone.frequency.value = 73.4;
  drone.connect(gain(k, 0.04)).connect(k.out);
  drone.start();
  k.nodes.push(drone);
  const bells = every(0.8, 2.6, (t) => bell(k, cave, mtof(pick([74, 76, 78, 81, 83, 86, 88])), t, 0.035, 3.5));
  const drips = every(3, 7, (t) => note(k, cave, { freq: 1500, glideTo: 600, t, dur: 0.08, vol: 0.04 }));
  return {
    tick(now, p) {
      bells(now, 0.5 + p.complexity);
      drips(now);
    },
    stop: (at) => stopAll(k, at),
  };
};

const vortex: Recipe = (k) => {
  const lp = filter(k, 'lowpass', 800, 6);
  const pulse = gain(k, 0.5);
  const out = gain(k, 0.06);
  for (const d of [-8, 8]) {
    const o = k.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 73.4;
    o.detune.value = d;
    o.connect(lp);
    o.start();
    k.nodes.push(o);
  }
  lp.connect(pulse).connect(out).connect(k.out);
  const trem = lfo(k, 4, 0.45, pulse.gain, 'square');
  const sweep = lfo(k, 0.1, 600, lp.frequency);
  const sub = k.ctx.createOscillator();
  sub.frequency.value = 36.7;
  sub.connect(gain(k, 0.06)).connect(k.out);
  sub.start();
  k.nodes.push(sub);
  const whoosh = every(2, 4.5, (t) => noiseBurst(k, k.out, t, 1.4, 0.07, 300, 4000, 1.5));
  return {
    tick(now, p) {
      trem.frequency.setTargetAtTime(2 + p.speed * 4, now, 0.3);
      sweep.frequency.setTargetAtTime(0.05 + p.speed * 0.15, now, 0.5);
      lp.Q.setTargetAtTime(3 + p.turbulence * 8, now, 0.5);
      whoosh(now, 0.5 + p.speed * 0.6);
    },
    stop: (at) => stopAll(k, at),
  };
};


// ---------- escenarios orientales ----------

const zen: Recipe = (k) => {
  const w = wind(k, 900, 0.03, 0.6);
  // Hilo de agua de la fuente de bambú.
  const trickle = gain(k, 0.03);
  loopNoise(k).connect(filter(k, 'bandpass', 2400, 1.2)).connect(trickle).connect(k.out);
  lfo(k, 0.7, 0.012, trickle.gain);
  const space = echo(k, 0.5, 0.45, 0.55);
  const drips = every(1.2, 3.5, (t) => drip(k, space, t, 0.025));
  // Shishi-odoshi: el bambú se llena, cae y golpea la piedra.
  const knock = every(14, 26, (t) => {
    wood(k, space, 420, t, 0.18);
    noiseBurst(k, k.out, t + 0.05, 0.6, 0.03, 1800, 600, 1);
  });
  const shaku = every(16, 30, (t) => phrase(k, space, PENTA.yo, t, 0.045, -12));
  const temple = every(28, 45, (t) => bowl(k, space, mtof(45), t, 0.05, 11));
  return {
    tick(now, p) {
      w.g.gain.setTargetAtTime(0.015 + p.turbulence * 0.03, now, 1);
      drips(now, 0.5 + p.speed * 0.5);
      knock(now);
      shaku(now);
      temple(now);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      bowl(k, space, mtof(pick([...PENTA.yo])), t, 0.07, 7);
    },
  };
};

const bamboo: Recipe = (k) => {
  const leaves = wind(k, 2600, 0.05, 0.5);
  const low = wind(k, 380, 0.04, 0.7);
  const space = echo(k, 0.38, 0.35, 0.45);
  // Las cañas chocan entre sí: golpes huecos en grupos.
  const clacks = every(2.5, 7, (t) => {
    const n = 1 + Math.floor(Math.random() * 3);
    const f = rand(260, 520);
    for (let i = 0; i < n; i++) wood(k, space, f * rand(0.9, 1.15), t + i * rand(0.08, 0.2), 0.06);
  });
  const creak = every(6, 14, (t) => note(k, k.out, { freq: rand(140, 220), glideTo: rand(110, 180), t, dur: rand(0.6, 1.2), vol: 0.015, type: 'sawtooth', attack: 0.2 }));
  const dizi = every(14, 26, (t) => phrase(k, space, PENTA.gong, t, 0.04, 12));
  const birds = every(8, 16, (t) => {
    const base = rand(2600, 3600);
    for (let i = 0; i < 3; i++) note(k, k.out, { freq: base, glideTo: base * 1.3, t: t + i * 0.16, dur: 0.1, vol: 0.02 });
  });
  return {
    tick(now, p) {
      leaves.g.gain.setTargetAtTime(0.02 + p.turbulence * 0.06, now, 0.8);
      leaves.gust.frequency.setTargetAtTime(0.08 + p.speed * 0.12, now, 1);
      low.g.gain.setTargetAtTime(0.02 + p.turbulence * 0.03, now, 1);
      clacks(now, 0.4 + p.turbulence);
      creak(now);
      dizi(now);
      birds(now);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      noiseBurst(k, k.out, t, 1.6, 0.08, 600, 3500, 0.8);
      for (let i = 0; i < 4; i++) wood(k, space, rand(280, 480), t + 0.2 + i * 0.14, 0.07);
    },
  };
};

const lotus: Recipe = (k) => {
  const lap = gain(k, 0.12);
  loopNoise(k, true).connect(filter(k, 'lowpass', 420)).connect(lap).connect(k.out);
  lfo(k, 0.18, 0.05, lap.gain);
  const space = echo(k, 0.42, 0.4, 0.5);
  // Ranas: croar grave pulsado.
  const frogs = every(3, 8, (t) => {
    const n = 2 + Math.floor(Math.random() * 3);
    const f = rand(110, 170);
    for (let i = 0; i < n; i++) {
      const o = k.ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(f, t + i * 0.22);
      const am = k.ctx.createGain();
      am.gain.setValueAtTime(0.0001, t + i * 0.22);
      am.gain.exponentialRampToValueAtTime(0.03, t + i * 0.22 + 0.02);
      am.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.22 + 0.16);
      o.connect(filter(k, 'lowpass', 700)).connect(am).connect(k.out);
      o.start(t + i * 0.22);
      o.stop(t + i * 0.22 + 0.2);
    }
  });
  const drips = every(2, 5, (t) => drip(k, space, t, 0.02));
  // Guzheng: arpegios que caen sobre la escala pentatónica.
  const zheng = every(7, 13, (t) => {
    const start = Math.floor(Math.random() * 3);
    const notes = [...PENTA.gong, ...PENTA.gong.map((n) => n + 12)].slice(start, start + 5 + Math.floor(Math.random() * 3));
    notes.forEach((n, i) => pluck(k, space, mtof(n), t + i * rand(0.12, 0.2), 0.05, 3.2, i === notes.length - 1 ? 0.02 : 0));
  });
  const birds = every(7, 14, (t) => {
    const base = rand(2200, 3000);
    note(k, k.out, { freq: base, glideTo: base * 1.5, t, dur: 0.18, vol: 0.02 });
    note(k, k.out, { freq: base * 1.4, glideTo: base, t: t + 0.22, dur: 0.22, vol: 0.018 });
  });
  return {
    tick(now, p) {
      lap.gain.setTargetAtTime(0.07 + p.turbulence * 0.08, now, 1);
      frogs(now);
      drips(now, 0.6 + p.speed * 0.4);
      zheng(now, 0.6 + p.speed * 0.4);
      birds(now);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      drip(k, space, t, 0.06);
      pluck(k, space, mtof(pick([...PENTA.gong]) + 12), t + 0.05, 0.07, 3.5, 0.03);
    },
  };
};

const inkmountains: Recipe = (k) => {
  const w = wind(k, 700, 0.05, 0.6);
  const high = wind(k, 3200, 0.008, 0.4);
  const space = echo(k, 0.7, 0.5, 0.6);
  // Guqin: cuerdas graves con deslizamientos, nota a nota, con mucho silencio entre medias.
  const qin = every(5, 10, (t) => {
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) pluck(k, space, mtof(pick([...PENTA.yu]) - 12), t + i * rand(0.5, 1.1), 0.08, 5, Math.random() < 0.5 ? rand(-0.04, 0.05) : 0);
  });
  const temple = every(18, 32, (t) => bowl(k, space, mtof(38), t, 0.07, 14));
  // Llamada de grulla: trompeteo agudo con vibrato.
  const crane = every(15, 28, (t) => {
    for (let i = 0; i < 2; i++) {
      const f = rand(820, 980);
      note(k, space, { freq: f, glideTo: f * 1.25, t: t + i * 0.35, dur: 0.3, vol: 0.025, type: 'triangle', attack: 0.03 });
    }
  });
  return {
    tick(now, p) {
      w.g.gain.setTargetAtTime(0.025 + p.turbulence * 0.04, now, 1);
      high.g.gain.setTargetAtTime(0.004 + p.fogDensity * 0.01, now, 1);
      qin(now, 0.5 + p.speed * 0.5);
      temple(now);
      crane(now);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      bowl(k, space, mtof(pick([...PENTA.yu]) - 12), t, 0.06, 9);
      crane(t + 0.6);
    },
  };
};

const lanterns: Recipe = (k) => {
  const crickets: GainNode[] = [];
  for (const [f, rate] of [
    [4600, 30],
    [5300, 24],
  ]) {
    const o = k.ctx.createOscillator();
    o.frequency.value = f;
    const am = gain(k, 0);
    const env = gain(k, 0.01);
    o.connect(am).connect(env).connect(k.out);
    o.start();
    k.nodes.push(o);
    lfo(k, rate, 1, am.gain, 'square');
    lfo(k, rand(0.2, 0.5), 0.01, env.gain);
    crickets.push(env);
  }
  const lap = gain(k, 0.06);
  loopNoise(k, true).connect(filter(k, 'lowpass', 380)).connect(lap).connect(k.out);
  // Crepitar suave de las llamas.
  const crackle = every(0.15, 0.6, (t) => noiseBurst(k, k.out, t, 0.03, rand(0.01, 0.03), rand(1500, 4000), rand(1000, 3000), 3));
  // Colchón cálido en re: tónica, quinta y sexta.
  const pad = gain(k, 0.0);
  const lp = filter(k, 'lowpass', 900);
  pad.connect(lp).connect(k.out);
  for (const n of [50, 57, 62, 66]) {
    const o = k.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = mtof(n);
    lfo(k, rand(0.1, 0.2), 4, o.detune);
    o.connect(pad);
    o.start();
    k.nodes.push(o);
  }
  pad.gain.value = 0.015;
  const space = echo(k, 0.55, 0.45, 0.5);
  const melody = every(16, 28, (t) => phrase(k, space, PENTA.gong, t, 0.035, 0, 'erhu'));
  const chimes = every(9, 18, (t) => {
    for (let i = 0; i < 3; i++) bell(k, space, mtof(pick([...PENTA.gong]) + 24), t + i * rand(0.1, 0.3), 0.015, 2.5);
  });
  return {
    tick(now, p) {
      lap.gain.setTargetAtTime(0.03 + p.turbulence * 0.05, now, 1);
      crackle(now, 0.4 + p.intensity * 0.5);
      melody(now);
      chimes(now, 0.5 + p.particleDensity * 0.8);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      // El papel se enciende y la linterna sube: un soplo y una campanita.
      noiseBurst(k, k.out, t, 0.8, 0.05, 400, 1600, 1);
      bell(k, space, mtof(pick([...PENTA.gong]) + 24), t + 0.3, 0.05, 3);
    },
  };
};

const sakura: Recipe = (k) => {
  const breeze = wind(k, 1500, 0.03, 0.5);
  const space = echo(k, 0.45, 0.4, 0.5);
  // Koto en la escala in (miyako-bushi), con arpegios y notas sueltas.
  const koto = every(6, 11, (t) => {
    const scale = [...PENTA.in, ...PENTA.in.map((n) => n + 12)];
    const start = Math.floor(Math.random() * 4);
    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) pluck(k, space, mtof(scale[start + i]), t + i * rand(0.16, 0.32), 0.05, 2.4, i === n - 1 && Math.random() < 0.5 ? 0.03 : 0);
  });
  // Uguisu (ruiseñor japonés): silbido largo y trino «ho-hokekyo».
  const uguisu = every(12, 22, (t) => {
    note(k, k.out, { freq: 1500, glideTo: 1650, t, dur: 0.9, vol: 0.025, attack: 0.1 });
    const base = 2300;
    for (let i = 0; i < 3; i++) note(k, k.out, { freq: base + i * 180, glideTo: base + i * 180 - 400, t: t + 1.05 + i * 0.13, dur: 0.11, vol: 0.022 });
  });
  const shaku = every(22, 40, (t) => phrase(k, space, PENTA.in, t, 0.03, -12));
  return {
    tick(now, p) {
      breeze.g.gain.setTargetAtTime(0.015 + p.turbulence * 0.04, now, 1);
      koto(now, 0.6 + p.speed * 0.4);
      uguisu(now);
      shaku(now);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      noiseBurst(k, k.out, t, 1.2, 0.06, 900, 2600, 0.7);
      [0, 2, 4].forEach((d, i) => pluck(k, space, mtof(PENTA.in[d] + 12), t + i * 0.12, 0.06, 2.6));
    },
  };
};


// ---------- paisajes de la naturaleza y del espacio ----------

/** Trueno: crujido inicial y retumbo grave que se aleja. */
function thunder(k: Kit, t: number, vol: number, near = false) {
  if (near) noiseBurst(k, k.out, t, 0.25, vol * 0.8, 3000, 900, 0.6);
  const s = k.ctx.createBufferSource();
  s.buffer = k.brown;
  const lp = filter(k, 'lowpass', 260, 0.7);
  lp.frequency.setValueAtTime(near ? 900 : 300, t);
  lp.frequency.exponentialRampToValueAtTime(60, t + 5);
  const g = k.ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + (near ? 0.08 : 0.6));
  g.gain.exponentialRampToValueAtTime(vol * 0.4, t + 1.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 6);
  s.connect(lp).connect(g).connect(k.out);
  s.start(t, Math.random() * 2, 6.2);
  s.onended = () => g.disconnect();
}

const storm: Recipe = (k) => {
  const rain = gain(k, 0.12);
  loopNoise(k).connect(filter(k, 'bandpass', 3200, 0.5)).connect(rain).connect(k.out);
  const body = gain(k, 0.1);
  loopNoise(k, true).connect(filter(k, 'lowpass', 900)).connect(body).connect(k.out);
  const w = wind(k, 500, 0.06, 0.7);
  const patter = every(0.05, 0.2, (t) => noiseBurst(k, k.out, t, 0.03, rand(0.004, 0.012), rand(2500, 6000), rand(1500, 4000), 4));
  const rumbles = every(8, 18, (t) => thunder(k, t, rand(0.12, 0.25)));
  return {
    tick(now, p) {
      rain.gain.setTargetAtTime(0.05 + p.particleDensity * 0.14, now, 1);
      w.g.gain.setTargetAtTime(0.03 + p.turbulence * 0.06, now, 1);
      patter(now, 0.3 + p.particleDensity);
      rumbles(now, 0.4 + p.turbulence);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      thunder(k, t + 0.05, 0.35, true);
    },
  };
};

const volcano: Recipe = (k) => {
  const rumble = gain(k, 0.18);
  loopNoise(k, true).connect(filter(k, 'lowpass', 90, 0.9)).connect(rumble).connect(k.out);
  const swell = lfo(k, 0.07, 0.08, rumble.gain);
  const sub = k.ctx.createOscillator();
  sub.frequency.value = 32;
  sub.connect(gain(k, 0.05)).connect(k.out);
  sub.start();
  k.nodes.push(sub);
  const bubbles = every(0.3, 1.2, (t) => {
    const f = rand(60, 140);
    note(k, k.out, { freq: f, glideTo: f * rand(1.5, 2.5), t, dur: rand(0.08, 0.2), vol: rand(0.03, 0.07), attack: 0.01 });
  });
  const crackle = every(0.08, 0.4, (t) => noiseBurst(k, k.out, t, 0.03, rand(0.01, 0.03), rand(1200, 3500), rand(800, 2500), 3));
  const booms = every(12, 26, (t) => {
    note(k, k.out, { freq: 55, glideTo: 28, t, dur: 2.5, vol: 0.18, attack: 0.02 });
    noiseBurst(k, k.out, t, 1.2, 0.08, 400, 80, 0.7);
  });
  return {
    tick(now, p) {
      swell.frequency.setTargetAtTime(0.04 + p.speed * 0.06, now, 1);
      bubbles(now, 0.4 + p.complexity);
      crackle(now, 0.3 + p.intensity * 0.5);
      booms(now);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      note(k, k.out, { freq: 70, glideTo: 26, t, dur: 3, vol: 0.28, attack: 0.01 });
      noiseBurst(k, k.out, t, 1.6, 0.14, 1200, 90, 0.6);
      for (let i = 0; i < 8; i++) noiseBurst(k, k.out, t + 0.3 + i * rand(0.08, 0.2), 0.04, 0.03, 3000, 1500, 3);
    },
  };
};

const waterfall: Recipe = (k) => {
  const roar = gain(k, 0.16);
  loopNoise(k, true).connect(filter(k, 'lowpass', 1400, 0.5)).connect(roar).connect(k.out);
  const hiss = gain(k, 0.05);
  loopNoise(k).connect(filter(k, 'bandpass', 2600, 0.4)).connect(hiss).connect(k.out);
  lfo(k, 0.13, 0.02, roar.gain);
  // Cigarras: tono agudo con pulsos rápidos que vienen y van.
  const cicada = k.ctx.createOscillator();
  cicada.type = 'square';
  cicada.frequency.value = 5200;
  const cam = gain(k, 0);
  const cenv = gain(k, 0.004);
  cicada.connect(filter(k, 'bandpass', 5200, 6)).connect(cam).connect(cenv).connect(k.out);
  cicada.start();
  k.nodes.push(cicada);
  lfo(k, 45, 1, cam.gain, 'square');
  lfo(k, 0.08, 0.004, cenv.gain);
  const space = echo(k, 0.35, 0.3, 0.35);
  const birds = every(3, 8, (t) => {
    const kind = Math.random();
    if (kind < 0.4) {
      // Tucán: dos notas huecas.
      note(k, space, { freq: rand(500, 700), glideTo: rand(400, 500), t, dur: 0.25, vol: 0.03, type: 'triangle' });
      note(k, space, { freq: rand(500, 700), glideTo: rand(400, 500), t: t + 0.32, dur: 0.25, vol: 0.03, type: 'triangle' });
    } else {
      const base = rand(1800, 3200);
      const n = 3 + Math.floor(Math.random() * 5);
      for (let i = 0; i < n; i++) note(k, space, { freq: base * rand(0.9, 1.2), glideTo: base * rand(1.2, 1.6), t: t + i * 0.09, dur: 0.07, vol: 0.02 });
    }
  });
  return {
    tick(now, p) {
      roar.gain.setTargetAtTime(0.1 + p.waveAmplitude * 0.1, now, 1);
      birds(now);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      noiseBurst(k, k.out, t, 0.7, 0.1, 2200, 500, 0.8);
      drip(k, space, t + 0.2, 0.05);
      bell(k, space, mtof(pick([...PENTA.gong]) + 24), t + 0.3, 0.03, 2.5);
    },
  };
};

const meadow: Recipe = (k) => {
  const breeze = wind(k, 1100, 0.04, 0.5);
  // Abejas: zumbido que se acerca y se aleja.
  const bee = k.ctx.createOscillator();
  bee.type = 'sawtooth';
  bee.frequency.value = 210;
  lfo(k, 7, 6, bee.frequency);
  const beeGain = gain(k, 0.0);
  bee.connect(filter(k, 'bandpass', 420, 2)).connect(beeGain).connect(k.out);
  bee.start();
  k.nodes.push(bee);
  lfo(k, 0.09, 0.008, beeGain.gain);
  beeGain.gain.value = 0.008;
  const space = echo(k, 0.6, 0.35, 0.4);
  const larks = every(4, 9, (t) => {
    const n = 6 + Math.floor(Math.random() * 8);
    let f = rand(2600, 3400);
    for (let i = 0; i < n; i++) {
      f *= rand(0.9, 1.12);
      note(k, k.out, { freq: f, glideTo: f * rand(0.85, 1.2), t: t + i * 0.07, dur: 0.06, vol: 0.018 });
    }
  });
  const church = every(30, 55, (t) => {
    for (let i = 0; i < 3; i++) bell(k, space, mtof(55), t + i * 1.8, 0.03, 5);
  });
  return {
    tick(now, p) {
      breeze.g.gain.setTargetAtTime(0.02 + p.turbulence * 0.05, now, 1);
      larks(now);
      church(now);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      noiseBurst(k, k.out, t, 1.4, 0.06, 700, 2400, 0.7);
      [0, 2, 4].forEach((d, i) => bell(k, space, mtof(PENTA.gong[d] + 24), t + 0.2 + i * 0.15, 0.025, 2.5));
    },
  };
};

const winter: Recipe = (k) => {
  const w = wind(k, 1500, 0.03, 0.4);
  const low = wind(k, 300, 0.025, 0.6);
  const fire = every(0.1, 0.5, (t) => noiseBurst(k, k.out, t, 0.02, rand(0.003, 0.01), rand(1500, 4000), rand(1000, 3000), 3));
  const space = echo(k, 0.5, 0.4, 0.5);
  // Cascabeles de un trineo lejano.
  const sleigh = every(25, 45, (t) => {
    for (let i = 0; i < 16; i++) bell(k, space, mtof(pick([88, 91, 93])), t + i * 0.11 + rand(0, 0.03), 0.008, 0.6);
  });
  const owl = every(18, 34, (t) => {
    for (const [dt, f] of [
      [0, 380],
      [0.6, 360],
      [0.95, 360],
    ]) note(k, space, { freq: f, glideTo: f * 0.92, t: t + dt, dur: 0.35, vol: 0.04, attack: 0.05 });
  });
  return {
    tick(now, p) {
      w.g.gain.setTargetAtTime(0.015 + p.turbulence * 0.04, now, 1);
      low.g.gain.setTargetAtTime(0.015 + p.turbulence * 0.02, now, 1);
      fire(now, 0.5 + p.intensity * 0.3);
      sleigh(now);
      owl(now);
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      noiseBurst(k, k.out, t, 1.2, 0.05, 2400, 900, 0.6);
      for (let i = 0; i < 5; i++) bell(k, space, mtof(pick([84, 86, 88, 91, 93])), t + 0.15 + i * 0.09, 0.02, 1.8);
    },
  };
};

const planet: Recipe = (k) => {
  const drone = gain(k, 0.05);
  const lp = filter(k, 'lowpass', 700, 1);
  for (const [f, d] of [
    [55, 0],
    [55.4, 0],
    [82.5, 3],
    [110, -4],
  ]) {
    const o = k.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = f;
    o.detune.value = d;
    o.connect(lp);
    o.start();
    k.nodes.push(o);
  }
  lp.connect(drone).connect(k.out);
  lfo(k, 0.03, 300, lp.frequency);
  const space = echo(k, 0.8, 0.55, 0.6);
  const shimmer = every(0.4, 1.4, (t) => note(k, space, { freq: mtof(pick([88, 91, 93, 95, 98, 100])), t, dur: 2.2, vol: 0.012, attack: 0.6 }));
  let next = 0;
  return {
    tick(now, p) {
      shimmer(now, 0.4 + p.particleDensity);
      // Púlsar: golpes regulares muy suaves, a un ritmo que sigue a la velocidad.
      if (next < now) next = now + 0.1;
      while (next < now + 0.3) {
        noiseBurst(k, k.out, next, 0.02, 0.012, 1800, 1200, 6);
        next += 1.2 / Math.max(0.3, p.speed);
      }
    },
    stop: (at) => stopAll(k, at),
    tap(t) {
      noiseBurst(k, space, t, 1.4, 0.05, 500, 7000, 2);
      bell(k, space, mtof(pick([84, 86, 91, 93])), t + 0.4, 0.04, 4);
    },
  };
};

const RECIPES: Record<WorldId, Recipe> = { ocean, cosmos, atmosphere, aurora, forest, neon, desert, abyss, crystal, vortex, zen, bamboo, lotus, inkmountains, lanterns, sakura, storm, volcano, waterfall, meadow, winter, planet };

interface Active {
  world: WorldId;
  voice: Voice;
  out: GainNode;
}

/** Controla qué paisaje suena, con fundido cruzado al cambiar de escenario. */
class SoundscapeEngine {
  private current: Active | null = null;
  private enabled = false;
  private volume = 0.6;
  private master: GainNode | null = null;
  private noise: AudioBuffer | null = null;
  private brown: AudioBuffer | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private world: WorldId = 'ocean';
  private params: VisualParams | null = null;
  private listeners = new Set<(on: boolean) => void>();

  get isPlaying() {
    return this.enabled && !!this.current;
  }

  subscribe(fn: (on: boolean) => void) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  /** Debe llamarse desde un gesto del usuario la primera vez (política de autoplay). */
  start() {
    this.init();
    this.enabled = true;
    audioEngine.ambienceOn = true;
    this.switchTo(this.world);
    this.timer ??= setInterval(() => this.tick(), 200);
    this.emit();
  }

  /** Prepara el contexto de audio y la cadena de salida (sin empezar a sonar). */
  private init() {
    const ctx = audioEngine.ensure();
    if (!this.master) {
      this.master = ctx.createGain();
      this.master.gain.value = this.volume;
      // Los paisajes son suaves: un compresor suave y una ganancia de compensación los hacen audibles
      // en altavoces de portátil o móvil sin que los más fuertes saturen.
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -48;
      comp.knee.value = 24;
      comp.ratio.value = 5;
      comp.attack.value = 0.03;
      comp.release.value = 0.4;
      const makeup = ctx.createGain();
      makeup.gain.value = 1.3;
      this.master.connect(comp);
      comp.connect(makeup);
      makeup.connect(audioEngine.ambienceInput());
      this.noise = makeNoise(ctx, false);
      this.brown = makeNoise(ctx, true);
    }
    return ctx;
  }

  /** Un toque sobre la escena: cada paisaje responde con su propio sonido. */
  tap(world: WorldId) {
    const ctx = audioEngine.context;
    const cur = this.current;
    if (!this.enabled || !ctx || !cur || cur.world !== world || ctx.state !== 'running') return;
    const t = ctx.currentTime + 0.01;
    if (cur.voice.tap) cur.voice.tap(t);
    else {
      const kit = this.kit(cur.out);
      bell(kit, echo(kit, 0.4, 0.4, 0.5), mtof(pick([...PENTA.gong]) + 12), t, 0.06, 3.5);
    }
  }

  /**
   * Nota suelta a petición (los tonos de los Cinco Elementos): suena aunque el
   * ambiente esté apagado, porque responde a un gesto explícito.
   */
  chime(kind: 'bowl' | 'pluck' | 'flute', midi: number) {
    const ctx = this.init();
    if (!this.master) return;
    const out = ctx.createGain();
    out.connect(this.master);
    const kit = this.kit(out);
    const t = ctx.currentTime + 0.02;
    const space = echo(kit, 0.45, 0.4, 0.5);
    if (kind === 'bowl') bowl(kit, space, mtof(midi), t, 0.12, 8);
    else if (kind === 'pluck') pluck(kit, space, mtof(midi), t, 0.12, 3.5, 0.02);
    else flute(kit, space, mtof(midi), t, 2.4, 0.09);
    setTimeout(() => out.disconnect(), 10000);
  }

  private kit(out: GainNode): Kit {
    return { ctx: audioEngine.context!, out, noise: this.noise!, brown: this.brown!, nodes: [] };
  }

  stop() {
    this.enabled = false;
    audioEngine.ambienceOn = false;
    this.fadeOut(this.current, 0.6);
    this.current = null;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.emit();
  }

  setVolume(v: number) {
    this.volume = v;
    const ctx = audioEngine.context;
    if (this.master && ctx) this.master.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
  }

  /** Sigue al escenario que se ve (estudio o secuencia). */
  follow(world: WorldId, params: VisualParams) {
    this.params = params;
    if (world !== this.world) {
      this.world = world;
      if (this.enabled) this.switchTo(world);
    }
  }

  private emit() {
    for (const l of this.listeners) l(this.isPlaying);
  }

  private switchTo(world: WorldId) {
    const ctx = audioEngine.context;
    if (!ctx || !this.master || !this.noise || !this.brown) return;
    if (this.current?.world === world) return;
    this.fadeOut(this.current, 1.5);
    const out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 2);
    out.connect(this.master);
    const kit: Kit = { ctx, out, noise: this.noise, brown: this.brown, nodes: [] };
    this.current = { world, voice: RECIPES[world](kit), out };
  }

  private fadeOut(a: Active | null, secs: number) {
    const ctx = audioEngine.context;
    if (!a || !ctx) return;
    const t = ctx.currentTime;
    a.out.gain.cancelScheduledValues(t);
    a.out.gain.setValueAtTime(Math.max(0.0001, a.out.gain.value), t);
    a.out.gain.exponentialRampToValueAtTime(0.0001, t + secs);
    a.voice.stop(t + secs + 0.1);
    setTimeout(() => a.out.disconnect(), (secs + 0.5) * 1000);
  }

  private tick() {
    const ctx = audioEngine.context;
    if (!ctx || !this.current || !this.params || ctx.state !== 'running') return;
    this.current.voice.tick(ctx.currentTime, this.params);
  }
}

export const soundscape = new SoundscapeEngine();
