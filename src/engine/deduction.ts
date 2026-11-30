import {
  BEBIDAS,
  COLORES,
  COMIDAS,
  MASCOTAS,
  PAISES,
  Bebida,
  Color,
  Comida,
  Pais,
} from '../data/catalog';
import { Pregunta } from '../data/questions';
import { IntentoGato } from './evaluator';

export type Categoria = 'color' | 'pais' | 'comida' | 'bebida' | 'mascota';
export type NivelDeduccion = 'basico' | 'medio' | 'avanzado';

export const VALORES_CATEGORIA: Record<Categoria, readonly string[]> = {
  color: COLORES,
  pais: PAISES,
  comida: COMIDAS,
  bebida: BEBIDAS,
  mascota: MASCOTAS,
};

export const CATEGORIAS: Categoria[] = ['color', 'pais', 'comida', 'bebida', 'mascota'];

export type CasaPosibilidades = Record<Categoria, Record<string, boolean>>;
export type GridPosibilidades = [
  CasaPosibilidades,
  CasaPosibilidades,
  CasaPosibilidades,
  CasaPosibilidades,
  CasaPosibilidades
];

export interface PistaRegistrada {
  pregunta: Pregunta;
  respuesta: string; // Valor del catálogo o "X"
}

export function crearGridInicial(): GridPosibilidades {
  const crearCasa = (): CasaPosibilidades => ({
    color: Object.fromEntries(COLORES.map((v) => [v, true])),
    pais: Object.fromEntries(PAISES.map((v) => [v, true])),
    comida: Object.fromEntries(COMIDAS.map((v) => [v, true])),
    bebida: Object.fromEntries(BEBIDAS.map((v) => [v, true])),
    mascota: Object.fromEntries(MASCOTAS.map((v) => [v, true])),
  });

  return [crearCasa(), crearCasa(), crearCasa(), crearCasa(), crearCasa()];
}

export function clonarGrid(grid: GridPosibilidades): GridPosibilidades {
  return grid.map((casa) => ({
    color: { ...casa.color },
    pais: { ...casa.pais },
    comida: { ...casa.comida },
    bebida: { ...casa.bebida },
    mascota: { ...casa.mascota },
  })) as GridPosibilidades;
}

function fijarValorUnico(grid: GridPosibilidades, casaIdx: number, cat: Categoria, valor: string): boolean {
  let cambio = false;
  for (const v of VALORES_CATEGORIA[cat]) {
    const debeSer = v === valor;
    if (grid[casaIdx][cat][v] !== debeSer) {
      grid[casaIdx][cat][v] = debeSer;
      cambio = true;
    }
  }
  return cambio;
}

function eliminarValor(grid: GridPosibilidades, casaIdx: number, cat: Categoria, valor: string): boolean {
  if (grid[casaIdx][cat][valor]) {
    grid[casaIdx][cat][valor] = false;
    return true;
  }
  return false;
}

function aplicarRestriccionPista(
  grid: GridPosibilidades,
  pista: PistaRegistrada,
  soloDirectas: boolean
): boolean {
  let cambio = false;
  const { pregunta, respuesta } = pista;
  const { target, offset, ask } = pregunta;

  if (target.type === 'posicion') {
    const targetIdx = target.value - 1 + offset;
    if (targetIdx >= 0 && targetIdx <= 4 && respuesta !== 'X') {
      if (fijarValorUnico(grid, targetIdx, ask, respuesta)) cambio = true;
    }
    return cambio;
  }

  const catT = target.type;
  const valT = target.value;

  // Caso extremo: respuesta "X" fija exactamente la casa 1 (idx 0) o casa 5 (idx 4)
  if (respuesta === 'X') {
    if (offset === -1 && fijarValorUnico(grid, 0, catT, valT)) cambio = true;
    if (offset === 1 && fijarValorUnico(grid, 4, catT, valT)) cambio = true;
    return cambio;
  }

  if (soloDirectas) {
    // Nivel básico: solo propaga si ya conoce con certeza una de las casas
    for (let h = 0; h < 5; h++) {
      const hAsk = h + offset;
      const posiblesT = VALORES_CATEGORIA[catT].filter((v) => grid[h][catT][v]);
      if (posiblesT.length === 1 && posiblesT[0] === valT && hAsk >= 0 && hAsk <= 4) {
        if (fijarValorUnico(grid, hAsk, ask, respuesta)) cambio = true;
      }
    }
    return cambio;
  }

  // Propagación completa (misma casa o vecinos izquierda/derecha)
  if (offset === 1 && eliminarValor(grid, 0, ask, respuesta)) cambio = true;
  if (offset === -1 && eliminarValor(grid, 4, ask, respuesta)) cambio = true;

  for (let h = 0; h < 5; h++) {
    const hAsk = h + offset;
    if (hAsk < 0 || hAsk > 4) {
      if (eliminarValor(grid, h, catT, valT)) cambio = true;
    } else {
      if (!grid[hAsk][ask][respuesta]) {
        if (eliminarValor(grid, h, catT, valT)) cambio = true;
      }
      if (!grid[h][catT][valT]) {
        if (eliminarValor(grid, hAsk, ask, respuesta)) cambio = true;
      }
    }
  }

  return cambio;
}

function propagarUnicidad(grid: GridPosibilidades): boolean {
  let cambio = false;

  for (const cat of CATEGORIAS) {
    const valores = VALORES_CATEGORIA[cat];

    // 1. Si una casa solo tiene 1 valor posible en esta categoría, eliminarlo de las otras 4 casas
    for (let h = 0; h < 5; h++) {
      const posibles = valores.filter((v) => grid[h][cat][v]);
      if (posibles.length === 1) {
        const unico = posibles[0];
        for (let otra = 0; otra < 5; otra++) {
          if (otra !== h && eliminarValor(grid, otra, cat, unico)) {
            cambio = true;
          }
        }
      }
    }

    // 2. Si un valor solo puede estar en 1 casa, fijarlo en esa casa
    for (const val of valores) {
      const casasPosibles = [0, 1, 2, 3, 4].filter((h) => grid[h][cat][val]);
      if (casasPosibles.length === 1) {
        if (fijarValorUnico(grid, casasPosibles[0], cat, val)) {
          cambio = true;
        }
      }
    }
  }

  return cambio;
}

export function hayContradiccion(grid: GridPosibilidades): boolean {
  for (const cat of CATEGORIAS) {
    const valores = VALORES_CATEGORIA[cat];
    for (let h = 0; h < 5; h++) {
      if (valores.every((v) => !grid[h][cat][v])) return true;
    }
    for (const val of valores) {
      if ([0, 1, 2, 3, 4].every((h) => !grid[h][cat][val])) return true;
    }
  }
  return false;
}

function propagarHastaEstabilizar(
  grid: GridPosibilidades,
  pistas: PistaRegistrada[],
  soloDirectas: boolean
): void {
  let iter = 0;
  let cambio = true;

  while (cambio && iter < 60) {
    cambio = false;
    iter++;

    for (const pista of pistas) {
      if (aplicarRestriccionPista(grid, pista, soloDirectas)) cambio = true;
    }
    if (propagarUnicidad(grid)) cambio = true;
  }
}

/**
 * Deduce el estado lógico del tablero rival a partir de las pistas acumuladas.
 */
export function deducirTablero(
  pistas: PistaRegistrada[],
  nivel: NivelDeduccion = 'avanzado'
): GridPosibilidades {
  const grid = crearGridInicial();

  if (nivel === 'basico') {
    propagarHastaEstabilizar(grid, pistas, true);
    return grid;
  }

  propagarHastaEstabilizar(grid, pistas, false);

  if (nivel === 'medio') {
    return grid;
  }

  // Nivel avanzado: Consistencia Singleton (prueba hipótesis y descarta contradicciones)
  let cambioHipotesis = true;
  let ciclos = 0;

  while (cambioHipotesis && ciclos < 10) {
    cambioHipotesis = false;
    ciclos++;

    for (let h = 0; h < 5; h++) {
      for (const cat of CATEGORIAS) {
        const posibles = VALORES_CATEGORIA[cat].filter((v) => grid[h][cat][v]);
        if (posibles.length <= 1) continue;

        for (const candidato of posibles) {
          const copia = clonarGrid(grid);
          fijarValorUnico(copia, h, cat, candidato);
          propagarHastaEstabilizar(copia, pistas, false);

          if (hayContradiccion(copia)) {
            eliminarValor(grid, h, cat, candidato);
            propagarHastaEstabilizar(grid, pistas, false);
            cambioHipotesis = true;
          }
        }
      }
    }
  }

  return grid;
}

export function posiblesRespuestasPregunta(grid: GridPosibilidades, pregunta: Pregunta): string[] {
  const { target, offset, ask } = pregunta;

  if (target.type === 'posicion') {
    const idx = target.value - 1 + offset;
    if (idx < 0 || idx > 4) return ['X'];
    return VALORES_CATEGORIA[ask].filter((v) => grid[idx][ask][v]);
  }

  const respuestas = new Set<string>();
  for (let h = 0; h < 5; h++) {
    if (!grid[h][target.type][target.value]) continue;
    const hAsk = h + offset;
    if (hAsk < 0 || hAsk > 4) {
      respuestas.add('X');
    } else {
      for (const v of VALORES_CATEGORIA[ask]) {
        if (grid[hAsk][ask][v]) respuestas.add(v);
      }
    }
  }

  return Array.from(respuestas);
}

export function contarIncertidumbre(grid: GridPosibilidades): number {
  let total = 0;
  for (let h = 0; h < 5; h++) {
    for (const cat of CATEGORIAS) {
      total += VALORES_CATEGORIA[cat].filter((v) => grid[h][cat][v]).length;
    }
  }
  return total; // Mínimo posible = 25 (todo resuelto), máximo inicial = 125
}

/**
 * Devuelve la solución exacta del Gato si y solo si los 5 datos están 100% deducidos.
 */
export function extraerSolucionGato(grid: GridPosibilidades): IntentoGato | null {
  const casasGato = [0, 1, 2, 3, 4].filter((h) => grid[h].mascota['Gato']);
  if (casasGato.length !== 1) return null;

  const h = casasGato[0];
  const color = COLORES.filter((v) => grid[h].color[v]);
  const pais = PAISES.filter((v) => grid[h].pais[v]);
  const comida = COMIDAS.filter((v) => grid[h].comida[v]);
  const bebida = BEBIDAS.filter((v) => grid[h].bebida[v]);

  if (color.length !== 1 || pais.length !== 1 || comida.length !== 1 || bebida.length !== 1) {
    return null;
  }

  return {
    posicion: (h + 1) as 1 | 2 | 3 | 4 | 5,
    color: color[0] as Color,
    pais: pais[0] as Pais,
    comida: comida[0] as Comida,
    bebida: bebida[0] as Bebida,
  };
}

/* ========================================================================
 * NOTAS MANUALES DEL JUGADOR (para interfaz y sincronización en 2vs2)
 * ======================================================================== */
export type EstadoNota = 'neutral' | 'descartado' | 'confirmado';
export type CasaNotas = Record<Categoria, Record<string, EstadoNota>>;
export type NotasTablero = [CasaNotas, CasaNotas, CasaNotas, CasaNotas, CasaNotas];

export function crearNotasIniciales(): NotasTablero {
  const crearCasa = (): CasaNotas => ({
    color: Object.fromEntries(COLORES.map((v) => [v, 'neutral'])),
    pais: Object.fromEntries(PAISES.map((v) => [v, 'neutral'])),
    comida: Object.fromEntries(COMIDAS.map((v) => [v, 'neutral'])),
    bebida: Object.fromEntries(BEBIDAS.map((v) => [v, 'neutral'])),
    mascota: Object.fromEntries(MASCOTAS.map((v) => [v, 'neutral'])),
  });

  return [crearCasa(), crearCasa(), crearCasa(), crearCasa(), crearCasa()];
}