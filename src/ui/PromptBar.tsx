import { useState } from 'react';
import type { AppliedChange } from '../../shared/operations';
import { LOCAL_CAPABILITIES, interpretLocally } from '../nlp/localInterpreter';
import { runCommand } from './actions';
import { useProjectStore } from '../state/projectStore';
import { Icon } from './components/Icon';

const EXAMPLES = ['Haz el movimiento más lento', 'Añade partículas doradas', 'Llévame al bosque', 'Sorpréndeme', 'Paleta vaporwave', 'Activa el sonido ambiente', 'Crea una atmósfera más misteriosa', 'Haz que las formas reaccionen a los graves'];

interface Result {
  source: 'local';
  instruction: string;
  notes: string[];
  commands: number;
  changes: AppliedChange[];
  unmatched: string[];
  rejected: number;
  error?: string;
}

export function PromptBar() {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<Result | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const applyOps = useProjectStore((s) => s.applyOps);
  const undo = useProjectStore((s) => s.undo);

  const runLocal = (instruction: string) => {
    const world = useProjectStore.getState().project!.scene.world;
    const interp = interpretLocally(instruction, world);
    const r = interp.operations.length ? applyOps(interp.operations) : null;
    // Las órdenes (pausa, captura, sonido…) se ejecutan después de aplicar los cambios de escena.
    for (const cmd of interp.commands) void runCommand(cmd);
    setResult({ source: 'local', instruction, notes: interp.notes, commands: interp.commands.length, changes: r?.changes ?? [], unmatched: interp.unmatched, rejected: r?.rejected.length ?? 0 });
  };

  const submit = async (value = text) => {
    const instruction = value.trim();
    if (!instruction || busy) return;
    setBusy(true);
    try {
      runLocal(instruction);
      setText('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="prompt" aria-label="Editor por lenguaje natural" data-testid="prompt-bar">
      <div className="prompt-input-row">
        <label htmlFor="prompt-input" className="sr-only">
          Describe un cambio para la escena
        </label>
        <textarea
          id="prompt-input"
          data-testid="prompt-input"
          rows={1}
          value={text}
          placeholder="Describe un cambio: «haz el movimiento más lento», «añade partículas doradas»…"
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void submit();
            }
          }}
          maxLength={1000}
        />
        <button type="button" className="btn btn-primary" onClick={() => submit()} disabled={busy || !text.trim()} data-testid="prompt-submit">
          {busy ? <span className="spinner" /> : <Icon name="send" />}
          <span>Aplicar</span>
        </button>
      </div>
      <div className="prompt-meta">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowHelp((v) => !v)} aria-expanded={showHelp}>
          <Icon name="info" /> ¿Qué entiende?
        </button>
        <div className="chips" style={{ flex: 1 }}>
          {EXAMPLES.slice(0, 5).map((ex) => (
            <button key={ex} type="button" className="chip" onClick={() => submit(ex)} disabled={busy}>
              {ex}
            </button>
          ))}
        </div>
      </div>
      {showHelp && (
        <div className="prompt-result">
          <div className="hint">
            Entiendo frases cortas como estas:
            <ul style={{ margin: '4px 0 0', paddingLeft: 18 }}>
              {LOCAL_CAPABILITIES.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <p style={{ margin: '6px 0 0' }}>
              No interpreto descripciones libres ni objetos que el escenario no tiene: cambio velocidad, color, atmósfera, escenario y sonido.
            </p>
          </div>
        </div>
      )}
      {result && (
        <div className="prompt-result" data-testid="prompt-result" aria-live="polite">
          <div className="row wrap">
            <span className="badge accent">Aplicado</span>
            <span className="hint grow">«{result.instruction}»</span>
            {result.changes.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  undo();
                  setResult(null);
                }}
                data-testid="prompt-undo"
              >
                <Icon name="undo" /> Deshacer
              </button>
            )}
          </div>
          {result.notes.map((n, i) => (
            <div key={i} className="hint">
              {n}
            </div>
          ))}
          {result.changes.length > 0 && (
            <ul className="change-list" data-testid="prompt-changes">
              {result.changes.slice(0, 14).map((c, i) => (
                <li key={i}>
                  {c.label}: {c.before} → <b>{c.after}</b>
                </li>
              ))}
              {result.changes.length > 14 && <li>+{result.changes.length - 14} más</li>}
            </ul>
          )}
          {result.unmatched.length > 0 && (
            <div className="notice warn" data-testid="prompt-unmatched">
              <Icon name="warning" />
              <div>
                No reconocí: {result.unmatched.map((u) => `«${u}»`).join(', ')}. Pulsa «¿Qué entiende?» para ver el vocabulario disponible.
              </div>
            </div>
          )}
          {result.changes.length === 0 && result.unmatched.length === 0 && result.commands === 0 && <div className="hint">La escena ya cumplía esa instrucción; no hubo cambios.</div>}
          {result.rejected > 0 && <div className="hint">{result.rejected} operación(es) rechazada(s) por no cumplir el esquema.</div>}
        </div>
      )}
    </section>
  );
}
