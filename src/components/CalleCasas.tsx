import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Carton } from '../data/catalog';
import { CasaArmada } from './CasaIlustrada';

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
        <div className="mx-auto mt-2 grid max-w-3xl grid-cols-5 gap-1.5">
          {carton.casas.map((casa) => {
            const esGato = casa.mascota === 'Gato';
            return (
              <div
                key={casa.posicion}
                title={`Casa ${casa.posicion}: ${casa.color} · ${casa.pais} · ${casa.comida} · ${casa.bebida} · ${casa.mascota}`}
                className={`rounded-lg border p-1 ${
                  esGato
                    ? 'border-amber-400/70 bg-amber-400/5 ring-2 ring-amber-400/60'
                    : 'border-slate-800 bg-slate-950/40'
                }`}
              >
                <div className="text-center text-[10px] font-bold text-slate-300">{casa.posicion}</div>
                <CasaArmada
                  valores={{
                    color: casa.color,
                    pais: casa.pais,
                    comida: casa.comida,
                    bebida: casa.bebida,
                    mascota: casa.mascota,
                  }}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
