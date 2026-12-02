import { useEffect, useState, ReactNode } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Bot, Cat, LogOut, Plus, Trophy, Users, DoorOpen } from 'lucide-react';
import { AuthScreen } from './components/AuthScreen';
import { PartidaIA } from './components/PartidaIA';
import { RankingsView } from './components/RankingsView';
import { SalaOnline } from './components/SalaOnline';
import { PerfilUsuario, asegurarPerfilUsuario, cerrarSesion } from './firebase/auth';
import { BotonTema } from './components/BotonTema';
import { auth } from './firebase/config';
import {
  ModoSala,
  SalaDoc,
  crearSala,
  suscribirMisSalas,
  suscribirSalasAbiertas,
  unirseASala,
} from './firebase/rooms';

type Vista = 'lobby' | 'ia' | 'rankings' | 'sala';

export default function App() {
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [cargando, setCargando] = useState(true);
  const [vista, setVista] = useState<Vista>('lobby');
  const [salaActiva, setSalaActiva] = useState<string | null>(null);
  const [misSalas, setMisSalas] = useState<SalaDoc[]>([]);
  const [salasAbiertas, setSalasAbiertas] = useState<SalaDoc[]>([]);
  const [codigoUnirse, setCodigoUnirse] = useState('');
  const [errorSala, setErrorSala] = useState('');

  useEffect(() => {
    return onAuthStateChanged(auth, async (user) => {
      if (user) {
        const p = await asegurarPerfilUsuario(user);
        setPerfil(p);
      } else {
        setPerfil(null);
      }
      setCargando(false);
    });
  }, []);

  useEffect(() => {
    if (!perfil) return;
    const u1 = suscribirMisSalas(perfil.uid, setMisSalas);
    const u2 = suscribirSalasAbiertas(setSalasAbiertas);
    return () => {
      u1();
      u2();
    };
  }, [perfil]);

  if (cargando) {
    return <div className="flex min-h-screen items-center justify-center text-slate-400">Cargando...</div>;
  }

  if (!perfil) {
    return <AuthScreen />;
  }

    function NavIcono({
    etiqueta, activo, claseActiva, onClick, children,
    }: { etiqueta: string; activo: boolean; claseActiva: string; onClick: () => void; children: ReactNode }) {
    return (
        <div className="group relative">
        <button
            onClick={onClick}
            aria-label={etiqueta}
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
            activo ? claseActiva : 'bg-slate-800/70 text-slate-300 hover:bg-slate-700'
            }`}
        >
            {children}
        </button>
        <span
            role="tooltip"
            className="pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-slate-800 px-2 py-1 text-[11px] font-medium text-white opacity-0 shadow-lg ring-1 ring-slate-700 transition group-hover:opacity-100 group-focus-within:opacity-100"
        >
            {etiqueta}
        </span>
        </div>
    );
    }

  async function manejarCrear(modo: ModoSala) {
    if (!perfil) return;
    setErrorSala('');
    const codigo = await crearSala(modo, perfil.uid, perfil.nombre);
    setSalaActiva(codigo);
    setVista('sala');
  }

  async function manejarUnirse(codigo: string) {
    if (!perfil || !codigo.trim()) return;
    setErrorSala('');
    try {
      const clean = codigo.trim().toUpperCase();
      await unirseASala(clean, perfil.uid, perfil.nombre);
      setSalaActiva(clean);
      setVista('sala');
      setCodigoUnirse('');
    } catch (err: any) {
      setErrorSala(err.message ?? 'No se pudo unir a la sala');
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 bg-slate-900/70 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2">
            <div className="flex items-center gap-3">
            <button onClick={() => setVista('lobby')} className="flex items-center gap-2 font-extrabold text-white">
                <Cat className="h-6 w-6 text-amber-400" />
                <span className="hidden text-base sm:inline">¿Quién tiene el gato?</span>
            </button>

            {vista === 'sala' && salaActiva && (
                <button
                onClick={() => navigator.clipboard.writeText(salaActiva)}
                title="Código de sala · clic para copiar"
                className="rounded-md border border-slate-700 bg-slate-800/60 px-2 py-0.5 font-mono text-[11px] tracking-widest text-slate-400 hover:text-white"
                >
                {salaActiva}
                </button>
            )}
            </div>

            <nav className="flex items-center gap-1.5">
            <NavIcono etiqueta="Salas" activo={vista === 'lobby' || vista === 'sala'} claseActiva="bg-indigo-600 text-white" onClick={() => setVista('lobby')}>
                <Users className="h-4 w-4" />
            </NavIcono>
            <NavIcono etiqueta="Vs IA" activo={vista === 'ia'} claseActiva="bg-amber-500 text-slate-950" onClick={() => setVista('ia')}>
                <Bot className="h-4 w-4" />
            </NavIcono>
            <NavIcono etiqueta="Rankings" activo={vista === 'rankings'} claseActiva="bg-emerald-600 text-white" onClick={() => setVista('rankings')}>
                <Trophy className="h-4 w-4" />
            </NavIcono>
             <BotonTema />

            <span className="mx-1 hidden h-5 w-px bg-slate-700 sm:block" />
            <span className="hidden text-xs text-slate-400 sm:inline">{perfil.nombre}</span>
            <NavIcono etiqueta="Cerrar sesión" activo={false} claseActiva="" onClick={() => cerrarSesion()}>
                <LogOut className="h-4 w-4" />
            </NavIcono>
            </nav>
        </div>
        </header>

      <main className="mx-auto max-w-6xl p-4">
        {vista === 'ia' && <PartidaIA uid={perfil.uid} onSalir={() => setVista('lobby')} />}
        {vista === 'rankings' && <RankingsView perfil={perfil} />}
        {vista === 'sala' && salaActiva && (
          <SalaOnline
            codigo={salaActiva}
            miUid={perfil.uid}
            miNombre={perfil.nombre}
            onSalir={() => setVista('lobby')}
          />
        )}

        {vista === 'lobby' && (
          <div className="space-y-6">
            {errorSala && (
              <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
                {errorSala}
              </div>
            )}

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                <h2 className="mb-3 flex items-center gap-2 font-bold text-white">
                  <Plus className="h-5 w-5 text-amber-400" /> Crear Nueva Sala
                </h2>
                <div className="grid grid-cols-3 gap-2">
                  {(['1v1', '2v2', '1v5'] as ModoSala[]).map((m) => (
                    <button
                      key={m}
                      onClick={() => manejarCrear(m)}
                      className="rounded-xl border border-slate-700 bg-slate-950/70 py-3 text-sm font-bold hover:border-amber-400"
                    >
                      {m.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                <h2 className="mb-3 flex items-center gap-2 font-bold text-white">
                  <Users className="h-5 w-5 text-indigo-400" /> Unirse por Código
                </h2>
                <div className="flex gap-2">
                  <input
                    value={codigoUnirse}
                    onChange={(e) => setCodigoUnirse(e.target.value)}
                    placeholder="Ej: GATO24"
                    className="flex-1 rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm uppercase text-white"
                  />
                  <button
                    onClick={() => manejarUnirse(codigoUnirse)}
                    className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold hover:bg-indigo-500"
                  >
                    Entrar
                  </button>
                </div>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                <h3 className="mb-3 font-bold text-white">Mis Salas Activas ({misSalas.length})</h3>
                <div className="space-y-2 text-xs">
                  {misSalas.length === 0 && <p className="text-slate-500">No estás en ninguna sala aún.</p>}
                  {misSalas.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                    >
                      <div>
                        <span className="font-bold text-amber-400">{s.codigo}</span> · {s.modo.toUpperCase()} ({s.status})
                      </div>
                      <button
                        onClick={() => { setSalaActiva(s.codigo); setVista('sala'); }}
                        className="rounded-lg bg-emerald-600 px-3 py-1 font-bold text-white"
                      >
                        Abrir
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
                <h3 className="mb-3 font-bold text-white">Salas Abiertas</h3>
                <div className="space-y-2 text-xs">
                  {salasAbiertas.length === 0 && <p className="text-slate-500">No hay salas esperando.</p>}
                  {salasAbiertas.map((s) => (
                    <div
                      key={s.id}
                      className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/70 p-3"
                    >
                      <div>
                        <span className="font-bold text-indigo-300">{s.codigo}</span> · {s.modo.toUpperCase()} ({s.playerIds.length}/{s.capacidad})
                      </div>
                      <button
                        onClick={() => manejarUnirse(s.codigo)}
                        className="rounded-lg bg-indigo-600 px-3 py-1 font-bold text-white"
                      >
                        Unirse
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
