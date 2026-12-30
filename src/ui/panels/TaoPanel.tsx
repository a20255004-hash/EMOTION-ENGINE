import { useEffect, useRef, useState } from 'react';
import type { VisualParams } from '../../../shared/params';
import { WORLDS } from '../../../shared/presets';
import { soundscape } from '../../audio/soundscape';
import { useProjectStore } from '../../state/projectStore';
import { useUiStore } from '../../state/uiStore';
import { yinYangLabel, yinYangPatch } from '../../tao/balance';
import { ELEMENTS, WORLD_ELEMENT, balancerOf, type ElementId } from '../../tao/elements';
import { readingFromTosses, tossLine, type Reading } from '../../tao/iching';
import { CONCEPTS, verseOfDay } from '../../tao/wisdom';
import { Icon } from '../components/Icon';
import { HexagramFigure, Seal, Taijitu, WuXingWheel } from '../components/Tao';

function VerseCard() {
  const v = verseOfDay();
  return (
    <figure className="verse-card" data-testid="verse-of-day">
      <span className="verse-kicker">Verso del día</span>
      <blockquote>
        <p className="verse-zh" lang="zh-Hant">
          {v.zh}
        </p>
        <p className="verse-es">{v.es}</p>
      </blockquote>
      <figcaption>{v.source}</figcaption>
    </figure>
  );
}

function YinYang() {
  const world = useProjectStore((s) => s.project?.scene.world);
  const setParams = useProjectStore((s) => s.setParams);
  const [v, setV] = useState(0);
  // Escena de partida: el centro del deslizador siempre devuelve a ella.
  const anchor = useRef<VisualParams | null>(null);
  useEffect(() => {
    anchor.current = null;
    setV(0);
  }, [world]);
  if (!world) return null;
  const apply = (x: number) => {
    const current = useProjectStore.getState().project?.scene.params;
    if (!current) return;
    anchor.current ??= current;
    setV(x);
    setParams(yinYangPatch(anchor.current, x), 'yin-yang');
    if (x === 0) anchor.current = null;
  };
  const label = yinYangLabel(v);
  return (
    <section className="tao-card" aria-labelledby="yy-title">
      <header className="tao-card-head">
        <Taijitu size={56} spin balance={v} />
        <div>
          <h3 id="yy-title">Yin · Yang</h3>
          <p className="hint">Equilibra el paisaje entre la quietud y el movimiento.</p>
        </div>
      </header>
      <div className="yy-slider">
        <span lang="zh">陰</span>
        <input type="range" min={-1} max={1} step={0.05} value={v} onChange={(e) => apply(Number(e.target.value))} aria-label="Equilibrio entre yin y yang" aria-valuetext={label.title} data-testid="yin-yang" />
        <span lang="zh">陽</span>
      </div>
      <p className="yy-text" aria-live="polite">
        <strong>{label.title}</strong> {label.text}
      </p>
      {Math.abs(v) > 0.01 && (
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => apply(0)}>
          <Icon name="reset" /> Volver al centro
        </button>
      )}
    </section>
  );
}

function FiveElements() {
  const world = useProjectStore((s) => s.project?.scene.world);
  const setWorld = useProjectStore((s) => s.setWorld);
  const focus = useUiStore((s) => s.taoElement);
  const setFocus = useUiStore((s) => s.setTaoElement);
  const current = world ? WORLD_ELEMENT[world] : null;
  const selected: ElementId = focus ?? current ?? 'earth';
  const e = ELEMENTS[selected];
  const bal = ELEMENTS[balancerOf(selected)];
  const select = (id: ElementId) => {
    setFocus(id);
    soundscape.chime(ELEMENTS[id].voice, ELEMENTS[id].tone.midi);
  };
  return (
    <section className="tao-card" aria-labelledby="wx-title">
      <header className="tao-card-head">
        <Seal glyph="五行" size="md" />
        <div>
          <h3 id="wx-title">Los Cinco Elementos</h3>
          <p className="hint">Cinco fases del cambio. Toca una para escuchar su tono y ver su enseñanza.</p>
        </div>
      </header>
      <WuXingWheel selected={selected} onSelect={select} highlight={current} />
      <p className="wx-legend hint">
        <span className="wx-legend-sheng" /> genera · <span className="wx-legend-ke" /> equilibra
        {current && (
          <>
            {' '}
            · Este paisaje pertenece a <strong>{ELEMENTS[current].name}</strong>
          </>
        )}
      </p>
      <div className="element-detail" style={{ ['--el' as string]: e.color }} data-testid="element-detail">
        <div className="element-title">
          <span className="element-glyph" lang="zh">
            {e.glyph}
          </span>
          <div>
            <strong>
              {e.name} <span className="pinyin">{e.pinyin}</span>
            </strong>
            <span className="hint">
              {e.season} · {e.direction} · {e.quality}
            </span>
          </div>
        </div>
        <p>{e.teaching}</p>
        <dl className="element-facts">
          <div>
            <dt>Emoción</dt>
            <dd>
              <span lang="zh">{e.emotion.glyph}</span> {e.emotion.name}
            </dd>
          </div>
          <div>
            <dt>Virtud</dt>
            <dd>
              <span lang="zh">{e.virtue.glyph}</span> {e.virtue.name}
            </dd>
          </div>
          <div>
            <dt>Tono</dt>
            <dd>
              <span lang="zh">{e.tone.glyph}</span> {e.tone.pinyin}
            </dd>
          </div>
        </dl>
        <div className="row wrap">
          <button type="button" className="btn btn-sm" onClick={() => soundscape.chime(e.voice, e.tone.midi)} data-testid="element-tone">
            <Icon name="volume" /> Escuchar su tono
          </button>
          {e.worlds.map((w) => (
            <button key={w} type="button" className="btn btn-sm btn-ghost" aria-pressed={world === w} onClick={() => setWorld(w)}>
              {WORLDS[w].name}
            </button>
          ))}
        </div>
        <p className="element-balance">
          <Seal glyph={bal.glyph} size="sm" color={bal.color} />
          <span>
            Según el Huangdi Neijing, el exceso de {e.emotion.name.toLowerCase()} lo equilibra <strong>{bal.name}</strong>: {bal.remedy}.{' '}
            <button type="button" className="link-btn" onClick={() => setWorld(bal.worlds[0])} data-testid="element-balance-go">
              Visitar {WORLDS[bal.worlds[0]].name}
            </button>
          </span>
        </p>
      </div>
    </section>
  );
}

function Oracle() {
  const setWorld = useProjectStore((s) => s.setWorld);
  const [tosses, setTosses] = useState<(6 | 7 | 8 | 9)[]>([]);
  const [reading, setReading] = useState<Reading | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const casting = tosses.length > 0 && !reading;

  const cast = () => {
    window.clearTimeout(timer.current);
    setReading(null);
    const all: (6 | 7 | 8 | 9)[] = [];
    const step = () => {
      all.push(tossLine());
      setTosses([...all]);
      soundscape.chime('pluck', 50 + all.length * 2);
      if (all.length < 6) timer.current = window.setTimeout(step, 420);
      else {
        const r = readingFromTosses(all);
        timer.current = window.setTimeout(() => {
          setReading(r);
          soundscape.chime('bowl', 50);
        }, 380);
      }
    };
    step();
  };

  const preview = readingFromTosses([...tosses, ...Array(6 - tosses.length).fill(8)] as (6 | 7 | 8 | 9)[]);
  return (
    <section className="tao-card" aria-labelledby="ic-title">
      <header className="tao-card-head">
        <Seal glyph="易" size="md" />
        <div>
          <h3 id="ic-title">Oráculo del I Ching</h3>
          <p className="hint">Formula una pregunta en silencio y lanza tres monedas seis veces, como se hace desde hace tres mil años.</p>
        </div>
      </header>
      <div className="oracle">
        <HexagramFigure hex={reading?.primary ?? preview.primary} changing={reading?.changing ?? []} revealed={tosses.length} />
        {reading ? (
          <div className="oracle-result" data-testid="oracle-result" aria-live="polite">
            <span className="hex-glyph" aria-hidden>
              {reading.primary.glyph}
            </span>
            <strong className="hex-title">
              {reading.primary.number} · <span lang="zh">{reading.primary.zh}</span> <span className="pinyin">{reading.primary.pinyin}</span>
            </strong>
            <span className="hex-name">{reading.primary.title}</span>
            <span className="hint">
              {reading.primary.upper.glyph} {reading.primary.upper.image} sobre {reading.primary.lower.glyph} {reading.primary.lower.image}
            </span>
            <p>{reading.primary.reflection}</p>
            {reading.changed && (
              <p className="hint">
                Con {reading.changing.length === 1 ? 'una línea mutable' : `${reading.changing.length} líneas mutables`}, se transforma en <strong>{reading.changed.number} · {reading.changed.title}</strong>: {reading.changed.reflection}
              </p>
            )}
          </div>
        ) : (
          <p className="oracle-wait hint" aria-live="polite">
            {casting ? `Línea ${tosses.length} de 6…` : 'Respira, piensa en tu pregunta y lanza las monedas.'}
          </p>
        )}
      </div>
      <div className="row wrap">
        <button type="button" className="btn btn-primary" onClick={cast} disabled={casting} data-testid="oracle-cast">
          <Icon name="sparkles" /> {reading ? 'Volver a lanzar' : 'Lanzar las monedas'}
        </button>
        {reading && (
          <button type="button" className="btn" onClick={() => setWorld(reading.primary.upper.world)} data-testid="oracle-world">
            Entrar en {reading.primary.upper.image} · {WORLDS[reading.primary.upper.world].name}
          </button>
        )}
      </div>
      <p className="hint">El I Ching es un espejo para reflexionar, no una predicción. Las interpretaciones son libres y breves.</p>
    </section>
  );
}

export function TaoPanel() {
  return (
    <div className="inspector-inner tao-panel" data-testid="panel-tao">
      <div className="panel-header">
        <div>
          <h2>
            <span lang="zh" className="title-glyph">
              道
            </span>{' '}
            El camino
          </h2>
          <p>La sabiduría oriental como lente para mirar lo que sientes: el equilibrio del yin y el yang, las cinco fases del cambio y el espejo del I Ching.</p>
        </div>
      </div>
      <VerseCard />
      <YinYang />
      <FiveElements />
      <Oracle />
      <details className="section">
        <summary>
          <span>Conceptos para contemplar</span>
          <span className="section-badge">{CONCEPTS.length}</span>
          <Icon name="chevron" className="chev" />
        </summary>
        <div className="section-body concepts">
          {CONCEPTS.map((c) => (
            <div key={c.name} className="concept">
              <span className="concept-glyph" lang={c.origin === 'Japón' ? 'ja' : 'zh'}>
                {c.glyph}
              </span>
              <div>
                <strong>
                  {c.name} <span className="hint">· {c.origin}</span>
                </strong>
                <p>{c.meaning}</p>
              </div>
            </div>
          ))}
        </div>
      </details>
      <p className="hint feel-disclaimer">
        Estas tradiciones se presentan con respeto y de forma divulgativa. Las correspondencias entre elementos y emociones son culturales y simbólicas, no consejos de salud.
      </p>
    </div>
  );
}
