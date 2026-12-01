import { useEffect, useState } from 'react';
import { MessageCircle, X } from 'lucide-react';
import { MensajeChat } from '../firebase/rooms';
import { ChatPanel } from './ChatPanel';

interface Props {
  codigoSala: string;
  miUid: string;
  miNombre: string;
  miEquipo?: 'A' | 'B' | 'FFA';
  mensajes: MensajeChat[];
  es2v2: boolean;
}

export function ChatFlotante(props: Props) {
  const { miUid, miEquipo, mensajes } = props;
  const [abierto, setAbierto] = useState(false);
  const [vistoHasta, setVistoHasta] = useState(() => Date.now());

  // Mientras el chat está abierto, todo lo que llega se marca como leído
  useEffect(() => {
    if (abierto) setVistoHasta(Date.now());
  }, [abierto, mensajes.length]);

  const noLeidos = abierto
    ? 0
    : mensajes.filter(
        (m) =>
          m.uid !== miUid &&
          m.createdAt > vistoHasta &&
          (m.canal === 'general' || m.canal === miEquipo)
      ).length;

  return (
    <>
      {abierto && (
        <div className="fixed bottom-20 right-4 z-40 w-[22rem] max-w-[calc(100vw-2rem)] shadow-2xl">
          <ChatPanel {...props} />
        </div>
      )}

      <button
        onClick={() => setAbierto((v) => !v)}
        aria-label={abierto ? 'Cerrar chat' : 'Abrir chat'}
        className="fixed bottom-4 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full bg-indigo-600 text-white shadow-xl shadow-indigo-900/50 transition hover:scale-105 hover:bg-indigo-500"
      >
        {abierto ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
        {noLeidos > 0 && (
          <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1 text-[11px] font-bold ring-2 ring-slate-950">
            {noLeidos > 9 ? '9+' : noLeidos}
          </span>
        )}
      </button>
    </>
  );
}