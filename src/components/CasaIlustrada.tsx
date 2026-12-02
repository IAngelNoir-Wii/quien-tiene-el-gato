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
  pais: { left: '48%', top: '8%', width: '16%' },       // bandera
  comida: { left: '35%', top: '53%', width: '16%' },     // comida
  bebida: { left: '23%', top: '43%', width: '16%' },     // bebida
  mascota: { left: '60%', top: '50%', width: '30%' },    // mascota
};

const Z_INDEX: Record<CapaCategoria, number> = { pais: 1, comida: 2, bebida: 3, mascota: 4 };
const ORDEN: CapaCategoria[] = ['pais', 'comida', 'bebida', 'mascota'];

/* ------------------------------------------------------------------ */
/* CasaArmada: dibuja una casa a partir de valores concretos           */
/* (la usa el cartón secreto y, por debajo, la hoja de deducción)      */
/* ------------------------------------------------------------------ */

export interface ValoresCasa {
  color?: string;
  pais?: string;
  comida?: string;
  bebida?: string;
  mascota?: string;
}

interface ArmadaProps {
  valores: ValoresCasa;
  /** categorías que se dibujan atenuadas (deducidas pero no confirmadas) */
  tenues?: Partial<Record<CategoriaImagen, boolean>>;
  className?: string;
}

export function CasaArmada({ valores, tenues = {}, className = '' }: ArmadaProps) {
  const casa = (valores.color && imagenDe('color', valores.color)) || CASA_BLANCA;

  return (
    <div className={`relative mx-auto w-full select-none ${className}`}>
      {casa && (
        <img
          key={valores.color ?? 'blanco'}
          src={casa}
          alt={valores.color ? `Casa ${valores.color}` : 'Casa sin definir'}
          draggable={false}
          className={`block w-full animate-pop-in ${tenues.color ? 'opacity-80' : ''}`}
        />
      )}

      {ORDEN.map((cat) => {
        const valor = valores[cat];
        if (!valor) return null;
        const url = imagenDe(cat, valor);
        if (!url) return null;

        const estilo: CSSProperties = CAPAS_COMPLETAS
          ? { left: 0, top: 0, width: '100%', height: '100%', zIndex: Z_INDEX[cat] }
          : { ...POSICIONES[cat], zIndex: Z_INDEX[cat] };

        return (
          <img
            key={`${cat}:${valor}`} // al cambiar el valor se repite la animación de entrada
            src={url}
            alt={valor}
            title={valor}
            draggable={false}
            style={estilo}
            className={`pointer-events-none absolute h-auto animate-pop-in drop-shadow-md ${
              tenues[cat] ? 'opacity-70' : ''
            }`}
          />
        );
      })}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* CasaIlustrada: versión para la hoja de deducción (usa las notas)    */
/* ------------------------------------------------------------------ */

/** Valor a mostrar para una categoría, o null si todavía no hay uno claro. */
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
  const valores: ValoresCasa = {};
  const tenues: Partial<Record<CategoriaImagen, boolean>> = {};

  for (const cat of ['color', 'pais', 'comida', 'bebida', 'mascota'] as CategoriaImagen[]) {
    const r = valorAMostrar(notas, cat);
    if (r) {
      valores[cat] = r.valor;
      tenues[cat] = !r.seguro;
    }
  }

  return <CasaArmada valores={valores} tenues={tenues} className={className} />;
}
