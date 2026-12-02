import { FormEvent, useState } from 'react';
import { Cat } from 'lucide-react';
import { BotonTema } from './components/BotonTema';
import {
  iniciarSesionCorreo,
  iniciarSesionGoogle,
  registrarConCorreo,
} from '../firebase/auth';

export function AuthScreen() {
  const [esRegistro, setEsRegistro] = useState(false);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError('');
    try {
      if (esRegistro) {
        await registrarConCorreo(email, password, nombre || 'Detective');
      } else {
        await iniciarSesionCorreo(email, password);
      }
    } catch (err: any) {
      setError(err.message ?? 'Error al autenticar');
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="fixed right-4 top-4">
        <BotonTema />
      </div>
      <div className="w-full max-w-md rounded-3xl border border-slate-800 bg-slate-900 p-7 shadow-2xl">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-500/20 text-amber-400">
            <Cat className="h-8 w-8" />
          </div>
          <h1 className="text-2xl font-extrabold text-white">¿Quién tiene el gato?</h1>
          <p className="mt-1 text-xs text-slate-400">Deduce la calle secreta antes que tus rivales</p>
        </div>

        {error && (
          <div className="mb-4 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-300">
            {error}
          </div>
        )}

        <form onSubmit={enviar} className="space-y-3 text-sm">
          {esRegistro && (
            <input
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Tu nombre de jugador"
              className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-white"
            />
          )}
          <input
            required
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Correo electrónico"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-white"
          />
          <input
            required
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña (mínimo 6 caracteres)"
            className="w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-white"
          />
          <button
            type="submit"
            className="w-full rounded-xl bg-amber-500 py-2.5 font-bold text-slate-950 hover:bg-amber-400"
          >
            {esRegistro ? 'Crear Cuenta' : 'Iniciar Sesión'}
          </button>
        </form>

        <button
          onClick={() => iniciarSesionGoogle().catch((e) => setError(e.message))}
          className="mt-3 w-full rounded-xl border border-slate-700 bg-slate-800 py-2.5 text-sm font-semibold hover:bg-slate-700"
        >
          Continuar con Google
        </button>

        <p className="mt-4 text-center text-xs text-slate-400">
          {esRegistro ? '¿Ya tienes cuenta?' : '¿Nuevo jugador?'}{' '}
          <button
            onClick={() => setEsRegistro(!esRegistro)}
            className="font-bold text-amber-400 hover:underline"
          >
            {esRegistro ? 'Inicia sesión' : 'Regístrate aquí'}
          </button>
        </p>
      </div>
    </div>
  );
}
