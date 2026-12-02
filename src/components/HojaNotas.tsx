import { Cat, RotateCcw } from 'lucide-react';
import { Bebida, Color, Comida, Pais } from '../data/catalog';
import {
  CATEGORIAS,
  Categoria,
  EstadoNota,
  NotasTablero,
  VALORES_CATEGORIA,
  crearNotasIniciales,
} from '../engine/deduction';
import { IntentoGato } from '../engine/evaluator';
import { CasaIlustrada } from './CasaIlustrada';

interface Props {
  notas: NotasTablero;
  onChange: (nuevas: NotasTablero) => void;
  onProponerCasa?: (intento: IntentoGato) => void;
  subtitulo?: string;
}

const NOMBRES_CAT: Record<Categoria, string> = {
  color: 'Color',
  pais: 'País',
  comida: 'Comida',
  bebida: 'Bebida',
  mascota: 'Mascota',
};

const SIGUIENTE_ESTADO: Record<EstadoNota, EstadoNota> = {
  neutral: 'descartado',
  descartado: 'confirmado',
  confirmado: 'neutral',
};

export function HojaNotas({ notas, onChange, onProponerCasa, subtitulo }: Props) {
  function alternar(casaIdx: number, cat: Categoria, valor: string) {
    const copia = structuredClone(notas) as NotasTablero;
    const actual = copia[casaIdx][cat][valor];
    copia[casaIdx][cat][valor] = SIGUIENTE_ESTADO[actual];
    onChange(copia);
  }

  function obtenerCasaLista(h: number): IntentoGato | null {
    const confirmados = (cat: Categoria) =>
      VALORES_CATEGORIA[cat].filter((v) => notas[h][cat][v] === 'confirmado');

    const col = confirmados('color');
    const pai = confirmados('pais');
    const com = confirmados('comida');
    const beb = confirmados('bebida');
    const mas = confirmados('mascota');

    if (col.length !== 1 || pai.length !== 1 || com.length !== 1 || beb.length !== 1) return null;
    if (mas.length === 1 && mas[0] !== 'Gato') return null;

    return {
      posicion: (h + 1) as 1 | 2 | 3 | 4 | 5,
      color: col[0] as Color,
      pais: pai[0] as Pais,
      comida: com[0] as Comida,
      bebida: beb[0] as Bebida,
    };
  }

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold text-slate-100">Hoja de Deducción</h3>
          <p className="text-xs text-slate-400">
            {subtitulo ?? 'Clic 1: Tachar (❌) · Clic 2: Confirmar (✅) · Clic 3: Limpiar'}
          </p>
        </div>
        <button
          onClick={() => onChange(crearNotasIniciales())}
          className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs hover:bg-slate-700"
        >
          <RotateCcw className="h-3.5 w-3.5" /> Reiniciar
        </button>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-5">
        {[0, 1, 2, 3, 4].map((h) => {
          const casaLista = obtenerCasaLista(h);
          return (
            <div key={h} className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-2.5">
              <div>
                <div className="mb-2 border-b border-slate-800 pb-1 text-center text-xs font-bold text-amber-400">
                  Casa {h + 1}
                </div>

                {/* Ilustración de la casa: se va llenando según lo que confirmes */}
                <CasaIlustrada notas={notas[h]} className="mb-2" />

                <div className="space-y-2">
                  {CATEGORIAS.map((cat) => (
                    <div key={cat}>
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                        {NOMBRES_CAT[cat]}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {VALORES_CATEGORIA[cat].map((val) => {
                          const estado = notas[h][cat][val];
                          const estilos =
                            estado === 'confirmado'
                              ? 'border-emerald-500 bg-emerald-500/20 text-emerald-200 font-semibold'
                              : estado === 'descartado'
                                ? 'border-slate-800 bg-slate-900/40 text-slate-600 line-through'
                                : 'border-slate-700 bg-slate-800/70 text-slate-300 hover:border-slate-500';
                          return (
                            <button
                              key={val}
                              onClick={() => alternar(h, cat, val)}
                              className={`rounded border px-1.5 py-0.5 text-[11px] transition ${estilos}`}
                            >
                              {val}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {casaLista && onProponerCasa && (
                <button
                  onClick={() => onProponerCasa(casaLista)}
                  className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg bg-amber-500 px-2 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-amber-400"
                >
                  <Cat className="h-3.5 w-3.5" /> Elegir como respuesta
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
