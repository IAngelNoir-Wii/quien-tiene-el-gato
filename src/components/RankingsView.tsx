import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { PerfilUsuario } from '../firebase/auth';
import { ModoRanking, obtenerTopRanking } from '../firebase/rankings';

interface Props {
  perfil: PerfilUsuario;
}

export function RankingsView({ perfil }: Props) {
  const [modo, setModo] = useState<ModoRanking>('1v1');
  const [lista, setLista] = useState<PerfilUsuario[]>([]);
  const [cargando, setCargando] = useState(true);

  useEffect(() => {
    setCargando(true);
    obtenerTopRanking(modo)
      .then(setLista)
      .finally(() => setCargando(false));
  }, [modo]);

  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <h3 className="mb-2 font-bold text-white">Tus Medallas contra la IA</h3>
        <div className="grid grid-cols-3 gap-2 text-center text-xs">
          <div className="rounded-xl bg-slate-950/70 p-3">
            <div className="text-emerald-400 font-bold text-lg">{perfil.stats.ai.facilWins}</div>
            <div className="text-slate-400">Victorias Fácil</div>
          </div>
          <div className="rounded-xl bg-slate-950/70 p-3">
            <div className="text-amber-400 font-bold text-lg">{perfil.stats.ai.medioWins}</div>
            <div className="text-slate-400">Victorias Medio</div>
          </div>
          <div className="rounded-xl bg-slate-950/70 p-3">
            <div className="text-rose-400 font-bold text-lg">{perfil.stats.ai.dificilWins}</div>
            <div className="text-slate-400">Victorias Difícil</div>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-4">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Trophy className="h-5 w-5 text-amber-400" />
            <h3 className="font-bold text-white">Clasificación Global</h3>
          </div>
          <div className="flex gap-1.5">
            {(['1v1', '2v2', '1v5'] as ModoRanking[]).map((m) => (
              <button
                key={m}
                onClick={() => setModo(m)}
                className={`rounded-lg px-3 py-1 text-xs font-bold ${
                  modo === m ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {m.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        {cargando ? (
          <p className="py-6 text-center text-xs text-slate-400">Cargando clasificación...</p>
        ) : (
          <div className="space-y-1.5 text-sm">
            {lista.map((u, idx) => {
              const st = u.stats[modo];
              return (
                <div
                  key={u.uid}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 px-3 py-2"
                >
                  <div className="flex items-center gap-3">
                    <span className="w-6 text-center font-bold text-amber-400">#{idx + 1}</span>
                    <span className="font-medium text-white">{u.nombre}</span>
                  </div>
                  <div className="text-xs text-slate-300">
                    <strong className="text-emerald-400">{st.points} pts</strong> · {st.wins}G / {st.games}J
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}