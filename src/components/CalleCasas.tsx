import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Carton } from '../data/catalog';
import { COLOR_ESTILOS, EMOJI_BEBIDA, EMOJI_COMIDA, EMOJI_MASCOTA, EMOJI_PAIS } from './visualCatalog';

interface Props {
  carton: Carton;
  titulo?: string;
}

export function CalleCasas({ carton, titulo = 'Tu cartón secreto' }: Props) {
  const [oculto, setOculto] = useState(false);

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-baseline gap-2">
          <h3 className="truncate text-xs font-bold text-slate-100">{titulo}</h3>
          <span className="text-[10px] text-slate-500">{carton.id}</span>
        </div>
        <button
          onClick={() => setOculto(!oculto)}
          className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium hover:bg-slate-700"
        >
          {oculto ? <Eye className="h-3 w-3" /> : <EyeOff className="h-3 w-3" />}
          {oculto ? 'Mostrar' : 'Ocultar'}
        </button>
      </div>

      {!oculto && (
        <div className="mt-2 grid grid-cols-5 gap-1.5">
          {carton.casas.map((casa) => {
            const st = COLOR_ESTILOS[casa.color];
            const esGato = casa.mascota === 'Gato';
            return (
              <div
                key={casa.posicion}
                title={`Casa ${casa.posicion}: ${casa.color} · ${casa.pais} · ${casa.comida} · ${casa.bebida} · ${casa.mascota}`}
                className={`rounded-lg border-2 pb-1 text-center ${st.bg} ${st.border} ${esGato ? 'ring-2 ring-amber-400/70' : ''}`}
              >
                {/* techo */}
                <div
                  className={`mx-auto h-2.5 w-4/5 ${st.badge}`}
                  style={{ clipPath: 'polygon(50% 0, 100% 100%, 0 100%)' }}
                />
                <div className="text-[10px] font-bold leading-none text-white/80">{casa.posicion}</div>
                <div className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1 px-0.5 text-sm leading-tight">
                  <span>{EMOJI_PAIS[casa.pais]}</span>
                  <span>{EMOJI_COMIDA[casa.comida]}</span>
                  <span>{EMOJI_BEBIDA[casa.bebida]}</span>
                  <span className={esGato ? 'drop-shadow-[0_0_4px_rgba(251,191,36,0.9)]' : ''}>
                    {EMOJI_MASCOTA[casa.mascota]}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}