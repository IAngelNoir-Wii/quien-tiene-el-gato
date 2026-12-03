import { BEBIDAS, COLORES, COMIDAS, PAISES, Bebida, Color, Comida, Pais } from '../data/catalog';
import { Pregunta } from '../data/questions';
import {
  GridPosibilidades,
  PistaRegistrada,
  contarIncertidumbre,
  deducirTablero,
  extraerSolucionGato,
  posiblesRespuestasPregunta,
} from './deduction';
import { IntentoGato } from './evaluator';

export type DificultadIA = 'facil' | 'medio' | 'dificil';

export type AccionIA =
  | { tipo: 'ADIVINAR'; intento: IntentoGato }
  | { tipo: 'PREGUNTAR'; preguntaId: number }
  | { tipo: 'INTERCAMBIAR'; darPreguntaId: number; pedirPreguntaId?: number };

export interface ContextoIA {
  dificultad: DificultadIA;
  pistasObtenidas: PistaRegistrada[];
  manoIA: Pregunta[];
  puedeIntercambiar: boolean;
  preguntasRivalDisponibles: Pregunta[];
  /** false durante los turnos de la Fase 1: la IA no puede intentar adivinar todavía */
  puedeAdivinar: boolean;
}

function elegirAleatorio<T>(lista: T[]): T {
  return lista[Math.floor(Math.random() * lista.length)];
}

function gananciaEsperadaPregunta(
  gridActual: GridPosibilidades,
  pistas: PistaRegistrada[],
  pregunta: Pregunta
): number {
  const posibles = posiblesRespuestasPregunta(gridActual, pregunta);
  if (posibles.length <= 1) return 0; // Ya se conoce la respuesta por deducción

  const incertidumbreBase = contarIncertidumbre(gridActual);
  const casasGatoBase = [0, 1, 2, 3, 4].filter((h) => gridActual[h].mascota['Gato']).length;

  let sumaReduccion = 0;

  for (const resp of posibles) {
    const gridSimulado = deducirTablero([...pistas, { pregunta, respuesta: resp }], 'medio');
    const nuevaIncertidumbre = contarIncertidumbre(gridSimulado);
    const nuevasCasasGato = [0, 1, 2, 3, 4].filter((h) => gridSimulado[h].mascota['Gato']).length;

    // Bono extra si la pregunta ayuda a encerrar dónde está el Gato
    const bonoGato = (casasGatoBase - nuevasCasasGato) * 6;
    sumaReduccion += (incertidumbreBase - nuevaIncertidumbre) + bonoGato;
  }

  return sumaReduccion / posibles.length;
}

function intentoProbable(grid: GridPosibilidades): IntentoGato {
  const casasGato = [0, 1, 2, 3, 4].filter((h) => grid[h].mascota['Gato']);
  const h = casasGato.length > 0 ? elegirAleatorio(casasGato) : 2;

  const colores = COLORES.filter((v) => grid[h].color[v]);
  const paises = PAISES.filter((v) => grid[h].pais[v]);
  const comidas = COMIDAS.filter((v) => grid[h].comida[v]);
  const bebidas = BEBIDAS.filter((v) => grid[h].bebida[v]);

  return {
    posicion: (h + 1) as 1 | 2 | 3 | 4 | 5,
    color: (colores.length > 0 ? elegirAleatorio(colores) : elegirAleatorio([...COLORES])) as Color,
    pais: (paises.length > 0 ? elegirAleatorio(paises) : elegirAleatorio([...PAISES])) as Pais,
    comida: (comidas.length > 0 ? elegirAleatorio(comidas) : elegirAleatorio([...COMIDAS])) as Comida,
    bebida: (bebidas.length > 0 ? elegirAleatorio(bebidas) : elegirAleatorio([...BEBIDAS])) as Bebida,
  };
}

export function decidirTurnoIA(ctx: ContextoIA): AccionIA {
  const { dificultad, pistasObtenidas, manoIA, puedeIntercambiar, preguntasRivalDisponibles, puedeAdivinar } = ctx;

  // Si aún no se puede adivinar, en lugar de ADIVINAR devuelve una pregunta inexistente (-1):
  // quien llama la interpreta como "pasar turno".
  const adivinar = (intento: IntentoGato): AccionIA =>
    puedeAdivinar ? { tipo: 'ADIVINAR', intento } : { tipo: 'PREGUNTAR', preguntaId: -1 };

  // 1. Calcular el tablero según la inteligencia de la dificultad
  const nivel = dificultad === 'facil' ? 'basico' : dificultad === 'medio' ? 'medio' : 'avanzado';
  const grid = deducirTablero(pistasObtenidas, nivel);

  // 2. ¿Ya tiene solución exacta al 100%?
  const solucionExacta = extraerSolucionGato(grid);
  if (solucionExacta && puedeAdivinar) {
    return { tipo: 'ADIVINAR', intento: solucionExacta };
  }

  // 3. Lógica específica por dificultad
  if (dificultad === 'facil') {
    const casasGato = [0, 1, 2, 3, 4].filter((h) => grid[h].mascota['Gato']);
    // Ocasionalmente se arriesga tras 9+ pistas si ya intuye la casa
    if (puedeAdivinar && pistasObtenidas.length >= 9 && casasGato.length <= 2 && Math.random() < 0.25) {
      return { tipo: 'ADIVINAR', intento: intentoProbable(grid) };
    }

    if (manoIA.length > 0) {
      return { tipo: 'PREGUNTAR', preguntaId: elegirAleatorio(manoIA).id };
    }

    if (puedeIntercambiar && preguntasRivalDisponibles.length > 0) {
      return {
        tipo: 'INTERCAMBIAR',
        darPreguntaId: manoIA[0]?.id ?? preguntasRivalDisponibles[0].id,
        pedirPreguntaId: elegirAleatorio(preguntasRivalDisponibles).id,
      };
    }

    return adivinar(intentoProbable(grid));
  }

  if (dificultad === 'medio') {
    const utiles = manoIA.filter((p) => posiblesRespuestasPregunta(grid, p).length > 1);

    if (utiles.length > 0) {
      // Prioriza preguntas que consulten mascotas o pistas clave
      const ordenadas = [...utiles].sort((a, b) => {
        const pesoA = a.target.type === 'mascota' ? 2 : a.target.type === 'posicion' ? 1 : 0;
        const pesoB = b.target.type === 'mascota' ? 2 : b.target.type === 'posicion' ? 1 : 0;
        return pesoB - pesoA;
      });
      const top = ordenadas.slice(0, Math.min(3, ordenadas.length));
      return { tipo: 'PREGUNTAR', preguntaId: elegirAleatorio(top).id };
    }

    if (puedeIntercambiar && preguntasRivalDisponibles.length > 0) {
      return {
        tipo: 'INTERCAMBIAR',
        darPreguntaId: manoIA[0]?.id ?? -1,
        pedirPreguntaId: elegirAleatorio(preguntasRivalDisponibles).id,
      };
    }

    // Si ninguna pregunta aporta pero aún quedan en mano, la hace igual para terminar la fase
    // (si no, la IA pasaría turno una y otra vez y la partida se queda trabada)
    if (manoIA.length > 0) {
      return { tipo: 'PREGUNTAR', preguntaId: elegirAleatorio(manoIA).id };
    }

    return adivinar(intentoProbable(grid));
  }

  // Dificultad: DIFÍCIL
  const evaluadas = manoIA
    .map((p) => ({
      pregunta: p,
      ganancia: gananciaEsperadaPregunta(grid, pistasObtenidas, p),
    }))
    .sort((a, b) => b.ganancia - a.ganancia);

  const mejorDeMano = evaluadas[0];

  if (mejorDeMano && mejorDeMano.ganancia > 0) {
    return { tipo: 'PREGUNTAR', preguntaId: mejorDeMano.pregunta.id };
  }

  // Si ninguna carta en mano aporta información nueva, intercambia una inútil por la mejor del rival
  if (puedeIntercambiar && preguntasRivalDisponibles.length > 0) {
    const peorDeMano = evaluadas[evaluadas.length - 1]?.pregunta;
    const mejorDelRival = preguntasRivalDisponibles
      .map((p) => ({
        pregunta: p,
        ganancia: gananciaEsperadaPregunta(grid, pistasObtenidas, p),
      }))
      .sort((a, b) => b.ganancia - a.ganancia)[0];

    return {
      tipo: 'INTERCAMBIAR',
      darPreguntaId: peorDeMano?.id ?? -1,
      pedirPreguntaId: mejorDelRival.pregunta.id,
    };
  }

  // Si ninguna pregunta aporta pero aún quedan en mano, usa la primera en vez de quedarse sin jugar
  if (mejorDeMano) {
    return { tipo: 'PREGUNTAR', preguntaId: mejorDeMano.pregunta.id };
  }

  // Último recurso si ya no quedan preguntas ni intercambios posibles
  return adivinar(intentoProbable(grid));
}
