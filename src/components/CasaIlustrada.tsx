import { CSSProperties } from 'react';
import { CASA_BLANCA, CategoriaImagen, imagenDe } from '../data/imagenes';
import { CasaNotas, VALORES_CATEGORIA } from '../engine/deduction';

type CapaCategoria = Exclude<CategoriaImagen, 'color'>;

/**
 * Si tus PNG de pais/comida/bebida/mascota están exportados como CAPAS COMPLETAS
 * (mismo tamaño que la casa, transparentes, con el objeto ya en su sitio), pon esto en true
 * y no hace falta tocar POSICIONES.
 * Si son sprites sueltos, déjalo en false y ajusta POSICIONES (porcentajes sobre la casa).
 */
const CAPAS_COMPLETAS = false;

const POSICIONES: Record<CapaCategoria, CSSProperties> = {
  pais: { left: '38%', top: '6%', width: '26%' },       // bandera
  comida: { left: '21%', top: '61%', width: '20%' },     // comida
  bebida: { left: '15%', top: '52%', width: '20%' },     // bebida
  mascota: { left: '75%', top: '44%', width: '28%' },    // mascota
};

const Z_INDEX: Record<CapaCategoria, number> = { pais: 1, comida: 2, bebida: 3, mascota: 4 };
const ORDEN: CapaCategoria[] = ['pais', 'comida', 'bebida', 'mascota'];

/** Devuelve el valor a mostrar para una categoría, o null si todavía no hay uno claro. */
function valorAMostrar(notas: CasaNotas, cat: CategoriaImagen): { valor: string; seguro: boolean } | null {
  const valores = VALORES_CATEGORIA[cat];
  const confirmados = valores.filter((v) => notas[cat][v] === 'confirmado');
  if (confirmados.length === 1) return { valor: confirmados[0], seguro: true };
  if (confirmados.length > 1) return null; // contradicción del jugador: no mostramos nada

  // Sin confirmar, pero descartó todas menos una: se deduce, se muestra más tenue
  const restantes = valores.filter((v) => notas[cat][v] !== 'descartado');
  if (restantes.length === 1) return { valor: restantes[0], seguro: false };
  return null;
}

interface Props {
  notas: CasaNotas;
  className?: string;
}

export function CasaIlustrada({ notas, className = '' }: Props) {
  const color = valorAMostrar(notas, 'color');
  const casa = (color && imagenDe('color', color.valor)) || CASA_BLANCA;

  return (
    <div className={`relative mx-auto w-full select-none ${className}`}>
      {casa && (
        <img
          key={color?.valor ?? 'blanco'}
          src={casa}
          alt={color ? `Casa ${color.valor}` : 'Casa sin definir'}
          draggable={false}
          className={`block w-full animate-pop-in ${color && !color.seguro ? 'opacity-80' : ''}`}
        />
      )}

      {ORDEN.map((cat) => {
        const elegido = valorAMostrar(notas, cat);
        if (!elegido) return null;
        const url = imagenDe(cat, elegido.valor);
        if (!url) return null;

        const estilo: CSSProperties = CAPAS_COMPLETAS
          ? { left: 0, top: 0, width: '100%', height: '100%', zIndex: Z_INDEX[cat] }
          : { ...POSICIONES[cat], zIndex: Z_INDEX[cat] };

        return (
          <img
            key={`${cat}:${elegido.valor}`} // al cambiar el valor se repite la animación de entrada
            src={url}
            alt={elegido.valor}
            title={elegido.valor}
            draggable={false}
            style={estilo}
            className={`pointer-events-none absolute h-auto animate-pop-in drop-shadow-md ${
              elegido.seguro ? '' : 'opacity-70'
            }`}
          />
        );
      })}
    </div>
  );
}
