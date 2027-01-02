import { describe, expect, it } from 'vitest';
import { WORLD_IDS, defaultParams } from '../../shared/params';
import { WORLDS, worldPreset } from '../../shared/presets';
import { SOUNDSCAPE_INFO } from '../../src/audio/soundscape';
import { yinYangPatch } from '../../src/tao/balance';
import { CONTROLS, ELEMENTS, ELEMENT_ORDER, EMOTION_ELEMENT, GENERATES, WORLD_ELEMENT, balancerOf } from '../../src/tao/elements';
import { TRIGRAMS, hexagramFromLines, readingFromTosses, tossLine } from '../../src/tao/iching';
import { VERSES, verseOfDay } from '../../src/tao/wisdom';
import { EMOTIONS } from '../../src/feel/emotions';
import { interpretLocally } from '../../src/nlp/localInterpreter';

const lines = (n: number) => Array.from({ length: 6 }, (_, i) => (n >> i) & 1);

describe('I Ching', () => {
  it('las 64 combinaciones de líneas dan los 64 hexagramas, sin repetir', () => {
    const seen = new Set<number>();
    for (let n = 0; n < 64; n++) {
      const h = hexagramFromLines(lines(n));
      expect(h.number).toBeGreaterThanOrEqual(1);
      expect(h.number).toBeLessThanOrEqual(64);
      expect(h.glyph.codePointAt(0)).toBe(0x4dc0 + h.number - 1);
      expect(h.title.length).toBeGreaterThan(3);
      expect(h.reflection.length).toBeGreaterThan(10);
      seen.add(h.number);
    }
    expect(seen.size).toBe(64);
  });

  it('respeta la secuencia del rey Wen en hexagramas conocidos', () => {
    // Líneas de abajo arriba.
    expect(hexagramFromLines([1, 1, 1, 1, 1, 1]).number).toBe(1); // ☰ sobre ☰
    expect(hexagramFromLines([0, 0, 0, 0, 0, 0]).number).toBe(2); // ☷ sobre ☷
    expect(hexagramFromLines([1, 0, 0, 0, 1, 0]).number).toBe(3); // ☵ agua sobre ☳ trueno
    expect(hexagramFromLines([1, 1, 1, 0, 0, 0]).number).toBe(11); // ☷ tierra sobre ☰ cielo: la armonía
    expect(hexagramFromLines([0, 0, 0, 1, 1, 1]).number).toBe(12);
    expect(hexagramFromLines([1, 0, 1, 0, 1, 0]).number).toBe(63); // ☵ sobre ☲
    expect(hexagramFromLines([0, 1, 0, 1, 0, 1]).number).toBe(64); // ☲ sobre ☵
    expect(hexagramFromLines([0, 0, 1, 0, 0, 1]).zh).toBe('艮');
  });

  it('las líneas mutables transforman el hexagrama', () => {
    const r = readingFromTosses([9, 7, 7, 7, 7, 6]);
    expect(r.primary.number).toBe(43); // ☱ lago sobre ☰ cielo
    expect(r.changing).toEqual([0, 5]);
    expect(r.changed?.lines).toEqual([0, 1, 1, 1, 1, 1]);
    expect(readingFromTosses([7, 8, 7, 8, 7, 8]).changed).toBeNull();
  });

  it('tres monedas solo suman 6, 7, 8 o 9', () => {
    for (let i = 0; i < 200; i++) expect([6, 7, 8, 9]).toContain(tossLine());
    expect(tossLine(() => 0.1)).toBe(9);
    expect(tossLine(() => 0.9)).toBe(6);
  });

  it('cada trigrama lleva a un escenario existente', () => {
    for (const t of Object.values(TRIGRAMS)) expect(WORLD_IDS).toContain(t.world);
  });
});

describe('Cinco Elementos', () => {
  it('el ciclo de generación y el de control recorren las cinco fases', () => {
    const walk = (map: Record<string, string>) => {
      let cur = 'wood';
      const visited = new Set<string>();
      for (let i = 0; i < 5; i++) {
        visited.add(cur);
        cur = map[cur];
      }
      return { visited, back: cur };
    };
    expect(walk(GENERATES).visited.size).toBe(5);
    expect(walk(GENERATES).back).toBe('wood');
    expect(walk(CONTROLS).visited.size).toBe(5);
  });

  it('el equilibrio sigue al Huangdi Neijing: la tristeza (metal) serena al enojo (madera)', () => {
    expect(balancerOf('wood')).toBe('metal');
    expect(balancerOf('fire')).toBe('water');
    expect(balancerOf('earth')).toBe('wood');
    expect(balancerOf('metal')).toBe('fire');
    expect(balancerOf('water')).toBe('earth');
  });

  it('los tonos son la pentatónica china (gōng, shāng, jué, zhǐ, yǔ)', () => {
    expect(ELEMENT_ORDER.map((e) => ELEMENTS[e].tone.pinyin).sort()).toEqual(['gōng', 'jué', 'shāng', 'yǔ', 'zhǐ'].sort());
    expect(ELEMENTS.earth.tone.midi).toBe(62);
  });

  it('todos los escenarios tienen elemento, ficha y paisaje sonoro', () => {
    for (const w of WORLD_IDS) {
      expect(WORLD_ELEMENT[w], w).toBeDefined();
      expect(WORLDS[w].name.length).toBeGreaterThan(3);
      expect(SOUNDSCAPE_INFO[w].length).toBeGreaterThan(10);
    }
  });

  it('cada emoción de «Sentir» (salvo «Otra») tiene una mirada oriental', () => {
    for (const e of EMOTIONS) {
      if (e.id === 'otra') expect(EMOTION_ELEMENT[e.id]).toBeUndefined();
      else expect(EMOTION_ELEMENT[e.id]?.note.length, e.id).toBeGreaterThan(20);
    }
  });
});

describe('Yin y yang', () => {
  it('el centro devuelve la escena de partida y los extremos mueven la escena en sentidos opuestos', () => {
    const base = { ...worldPreset('zen'), speed: 0.83 };
    const center = yinYangPatch(base, 0);
    expect(center.speed).toBe(0.83);
    const yin = yinYangPatch(base, -1);
    const yang = yinYangPatch(base, 1);
    expect(yin.speed!).toBeLessThan(base.speed);
    expect(yang.speed!).toBeGreaterThan(base.speed);
    expect(yin.fogDensity!).toBeGreaterThan(yang.fogDensity!);
    // Todo queda dentro de los rangos válidos.
    const d = defaultParams();
    expect(Object.keys(yang).every((k) => k in d)).toBe(true);
  });
});

describe('Sabiduría', () => {
  it('el verso del día es estable durante el día y cambia al siguiente', () => {
    const a = verseOfDay(new Date(2026, 11, 30, 9));
    const b = verseOfDay(new Date(2026, 11, 30, 22));
    const c = verseOfDay(new Date(2026, 11, 31, 9));
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(VERSES.every((v) => v.zh && v.es && v.source)).toBe(true);
  });
});

describe('Intérprete con los nuevos escenarios', () => {
  it.each([
    ['llévame al jardín zen', 'zen'],
    ['llévame a los cerezos en flor', 'sakura'],
    ['montañas de tinta', 'inkmountains'],
    ['un estanque con koi', 'lotus'],
    ['festival de linternas', 'lanterns'],
    ['bosque de bambú', 'bamboo'],
    ['tormenta con relámpagos', 'storm'],
    ['llévame al volcán', 'volcano'],
    ['una cascada con arcoíris', 'waterfall'],
    ['pradera de lavanda', 'meadow'],
    ['bosque nevado', 'winter'],
    ['planeta anillado', 'planet'],
  ])('«%s» abre %s', (text, world) => {
    const r = interpretLocally(text, 'ocean');
    expect(r.operations).toContainEqual({ op: 'setWorld', world });
  });

  it('«abre el tao» y «consulta el i ching» abren el panel Tao', () => {
    for (const t of ['abre el tao', 'consulta el i ching']) {
      const r = interpretLocally(t, 'ocean');
      expect(r.commands).toContainEqual({ kind: 'open', mode: 'tao' });
    }
  });
});
