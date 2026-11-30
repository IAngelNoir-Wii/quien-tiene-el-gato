import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Carton } from '../data/catalog';
import {
  COLOR_ESTILOS,
  EMOJI_BEBIDA,
  EMOJI_COMIDA,
  EMOJI_MASCOTA,
  EMOJI_PAIS,
} from './visualCatalog';

interface Props {
  carton: Carton;
  titulo?: string;
}

export function CalleCasas({ carton, titulo = 'Tu Cartón Secreto' }: Props) {
  const [oculto, setOculto] = useState(false);

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-100">{titulo}</h3>
          <p className="text-xs text-slate-400">Cartón {carton.id} — Solo tú/tu equipo lo ve</p>
        </div>
        <button
          onClick={() => setOculto(!oculto)}
          className="flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-medium hover:bg-slate-700"
        >
          {oculto ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {oculto ? 'Mostrar' : 'Ocultar'}
        </button>
      </div>

      {oculto ? (
        <div className="rounded-xl border border-dashed border-slate-700 py-6 text-center text-sm text-slate-400">
          Cartón oculto para evitar miradas curiosas
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          {carton.casas.map((casa) => {
            const st = COLOR_ESTILOS[casa.color];
            const esGato = casa.mascota === 'Gato';
            return (
              <div
                key={casa.posicion}
                className={`rounded-xl border-2 p-2.5 text-xs ${st.bg} ${st.border} ${
                  esGato ? 'ring-2 ring-amber-400/70' : ''
                }`}
              >
                <div className="mb-2 flex items-center justify-between">
                  <span className="font-bold text-white">Casa {casa.posicion}</span>
                  <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${st.badge}`}>
                    {casa.color}
                  </span>
                </div>
                <div className="space-y-1 text-slate-100">
                  <div>{EMOJI_PAIS[casa.pais]} {casa.pais}</div>
                  <div>{EMOJI_COMIDA[casa.comida]} {casa.comida}</div>
                  <div>{EMOJI_BEBIDA[casa.bebida]} {casa.bebida}</div>
                  <div className={esGato ? 'font-bold text-amber-300' : ''}>
                    {EMOJI_MASCOTA[casa.mascota]} {casa.mascota}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}