import { FormEvent, useState } from 'react';
import { Send } from 'lucide-react';
import { MensajeChat, enviarChat } from '../firebase/rooms';

interface Props {
  codigoSala: string;
  miUid: string;
  miNombre: string;
  miEquipo?: 'A' | 'B' | 'FFA';
  mensajes: MensajeChat[];
  es2v2: boolean;
}

export function ChatPanel({ codigoSala, miUid, miNombre, miEquipo, mensajes, es2v2 }: Props) {
  const [canal, setCanal] = useState<'general' | 'A' | 'B'>('general');
  const [texto, setTexto] = useState('');

  const visibles = mensajes.filter((m) => m.canal === canal);

  async function manejarEnvio(e: FormEvent) {
    e.preventDefault();
    if (!texto.trim()) return;
    await enviarChat(codigoSala, miUid, miNombre, texto.trim(), canal);
    setTexto('');
  }

  return (
    <div className="flex h-72 flex-col rounded-2xl border border-slate-800 bg-slate-900/80 p-3">
      <div className="mb-2 flex items-center gap-1.5 border-b border-slate-800 pb-2">
        <button
          onClick={() => setCanal('general')}
          className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
            canal === 'general' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
          }`}
        >
          Chat General
        </button>
        {es2v2 && (miEquipo === 'A' || miEquipo === 'B') && (
          <button
            onClick={() => setCanal(miEquipo)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
              canal === miEquipo ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-400'
            }`}
          >
            Privado Equipo {miEquipo}
          </button>
        )}
      </div>

      <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-xs">
        {visibles.length === 0 && (
          <p className="py-6 text-center text-slate-500">No hay mensajes aún en este canal.</p>
        )}
        {visibles.map((m, idx) => (
          <div key={m.id ?? idx} className="rounded-lg bg-slate-950/60 px-2.5 py-1.5">
            <span className="font-bold text-amber-400">{m.nombre}: </span>
            <span className="text-slate-200">{m.texto}</span>
          </div>
        ))}
      </div>

      <form onSubmit={manejarEnvio} className="mt-2 flex gap-1.5">
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          placeholder="Escribe un mensaje..."
          className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-white focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-500"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}