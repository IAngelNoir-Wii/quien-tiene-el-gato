import { Bebida, Color, Comida, Mascota, Pais } from '../data/catalog';

export const COLOR_ESTILOS: Record<Color, { bg: string; border: string; badge: string }> = {
  Rojo: { bg: 'bg-red-500/20', border: 'border-red-500', badge: 'bg-red-600 text-white' },
  Azul: { bg: 'bg-blue-500/20', border: 'border-blue-500', badge: 'bg-blue-600 text-white' },
  Naranja: { bg: 'bg-orange-500/20', border: 'border-orange-500', badge: 'bg-orange-600 text-white' },
  Violeta: { bg: 'bg-purple-500/20', border: 'border-purple-500', badge: 'bg-purple-600 text-white' },
  Verde: { bg: 'bg-emerald-500/20', border: 'border-emerald-500', badge: 'bg-emerald-600 text-white' },
};

export const EMOJI_PAIS: Record<Pais, string> = {
  Colombia: '🇨🇴',
  Japón: '🇯🇵',
  Francia: '🇫🇷',
  Canadá: '🇨🇦',
  Brasil: '🇧🇷',
};

export const EMOJI_COMIDA: Record<Comida, string> = {
  Empanada: '🥟',
  Sushi: '🍣',
  Croissant: '🥐',
  Pancakes: '🥞',
  Churrasco: '🥩',
};

export const EMOJI_BEBIDA: Record<Bebida, string> = {
  Café: '☕',
  'Té verde': '🍵',
  'Chocolate caliente': '🍫',
  Malteada: '🥤',
  Limonada: '🍋',
};

export const EMOJI_MASCOTA: Record<Mascota, string> = {
  Gato: '🐱',
  Perro: '🐶',
  Pez: '🐟',
  Loro: '🦜',
  Tortuga: '🐢',
};

import { CriterioBusqueda, Pregunta } from '../data/questions';

export function iconoDeValor(tipo: string, valor: string): string {
  if (valor === 'X') return '❌';
  if (tipo === 'color') {
    const mapa: Record<string, string> = {
      Rojo: '🟥',
      Azul: '🟦',
      Naranja: '🟧',
      Violeta: '🟪',
      Verde: '🟩',
    };
    return mapa[valor] ?? '🎨';
  }
  if (tipo === 'pais') return EMOJI_PAIS[valor as Pais] ?? '🏳️';
  if (tipo === 'comida') return EMOJI_COMIDA[valor as Comida] ?? '🍽️';
  if (tipo === 'bebida') return EMOJI_BEBIDA[valor as Bebida] ?? '🥤';
  if (tipo === 'mascota') return EMOJI_MASCOTA[valor as Mascota] ?? '🐾';
  if (tipo === 'posicion') return `🏠${valor}`;
  return '❓';
}

export function resumenVisualPregunta(p: Pregunta, respuesta?: string): string {
  const t: CriterioBusqueda = p.target;
  const targetIcon = `${iconoDeValor(t.type, String(t.value))} ${t.type === 'posicion' ? `Casa ${t.value}` : t.value}`;
  const dir = p.offset === -1 ? '⬅️ Izq' : p.offset === 1 ? '➡️ Der' : '•';
  const askMap = { color: '🎨', pais: '🏳️', comida: '🍽️', bebida: '🥤' };

  if (respuesta !== undefined) {
    const respIcon = `${iconoDeValor(p.ask, respuesta)} ${respuesta === 'X' ? 'X (Extremo)' : respuesta}`;
    return `${targetIcon} ${dir} → ${respIcon}`;
  }

  return `${targetIcon} ${dir} ${askMap[p.ask]}`;
}