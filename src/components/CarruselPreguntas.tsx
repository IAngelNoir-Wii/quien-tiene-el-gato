import { PointerEvent, ReactNode, useRef } from 'react';
import { Cat, ChevronLeft, ChevronRight } from 'lucide-react';
import { Pregunta } from '../data/questions';
import { resumenVisualPregunta } from './visualCatalog';

interface Props {
  preguntas: Pregunta[];
  habilitado: boolean;
  seleccionadaId?: number | null;
  onElegir: (id: number) => void;
  vacio?: ReactNode;
}

export function CarruselPreguntas({ preguntas, habilitado, seleccionadaId, onElegir, vacio }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const drag = useRef({ activo: false, x: 0, scroll: 0, movido: false });

  function desplazar(dir: 1 | -1) {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth, behavior: 'smooth' });
  }

  function alPresionar(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== 'mouse' || !ref.current) return; // en táctil el scroll es nativo
    drag.current = { activo: true, x: e.clientX, scroll: ref.current.scrollLeft, movido: false };
  }

  function alMover(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    const el = ref.current;
    if (!d.activo || !el) return;
    const dx = e.clientX - d.x;
    if (!d.movido && Math.abs(dx) > 5) {
      d.movido = true;
      el.style.scrollSnapType = 'none';
      el.setPointerCapture(e.pointerId);
    }
    if (d.movido) el.scrollLeft = d.scroll - dx;
  }

  function alSoltar() {
    const el = ref.current;
    drag.current.activo = false;
    if (el) el.style.scrollSnapType = '';
  }

  if (preguntas.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-700 py-8 text-center text-xs text-slate-400">
        {vacio ?? 'No tienes preguntas disponibles.'}
      </div>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <button
        onClick={() => desplazar(-1)}
        aria-label="Anterior"
        className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 hover:bg-slate-700 sm:flex"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      <div
        ref={ref}
        onPointerDown={alPresionar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        onClickCapture={(e) => {
          if (drag.current.movido) {
            e.preventDefault();
            e.stopPropagation();
            drag.current.movido = false;
          }
        }}
        className="no-scrollbar flex flex-1 snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth select-none sm:cursor-grab sm:active:cursor-grabbing"
      >
        {preguntas.map((q) => (
          <button
            key={q.id}
            disabled={!habilitado}
            onClick={() => onElegir(q.id)}
            className={`min-h-28 shrink-0 basis-[85%] snap-start rounded-xl border p-3 text-left text-xs transition sm:basis-[calc((100%_-_1.5rem)/3)] ${
              seleccionadaId === q.id
                ? 'border-purple-400 bg-purple-500/20'
                : habilitado
                  ? 'border-slate-700 bg-slate-950/70 hover:border-amber-400'
                  : 'border-slate-800 bg-slate-950/30 opacity-50'
            }`}
          >
            <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold text-amber-400">
              <span>#{q.id}</span>
              <span>{resumenVisualPregunta(q)}</span>
            </div>
            <div className="text-slate-200">{q.texto}</div>
          </button>
        ))}
      </div>

      <button
        onClick={() => desplazar(1)}
        aria-label="Siguiente"
        className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-700 bg-slate-800 hover:bg-slate-700 sm:flex"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}

export function BotonAdivinar({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-500 px-5 text-sm font-extrabold text-slate-950 shadow-lg shadow-amber-500/30 transition hover:scale-[1.03] hover:shadow-amber-500/50 disabled:cursor-not-allowed disabled:from-slate-700 disabled:to-slate-700 disabled:text-slate-400 disabled:shadow-none disabled:hover:scale-100"
    >
      <Cat className="h-5 w-5" /> Adivinar Gato
    </button>
  );
}