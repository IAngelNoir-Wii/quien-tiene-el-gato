import { PointerEvent, useRef, useState } from 'react';
import { Link2, Plus, Trash2 } from 'lucide-react';
import { BEBIDAS, COLORES, COMIDAS, MASCOTAS, PAISES } from '../data/catalog';
import { iconoDeValor } from './visualCatalog';

type TipoNodo = 'posicion' | 'color' | 'pais' | 'comida' | 'bebida' | 'mascota';
type TipoEnlace = 'IGUAL' | 'IZQ' | 'DER' | 'DISTINTO';

export interface NodoMapa {
  id: string;
  tipo: TipoNodo;
  valor: string;
  x: number;
  y: number;
}

export interface EnlaceMapa {
  id: string;
  desde: string;
  hasta: string;
  tipo: TipoEnlace;
}

interface Props {
  nodos: NodoMapa[];
  enlaces: EnlaceMapa[];
  onChangeNodos: (updater: NodoMapa[] | ((prev: NodoMapa[]) => NodoMapa[])) => void;
  onChangeEnlaces: (updater: EnlaceMapa[] | ((prev: EnlaceMapa[]) => EnlaceMapa[])) => void;
}

const CATALOGO_NODOS: { tipo: TipoNodo; nombre: string; items: string[] }[] = [
  { tipo: 'posicion', nombre: 'Casas', items: ['1', '2', '3', '4', '5'] },
  { tipo: 'color', nombre: 'Colores', items: [...COLORES] },
  { tipo: 'pais', nombre: 'Países', items: [...PAISES] },
  { tipo: 'comida', nombre: 'Comidas', items: [...COMIDAS] },
  { tipo: 'bebida', nombre: 'Bebidas', items: [...BEBIDAS] },
  { tipo: 'mascota', nombre: 'Mascotas', items: [...MASCOTAS] },
];

const ESTILOS_ENLACE: Record<TipoEnlace, { color: string; texto: string; dash?: string }> = {
  IGUAL: { color: '#10b981', texto: '= Misma casa' },
  IZQ: { color: '#f59e0b', texto: '⬅️ A la izq.' },
  DER: { color: '#38bdf8', texto: '➡️ A la der.' },
  DISTINTO: { color: '#ef4444', texto: '≠ Distintos', dash: '6 4' },
};

export function TableroNodos({ nodos, enlaces, onChangeNodos, onChangeEnlaces }: Props) {
  const [modoEnlace, setModoEnlace] = useState<TipoEnlace>('IGUAL');
  const [nodoOrigen, setNodoOrigen] = useState<string | null>(null);
  const [arrastrando, setArrastrando] = useState<{ id: string; offX: number; offY: number } | null>(null);
  const lienzoRef = useRef<HTMLDivElement>(null);

  function agregarNodo(tipo: TipoNodo, valor: string) {
    const id = `${tipo}:${valor}`;
    if (nodos.some((n) => n.id === id)) return;
    const idx = nodos.length;
    onChangeNodos((prev) => [
      ...prev,
      { id, tipo, valor, x: 24 + (idx % 5) * 130, y: 24 + Math.floor(idx / 5) * 72 },
    ]);
  }

  function eliminarNodo(id: string) {
    onChangeNodos((prev) => prev.filter((n) => n.id !== id));
    onChangeEnlaces((prev) => prev.filter((e) => e.desde !== id && e.hasta !== id));
    if (nodoOrigen === id) setNodoOrigen(null);
  }

  function manejarClickConectar(id: string) {
    if (!nodoOrigen) {
      setNodoOrigen(id);
      return;
    }
    if (nodoOrigen === id) {
      setNodoOrigen(null);
      return;
    }
    onChangeEnlaces((prev) => [
      ...prev,
      { id: `${Date.now()}-${Math.random()}`, desde: nodoOrigen, hasta: id, tipo: modoEnlace },
    ]);
    setNodoOrigen(null);
  }

  function iniciarArrastre(e: PointerEvent<HTMLDivElement>, nodo: NodoMapa) {
    const rect = lienzoRef.current?.getBoundingClientRect();
    if (!rect) return;
    setArrastrando({
      id: nodo.id,
      offX: e.clientX - rect.left - nodo.x,
      offY: e.clientY - rect.top - nodo.y,
    });
  }

  function moverArrastre(e: PointerEvent<HTMLDivElement>) {
    if (!arrastrando || !lienzoRef.current) return;
    const rect = lienzoRef.current.getBoundingClientRect();
    const nx = Math.max(8, Math.min(rect.width - 130, e.clientX - rect.left - arrastrando.offX));
    const ny = Math.max(8, Math.min(rect.height - 48, e.clientY - rect.top - arrastrando.offY));
    onChangeNodos((prev) => prev.map((n) => (n.id === arrastrando.id ? { ...n, x: nx, y: ny } : n)));
  }

  return (
    <div className="space-y-3 rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-bold text-white">Mapa de Conexiones (Nodos)</h3>
          <p className="text-xs text-slate-400">
            Tus nodos y conexiones se conservan aunque cambies a la Hoja de Deducción.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(['IGUAL', 'IZQ', 'DER', 'DISTINTO'] as TipoEnlace[]).map((t) => (
            <button
              key={t}
              onClick={() => setModoEnlace(t)}
              className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                modoEnlace === t
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                  : 'border-slate-700 bg-slate-800 text-slate-300'
              }`}
            >
              {ESTILOS_ENLACE[t].texto}
            </button>
          ))}
          <button
            onClick={() => { onChangeNodos([]); onChangeEnlaces([]); setNodoOrigen(null); }}
            className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs text-rose-300 hover:bg-slate-700"
          >
            <Trash2 className="h-3.5 w-3.5" /> Limpiar
          </button>
        </div>
      </div>

      <div className="grid gap-2 rounded-xl border border-slate-800 bg-slate-950/60 p-3 sm:grid-cols-3 lg:grid-cols-6">
        {CATALOGO_NODOS.map((grupo) => (
          <div key={grupo.tipo}>
            <div className="mb-1 text-[10px] font-bold uppercase text-slate-500">{grupo.nombre}</div>
            <div className="flex flex-wrap gap-1">
              {grupo.items.map((item) => {
                const yaExiste = nodos.some((n) => n.id === `${grupo.tipo}:${item}`);
                return (
                  <button
                    key={item}
                    disabled={yaExiste}
                    onClick={() => agregarNodo(grupo.tipo, item)}
                    className={`flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] ${
                      yaExiste
                        ? 'border-slate-800 bg-slate-900 text-slate-600'
                        : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400'
                    }`}
                  >
                    <Plus className="h-2.5 w-2.5" />
                    {iconoDeValor(grupo.tipo, item)} {grupo.tipo === 'posicion' ? `C${item}` : item}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div
        ref={lienzoRef}
        onPointerMove={moverArrastre}
        onPointerUp={() => setArrastrando(null)}
        onPointerLeave={() => setArrastrando(null)}
        className="relative h-96 w-full touch-none overflow-hidden rounded-xl border border-slate-800 bg-slate-950/90"
      >
        {nodos.length === 0 && (
          <div className="flex h-full items-center justify-center text-xs text-slate-500">
            Haz clic en los elementos de arriba para añadir nodos y empezar a conectar tus pistas.
          </div>
        )}

        <svg className="pointer-events-none absolute inset-0 h-full w-full">
          {enlaces.map((e) => {
            const a = nodos.find((n) => n.id === e.desde);
            const b = nodos.find((n) => n.id === e.hasta);
            if (!a || !b) return null;
            const st = ESTILOS_ENLACE[e.tipo];
            return (
              <line
                key={e.id}
                x1={a.x + 62}
                y1={a.y + 18}
                x2={b.x + 62}
                y2={b.y + 18}
                stroke={st.color}
                strokeWidth={2.5}
                strokeDasharray={st.dash}
              />
            );
          })}
        </svg>

        {enlaces.map((e) => {
          const a = nodos.find((n) => n.id === e.desde);
          const b = nodos.find((n) => n.id === e.hasta);
          if (!a || !b) return null;
          return (
            <button
              key={e.id}
              onClick={() => onChangeEnlaces((prev) => prev.filter((x) => x.id !== e.id))}
              title="Clic para eliminar conexión"
              style={{ left: (a.x + b.x) / 2 + 40, top: (a.y + b.y) / 2 + 6 }}
              className="absolute z-10 rounded-full border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-bold text-white hover:border-rose-400"
            >
              {e.tipo === 'IGUAL' ? '=' : e.tipo === 'IZQ' ? '⬅️' : e.tipo === 'DER' ? '➡️' : '≠'}
            </button>
          );
        })}

        {nodos.map((n) => {
          const seleccionado = nodoOrigen === n.id;
          return (
            <div
              key={n.id}
              onPointerDown={(e) => iniciarArrastre(e, n)}
              style={{ left: n.x, top: n.y }}
              className={`absolute z-20 flex cursor-grab items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold shadow-lg select-none active:cursor-grabbing ${
                seleccionado
                  ? 'border-amber-400 bg-amber-500/20 text-amber-200 ring-2 ring-amber-400/50'
                  : 'border-slate-700 bg-slate-800 text-slate-100'
              }`}
            >
              <span>{iconoDeValor(n.tipo, n.valor)}</span>
              <span>{n.tipo === 'posicion' ? `Casa ${n.valor}` : n.valor}</span>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => manejarClickConectar(n.id)}
                title="Conectar con otro nodo"
                className={`ml-1 rounded p-0.5 ${
                  seleccionado ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-amber-300'
                }`}
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
              <button
                onPointerDown={(e) => e.stopPropagation()}
                onClick={() => eliminarNodo(n.id)}
                title="Quitar nodo"
                className="text-slate-500 hover:text-rose-400"
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}