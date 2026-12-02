import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';

type Tema = 'dark' | 'light';

/** Alterna entre tema oscuro y claro. Guarda la elección en localStorage. */
export function BotonTema() {
  const [tema, setTema] = useState<Tema>(() =>
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
  );

  useEffect(() => {
    document.documentElement.dataset.theme = tema;
    try {
      localStorage.setItem('tema', tema);
    } catch {
      /* modo privado o storage bloqueado: se ignora */
    }
  }, [tema]);

  const etiqueta = tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro';

  return (
    <button
      onClick={() => setTema((t) => (t === 'dark' ? 'light' : 'dark'))}
      aria-label={etiqueta}
      title={etiqueta}
      className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-800/70 text-slate-300 transition hover:bg-slate-700"
    >
      {tema === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
    </button>
  );
}
