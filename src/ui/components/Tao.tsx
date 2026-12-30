import type { CSSProperties } from 'react';
import { ELEMENTS, ELEMENT_ORDER, CONTROLS, GENERATES, type ElementId } from '../../tao/elements';
import type { Hexagram } from '../../tao/iching';

/** Símbolo del taiji (yin-yang) en SVG; gira despacio si `spin`. */
export function Taijitu({ size = 64, spin = false, balance = 0, className = '' }: { size?: number; spin?: boolean; balance?: number; className?: string }) {
  // El equilibrio inclina el símbolo: hacia la izquierda yin, hacia la derecha yang.
  const style: CSSProperties = { width: size, height: size, ['--tilt' as string]: `${balance * 50}deg` };
  return (
    <svg viewBox="0 0 100 100" className={`taijitu ${spin ? 'spin' : ''} ${className}`} style={style} aria-hidden>
      <g className="taijitu-body">
        <circle cx="50" cy="50" r="49" className="yang" />
        <path d="M50,1 A49,49 0 0 1 50,99 A24.5,24.5 0 0 1 50,50 A24.5,24.5 0 0 0 50,1 Z" className="yin" />
        <circle cx="50" cy="25.5" r="7" className="yang" />
        <circle cx="50" cy="74.5" r="7" className="yin" />
        <circle cx="50" cy="50" r="49" className="ring" />
      </g>
    </svg>
  );
}

/** Sello rojo cuadrado con un carácter, como el de una pintura china. */
export function Seal({ glyph, size = 'md', color, title }: { glyph: string; size?: 'sm' | 'md' | 'lg'; color?: string; title?: string }) {
  return (
    <span className={`seal seal-${size} ${glyph.length > 1 ? 'seal-wide' : ''}`} style={color ? { background: color } : undefined} title={title} aria-hidden={!title}>
      {glyph}
    </span>
  );
}

const POS: Record<ElementId, [number, number]> = (() => {
  // Fuego arriba y el ciclo de generación en el sentido de las agujas del reloj.
  const order: ElementId[] = ['fire', 'earth', 'metal', 'water', 'wood'];
  const out = {} as Record<ElementId, [number, number]>;
  order.forEach((id, i) => {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
    out[id] = [100 + Math.cos(a) * 70, 100 + Math.sin(a) * 70];
  });
  return out;
})();

/** Rueda de los Cinco Elementos con los ciclos de generación (círculo) y control (estrella). */
export function WuXingWheel({ selected, onSelect, highlight }: { selected: ElementId | null; onSelect: (id: ElementId) => void; highlight?: ElementId | null }) {
  const shorten = (from: ElementId, to: ElementId, pad = 22) => {
    const [x1, y1] = POS[from];
    const [x2, y2] = POS[to];
    const d = Math.hypot(x2 - x1, y2 - y1);
    const ux = (x2 - x1) / d;
    const uy = (y2 - y1) / d;
    return { x1: x1 + ux * pad, y1: y1 + uy * pad, x2: x2 - ux * pad, y2: y2 - uy * pad };
  };
  return (
    <svg viewBox="0 0 200 200" className="wuxing" role="group" aria-label="Rueda de los Cinco Elementos">
      <defs>
        <marker id="wx-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" className="wx-arrowhead" />
        </marker>
      </defs>
      {ELEMENT_ORDER.map((id) => {
        const l = shorten(id, CONTROLS[id], 24);
        const active = selected === id || selected === CONTROLS[id];
        return <line key={`k-${id}`} {...l} className={`wx-ke ${active ? 'active' : ''}`} markerEnd="url(#wx-arrow)" />;
      })}
      {ELEMENT_ORDER.map((id) => {
        const l = shorten(id, GENERATES[id], 23);
        return <line key={`s-${id}`} {...l} className="wx-sheng" markerEnd="url(#wx-arrow)" />;
      })}
      {ELEMENT_ORDER.map((id) => {
        const [x, y] = POS[id];
        const e = ELEMENTS[id];
        return (
          <g
            key={id}
            className={`wx-node ${selected === id ? 'selected' : ''} ${highlight === id ? 'highlight' : ''}`}
            transform={`translate(${x} ${y})`}
            onClick={() => onSelect(id)}
            onKeyDown={(ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), onSelect(id))}
            role="button"
            tabIndex={0}
            aria-pressed={selected === id}
            aria-label={`${e.name}: ${e.emotion.name} y ${e.virtue.name}`}
            data-testid={`element-${id}`}
          >
            <circle r="19" style={{ fill: e.color }} className="wx-disc" />
            <text className="wx-glyph" dy="7">
              {e.glyph}
            </text>
            <text className="wx-label" x={((x - 100) / 70) * 33} y={((y - 100) / 70) * 33 + 4}>
              {e.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Dibujo de un hexagrama: seis líneas de abajo arriba; las mutables se marcan. */
export function HexagramFigure({ hex, changing = [], revealed = 6, size = 'md' }: { hex: Pick<Hexagram, 'lines'>; changing?: number[]; revealed?: number; size?: 'sm' | 'md' }) {
  return (
    <div className={`hexagram hexagram-${size}`} aria-hidden>
      {[5, 4, 3, 2, 1, 0].map((i) => (
        <div key={i} className={`hex-line ${hex.lines[i] ? 'yang' : 'yin'} ${i < revealed ? 'shown' : ''} ${changing.includes(i) ? 'changing' : ''}`}>
          <span />
          <span />
        </div>
      ))}
    </div>
  );
}
