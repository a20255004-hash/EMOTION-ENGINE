import { useEffect, useRef, useState } from 'react';
import { EMOTIONS, type Emotion } from '../../feel/emotions';
import { useUiStore } from '../../state/uiStore';
import { toggleAmbience } from '../actions';
import { soundscape } from '../../audio/soundscape';
import { WorldPicker } from './StudioPanel';
import { Icon } from '../components/Icon';
import { Notice } from '../components/controls';
import { Seal } from '../components/Tao';
import { ELEMENTS, EMOTION_ELEMENT, balancerOf } from '../../tao/elements';
import { WORLDS } from '../../../shared/presets';
import { useProjectStore } from '../../state/projectStore';

/** Lectura de la emoción elegida desde los Cinco Elementos: una invitación, nunca una asignación. */
function EasternLens({ emotionId }: { emotionId: string }) {
  const lens = EMOTION_ELEMENT[emotionId];
  const setWorld = useProjectStore((s) => s.setWorld);
  if (!lens) return null;
  const e = ELEMENTS[lens.element];
  const bal = ELEMENTS[balancerOf(lens.element)];
  const openTao = () => {
    useUiStore.getState().setTaoElement(e.id);
    useUiStore.getState().setMode('tao');
  };
  return (
    <div className="eastern-lens" style={{ ['--el' as string]: e.color }} data-testid="eastern-lens">
      <div className="row">
        <Seal glyph={e.glyph} size="md" color={e.color} />
        <div className="grow">
          <span className="verse-kicker">Mirada oriental</span>
          <strong>
            {e.name} · {e.season.toLowerCase()} · tono {e.tone.glyph} {e.tone.pinyin}
          </strong>
        </div>
      </div>
      <p>{lens.note}</p>
      <div className="row wrap">
        <button type="button" className="btn btn-sm" onClick={() => soundscape.chime(e.voice, e.tone.midi)}>
          <Icon name="volume" /> Escuchar su tono
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => setWorld(bal.worlds[0])} data-testid="lens-balance">
          {bal.glyph} Paisaje que equilibra: {WORLDS[bal.worlds[0]].name}
        </button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={openTao}>
          <Icon name="yinyang" /> Ver los Cinco Elementos
        </button>
      </div>
    </div>
  );
}

const NOTES_KEY = 'emotion-engine:feel-notes-v1';
interface Note {
  at: number;
  emotion: string;
  text: string;
}

function loadNotes(): Note[] {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTES_KEY) ?? '[]');
    return Array.isArray(raw) ? raw.filter((n) => n && typeof n.text === 'string').slice(0, 30) : [];
  } catch {
    return [];
  }
}
function saveNotes(notes: Note[]) {
  try {
    localStorage.setItem(NOTES_KEY, JSON.stringify(notes.slice(0, 30)));
  } catch {
    /* sin almacenamiento: las notas viven solo en esta sesión */
  }
}

type Phase = 'idle' | 'in' | 'hold' | 'out';
const PHASE_TEXT: Record<Phase, string> = { idle: 'Empezar', in: 'Inhala', hold: 'Sostén', out: 'Exhala' };

function Breathing({ breath }: { breath: [number, number, number] }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [cycles, setCycles] = useState(0);
  const timer = useRef<number | undefined>(undefined);
  const stop = () => {
    window.clearTimeout(timer.current);
    setPhase('idle');
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  useEffect(() => {
    stop();
    setCycles(0);
  }, [breath]);

  const run = (p: Phase) => {
    const [i, h, o] = breath;
    const next: Record<string, [Phase, number]> = { in: [h > 0 ? 'hold' : 'out', h > 0 ? h : o], hold: ['out', o], out: ['in', i] };
    setPhase(p);
    const secs = p === 'in' ? i : p === 'hold' ? h : o;
    timer.current = window.setTimeout(() => {
      if (p === 'out') setCycles((c) => c + 1);
      const [np] = next[p];
      run(np);
    }, secs * 1000);
  };
  const secs = phase === 'in' ? breath[0] : phase === 'hold' ? breath[1] : phase === 'out' ? breath[2] : 0;
  const scale = phase === 'in' || phase === 'hold' ? 1 : 0.62;
  return (
    <div className="breath" data-testid="breath">
      <div
        className="breath-orb"
        aria-hidden
        style={{ transform: `scale(${phase === 'idle' ? 0.62 : scale})`, transitionDuration: `${phase === 'idle' || phase === 'hold' ? 0.6 : secs}s` }}
      />
      <div className="breath-info" aria-live="polite">
        <strong>{phase === 'idle' ? 'Respira conmigo' : PHASE_TEXT[phase]}</strong>
        <span className="hint">
          {phase === 'idle' ? `Inhala ${breath[0]} s${breath[1] ? ` · sostén ${breath[1]} s` : ''} · exhala ${breath[2]} s` : `${cycles} ${cycles === 1 ? 'ciclo' : 'ciclos'} completos`}
        </span>
        <button type="button" className="btn btn-sm" onClick={() => (phase === 'idle' ? run('in') : stop())} data-testid="breath-toggle">
          {phase === 'idle' ? 'Empezar' : 'Terminar'}
        </button>
      </div>
    </div>
  );
}

function SoundSwitch() {
  const [on, setOn] = useState(soundscape.isPlaying);
  useEffect(() => soundscape.subscribe(setOn) as unknown as () => void, []);
  return (
    <div className="sound-switch" data-on={on} data-testid="sound-switch">
      <Icon name={on ? 'volume' : 'volumeOff'} />
      <span className="grow">{on ? 'Sonido ambiente activado. Cada escenario suena distinto.' : 'El sonido está apagado. Actívalo para escuchar el escenario (sube el volumen de tu dispositivo).'}</span>
      <button type="button" className={`btn btn-sm ${on ? '' : 'btn-primary'}`} onClick={toggleAmbience} data-testid="sound-switch-btn">
        {on ? 'Silenciar' : 'Activar sonido'}
      </button>
    </div>
  );
}

export function FeelPanel() {
  const [current, setCurrent] = useState<Emotion | null>(null);
  const [text, setText] = useState('');
  const [notes, setNotes] = useState<Note[]>(() => loadNotes());
  const [promptIdx, setPromptIdx] = useState(0);

  const choose = (e: Emotion) => {
    // La emoción la decide la persona: no se cambia el escenario al elegirla.
    setCurrent(e);
    setPromptIdx(0);
    setText('');
  };
  const save = () => {
    if (!current || !text.trim()) return;
    const next = [{ at: Date.now(), emotion: current.label, text: text.trim().slice(0, 1200) }, ...notes].slice(0, 30);
    setNotes(next);
    saveNotes(next);
    setText('');
    useUiStore.getState().toast('Nota guardada en este navegador', 'success');
  };
  const remove = (at: number) => {
    const next = notes.filter((n) => n.at !== at);
    setNotes(next);
    saveNotes(next);
  };

  return (
    <div className="inspector-inner" data-testid="panel-feel">
      <div className="panel-header">
        <div>
          <h2>¿Qué te hace sentir?</h2>
          <p>Elige el escenario que te llame y escucha su sonido. Después dinos qué emoción despierta en ti: ningún paisaje está asignado a una emoción, tú decides.</p>
        </div>
      </div>

      <SoundSwitch />

      <h3 className="feel-step">1 · Un escenario</h3>
      <WorldPicker />

      <h3 className="feel-step">2 · La emoción que te despierta</h3>
      <div className="feel-grid" role="group" aria-label="Emociones">
        {EMOTIONS.map((e) => (
          <button key={e.id} type="button" className="feel-card" style={{ ['--tint' as string]: e.tint }} aria-pressed={current?.id === e.id} onClick={() => choose(e)} data-testid={`feel-${e.id}`}>
            <strong>{e.label}</strong>
            <span>{e.tagline}</span>
          </button>
        ))}
      </div>

      {current ? (
        <div className="feel-detail" data-testid="feel-detail" aria-live="polite">
          <p className="feel-message">{current.message}</p>
          <EasternLens emotionId={current.id} />
          <Breathing breath={current.breath} />
          <div className="field">
            <label htmlFor="feel-note">{current.prompts[promptIdx]}</label>
            <textarea id="feel-note" className="textarea" rows={4} maxLength={1200} value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe lo que te salga, sin corregir." data-testid="feel-note" />
          </div>
          <div className="row wrap">
            <button type="button" className="btn btn-primary" onClick={save} disabled={!text.trim()} data-testid="feel-save">
              <Icon name="save" /> Guardar nota
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => setPromptIdx((i) => (i + 1) % current.prompts.length)}>
              <Icon name="shuffle" /> Otra pregunta
            </button>
          </div>
        </div>
      ) : (
        <Notice kind="info">Elige la emoción que más se acerque a lo que sientes mirando y escuchando este escenario. No hay respuestas correctas: lo que sientes ya es información valiosa.</Notice>
      )}

      {notes.length > 0 && (
        <details className="section" open>
          <summary>
            <span>Tus notas</span>
            <span className="section-badge">{notes.length}</span>
            <Icon name="chevron" className="chev" />
          </summary>
          <div className="section-body">
            {notes.slice(0, 8).map((n) => (
              <div key={n.at} className="feel-note-item">
                <div className="row">
                  <strong className="grow">
                    {n.emotion} · {new Date(n.at).toLocaleDateString('es', { day: 'numeric', month: 'short' })}
                  </strong>
                  <button type="button" className="icon-btn" aria-label="Borrar nota" onClick={() => remove(n.at)}>
                    <Icon name="trash" />
                  </button>
                </div>
                <p>{n.text}</p>
              </div>
            ))}
            <p className="hint">Se guardan solo en este navegador; nadie más las ve.</p>
          </div>
        </details>
      )}

      <p className="hint feel-disclaimer">
        Este espacio es una compañía para conectar contigo, no una terapia ni un diagnóstico. Si lo que sientes te desborda, habla con una persona de confianza o con un profesional de salud mental.
      </p>
    </div>
  );
}
