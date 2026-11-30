import { useEffect, useState } from 'react';
import { Cat, X } from 'lucide-react';
import { BEBIDAS, COLORES, COMIDAS, PAISES, Bebida, Color, Comida, Pais } from '../data/catalog';
import { IntentoGato } from '../engine/evaluator';

interface Props {
  abierto: boolean;
  inicial?: IntentoGato | null;
  onCerrar: () => void;
  onConfirmar: (intento: IntentoGato) => void;
}

export function ModalAdivinar({ abierto, inicial, onCerrar, onConfirmar }: Props) {
  const [posicion, setPosicion] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [color, setColor] = useState<Color>(COLORES[0]);
  const [pais, setPais] = useState<Pais>(PAISES[0]);
  const [comida, setComida] = useState<Comida>(COMIDAS[0]);
  const [bebida, setBebida] = useState<Bebida>(BEBIDAS[0]);

  useEffect(() => {
    if (abierto && inicial) {
      setPosicion(inicial.posicion);
      setColor(inicial.color);
      setPais(inicial.pais);
      setComida(inicial.comida);
      setBebida(inicial.bebida);
    }
  }, [abierto, inicial]);

  if (!abierto) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-amber-400">
            <Cat className="h-5 w-5" />
            <h3 className="text-lg font-bold text-white">¿Quién tiene el gato?</h3>
          </div>
          <button onClick={onCerrar} className="text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mb-4 text-xs text-slate-400">
          Debes acertar los 5 datos exactos de la casa donde vive el Gato.
        </p>

        <div className="space-y-3 text-sm">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Posición en la calle</label>
            <div className="grid grid-cols-5 gap-2">
              {([1, 2, 3, 4, 5] as const).map((pos) => (
                <button
                  key={pos}
                  onClick={() => setPosicion(pos)}
                  className={`rounded-lg border py-2 font-bold ${
                    posicion === pos
                      ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                      : 'border-slate-700 bg-slate-800 text-slate-300'
                  }`}
                >
                  Casa {pos}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Color de casa</label>
            <select
              value={color}
              onChange={(e) => setColor(e.target.value as Color)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white"
            >
              {COLORES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Nacionalidad</label>
            <select
              value={pais}
              onChange={(e) => setPais(e.target.value as Pais)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white"
            >
              {PAISES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Comida</label>
            <select
              value={comida}
              onChange={(e) => setComida(e.target.value as Comida)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white"
            >
              {COMIDAS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Bebida</label>
            <select
              value={bebida}
              onChange={(e) => setBebida(e.target.value as Bebida)}
              className="w-full rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-white"
            >
              {BEBIDAS.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
        </div>

        <div className="mt-6 flex gap-2">
          <button
            onClick={onCerrar}
            className="flex-1 rounded-xl border border-slate-700 py-2.5 text-sm font-medium hover:bg-slate-800"
          >
            Cancelar
          </button>
          <button
            onClick={() => onConfirmar({ posicion, color, pais, comida, bebida })}
            className="flex-1 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
          >
            Confirmar Respuesta
          </button>
        </div>
      </div>
    </div>
  );
}