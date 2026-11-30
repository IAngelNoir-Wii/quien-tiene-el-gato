import { Cat, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import { Casa } from '../data/catalog';
import {
  COLOR_ESTILOS,
  EMOJI_BEBIDA,
  EMOJI_COMIDA,
  EMOJI_MASCOTA,
  EMOJI_PAIS,
} from './visualCatalog';

interface Props {
  visible: boolean;
  gane: boolean;
  titulo: string;
  subtitulo: string;
  casaGato?: Casa;
  onCerrar: () => void;
  onReiniciar?: () => void;
}

const PARTICULAS = Array.from({ length: 24 }, (_, i) => ({
  id: i,
  left: `${(i * 4.2) % 100}%`,
  delay: `${(i % 7) * 0.25}s`,
  emoji: ['🎉', '🐱', '✨', '🏆', '🎊'][i % 5],
}));

export function VictoriaOverlay({
  visible,
  gane,
  titulo,
  subtitulo,
  casaGato,
  onCerrar,
  onReiniciar,
}: Props) {
  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-hidden bg-slate-950/85 p-4 backdrop-blur-sm">
      {gane && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          {PARTICULAS.map((p) => (
            <span
              key={p.id}
              style={{ left: p.left, animationDelay: p.delay }}
              className="animate-confetti absolute -top-6 text-2xl select-none"
            >
              {p.emoji}
            </span>
          ))}
        </div>
      )}

      <div className="animate-pop-in relative w-full max-w-md rounded-3xl border border-amber-400/50 bg-slate-900 p-7 text-center shadow-2xl">
        <div
          className={`mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full ${
            gane ? 'animate-bounce bg-amber-500/20 text-amber-400' : 'bg-rose-500/20 text-rose-400'
          }`}
        >
          {gane ? <Trophy className="h-10 w-10" /> : <Cat className="h-10 w-10" />}
        </div>

        <div className="mb-1 inline-flex items-center gap-1 rounded-full bg-slate-800 px-3 py-1 text-xs font-semibold text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          {gane ? '¡Misión cumplida!' : 'Partida terminada'}
        </div>

        <h2 className="mt-2 text-2xl font-extrabold text-white">{titulo}</h2>
        <p className="mt-1 text-sm text-slate-300">{subtitulo}</p>

        {casaGato && (
          <div
            className={`mt-5 rounded-2xl border-2 p-4 text-sm ${COLOR_ESTILOS[casaGato.color].bg} ${COLOR_ESTILOS[casaGato.color].border}`}
          >
            <div className="mb-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              Dueño real del Gato
            </div>
            <div className="grid grid-cols-2 gap-2 text-left font-medium text-white">
              <div>🏠 Casa {casaGato.posicion}</div>
              <div>🎨 {casaGato.color}</div>
              <div>{EMOJI_PAIS[casaGato.pais]} {casaGato.pais}</div>
              <div>{EMOJI_COMIDA[casaGato.comida]} {casaGato.comida}</div>
              <div>{EMOJI_BEBIDA[casaGato.bebida]} {casaGato.bebida}</div>
              <div>{EMOJI_MASCOTA[casaGato.mascota]} {casaGato.mascota}</div>
            </div>
          </div>
        )}

        <div className="mt-6 flex gap-2">
          <button
            onClick={onCerrar}
            className="flex-1 rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
          >
            Ver tablero
          </button>
          {onReiniciar && (
            <button
              onClick={onReiniciar}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-amber-500 py-2.5 text-sm font-bold text-slate-950 hover:bg-amber-400"
            >
              <RotateCcw className="h-4 w-4" /> Jugar otra
            </button>
          )}
        </div>
      </div>
    </div>
  );
}