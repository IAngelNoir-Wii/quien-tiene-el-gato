import { Bebida, Carton, Color, Comida, Pais } from '../data/catalog';
import { Pregunta } from '../data/questions';

export interface IntentoGato {
  posicion: 1 | 2 | 3 | 4 | 5;
  color: Color;
  pais: Pais;
  comida: Comida;
  bebida: Bebida;
}

/**
 * Evalúa una de las 40 preguntas sobre un cartón.
 * Retorna "X" si se pregunta a la izquierda de la casa 1 o a la derecha de la casa 5.
 */
export function responderPregunta(carton: Carton, pregunta: Pregunta): string {
  const idx = carton.casas.findIndex((casa) => {
    const { type, value } = pregunta.target;
    return casa[type] === value;
  });

  if (idx === -1) return 'X';

  const targetIdx = idx + pregunta.offset;
  if (targetIdx < 0 || targetIdx > 4) {
    return 'X';
  }

  return carton.casas[targetIdx][pregunta.ask];
}

/**
 * Valida si el jugador acertó exactamente los 5 datos de quien tiene el Gato.
 */
export function verificarSolucionGato(carton: Carton, intento: IntentoGato): boolean {
  const casaGato = carton.casas.find((c) => c.mascota === 'Gato');
  if (!casaGato) return false;

  return (
    casaGato.posicion === intento.posicion &&
    casaGato.color === intento.color &&
    casaGato.pais === intento.pais &&
    casaGato.comida === intento.comida &&
    casaGato.bebida === intento.bebida
  );
}