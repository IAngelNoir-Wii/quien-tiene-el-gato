import { Bebida, Color, Comida, Mascota, Pais } from './catalog';

export type AtributoConsultable = 'color' | 'pais' | 'comida' | 'bebida';

export type CriterioBusqueda =
  | { type: 'color'; value: Color }
  | { type: 'pais'; value: Pais }
  | { type: 'comida'; value: Comida }
  | { type: 'bebida'; value: Bebida }
  | { type: 'mascota'; value: Mascota }
  | { type: 'posicion'; value: 1 | 2 | 3 | 4 | 5 };

export interface Pregunta {
  id: number;
  texto: string;
  target: CriterioBusqueda;
  offset: -1 | 0 | 1; // -1: izquierda, 0: misma casa, 1: derecha
  ask: AtributoConsultable;
}

export const PREGUNTAS: Pregunta[] = [
  { id: 1, texto: '¿De qué color es la casa del japonés?', target: { type: 'pais', value: 'Japón' }, offset: 0, ask: 'color' },
  { id: 2, texto: '¿De qué color es la casa que está a la izquierda de quien bebe malteada?', target: { type: 'bebida', value: 'Malteada' }, offset: -1, ask: 'color' },
  { id: 3, texto: '¿De qué color es la casa que está a la derecha de quien come empanada?', target: { type: 'comida', value: 'Empanada' }, offset: 1, ask: 'color' },
  { id: 4, texto: '¿Qué bebe la persona que vive a la derecha de la casa roja?', target: { type: 'color', value: 'Rojo' }, offset: 1, ask: 'bebida' },
  { id: 5, texto: '¿Qué come la persona que está a la derecha de quien toma café?', target: { type: 'bebida', value: 'Café' }, offset: 1, ask: 'comida' },
  { id: 6, texto: '¿Qué come la persona que está a la izquierda de la casa violeta?', target: { type: 'color', value: 'Violeta' }, offset: -1, ask: 'comida' },
  { id: 7, texto: '¿Qué bebe la persona de la casa azul?', target: { type: 'color', value: 'Azul' }, offset: 0, ask: 'bebida' },
  { id: 8, texto: '¿De qué color es la casa que está a la derecha de quien tiene un perro?', target: { type: 'mascota', value: 'Perro' }, offset: 1, ask: 'color' },
  { id: 9, texto: '¿Qué bebe la persona que está a la derecha de quien come sushi?', target: { type: 'comida', value: 'Sushi' }, offset: 1, ask: 'bebida' },
  { id: 10, texto: '¿Qué bebe la persona que está a la izquierda de quien come churrasco?', target: { type: 'comida', value: 'Churrasco' }, offset: -1, ask: 'bebida' },
  { id: 11, texto: '¿De qué color es la casa de la persona que bebe malteada?', target: { type: 'bebida', value: 'Malteada' }, offset: 0, ask: 'color' },
  { id: 12, texto: '¿Qué come la persona que está a la derecha de quien tiene un loro?', target: { type: 'mascota', value: 'Loro' }, offset: 1, ask: 'comida' },
  { id: 13, texto: '¿De qué color es la casa de la persona que come churrasco?', target: { type: 'comida', value: 'Churrasco' }, offset: 0, ask: 'color' },
  { id: 14, texto: '¿De qué país es el vecino que está a la derecha de quien tiene un pez?', target: { type: 'mascota', value: 'Pez' }, offset: 1, ask: 'pais' },
  { id: 15, texto: '¿Qué come la persona que está a la derecha de la casa verde?', target: { type: 'color', value: 'Verde' }, offset: 1, ask: 'comida' },
  { id: 16, texto: '¿De qué país es la persona que tiene un perro?', target: { type: 'mascota', value: 'Perro' }, offset: 0, ask: 'pais' },
  { id: 17, texto: '¿De qué país es el vecino que está a la izquierda de quien tiene un loro?', target: { type: 'mascota', value: 'Loro' }, offset: -1, ask: 'pais' },
  { id: 18, texto: '¿De qué país es la persona que bebe limonada?', target: { type: 'bebida', value: 'Limonada' }, offset: 0, ask: 'pais' },
  { id: 19, texto: '¿Qué come la persona que tiene una tortuga?', target: { type: 'mascota', value: 'Tortuga' }, offset: 0, ask: 'comida' },
  { id: 20, texto: '¿Qué come la persona que está a la derecha del brasileño?', target: { type: 'pais', value: 'Brasil' }, offset: 1, ask: 'comida' },
  { id: 21, texto: '¿De qué color es la casa de la persona que tiene un pez?', target: { type: 'mascota', value: 'Pez' }, offset: 0, ask: 'color' },
  { id: 22, texto: '¿De qué país es el vecino que está a la izquierda de quien bebe chocolate caliente?', target: { type: 'bebida', value: 'Chocolate caliente' }, offset: -1, ask: 'pais' },
  { id: 23, texto: '¿Qué bebe la persona de la casa número 5?', target: { type: 'posicion', value: 5 }, offset: 0, ask: 'bebida' },
  { id: 24, texto: '¿De qué país es la persona que vive a la izquierda de la casa azul?', target: { type: 'color', value: 'Azul' }, offset: -1, ask: 'pais' },
  { id: 25, texto: '¿De qué país es la persona de la casa del centro (casa 3)?', target: { type: 'posicion', value: 3 }, offset: 0, ask: 'pais' },
  { id: 26, texto: '¿De qué país es la persona que está a la derecha de quien come empanada?', target: { type: 'comida', value: 'Empanada' }, offset: 1, ask: 'pais' },
  { id: 27, texto: '¿Qué come la persona de la casa del centro (casa 3)?', target: { type: 'posicion', value: 3 }, offset: 0, ask: 'comida' },
  { id: 28, texto: '¿Qué come la persona que bebe té verde?', target: { type: 'bebida', value: 'Té verde' }, offset: 0, ask: 'comida' },
  { id: 29, texto: '¿De qué país es el vecino que está a la derecha de la casa roja?', target: { type: 'color', value: 'Rojo' }, offset: 1, ask: 'pais' },
  { id: 30, texto: '¿De qué color es la casa del centro (casa 3)?', target: { type: 'posicion', value: 3 }, offset: 0, ask: 'color' },
  { id: 31, texto: '¿De qué país es la persona que come pancakes?', target: { type: 'comida', value: 'Pancakes' }, offset: 0, ask: 'pais' },
  { id: 32, texto: '¿Qué bebe la persona de la casa número 1?', target: { type: 'posicion', value: 1 }, offset: 0, ask: 'bebida' },
  { id: 33, texto: '¿De qué país es la persona de la casa verde?', target: { type: 'color', value: 'Verde' }, offset: 0, ask: 'pais' },
  { id: 34, texto: '¿De qué color es la casa que está a la derecha del canadiense?', target: { type: 'pais', value: 'Canadá' }, offset: 1, ask: 'color' },
  { id: 35, texto: '¿Qué bebe la persona que está a la izquierda de quien tiene una tortuga?', target: { type: 'mascota', value: 'Tortuga' }, offset: -1, ask: 'bebida' },
  { id: 36, texto: '¿Qué come el colombiano?', target: { type: 'pais', value: 'Colombia' }, offset: 0, ask: 'comida' },
  { id: 37, texto: '¿Qué bebe el francés?', target: { type: 'pais', value: 'Francia' }, offset: 0, ask: 'bebida' },
  { id: 38, texto: '¿Qué come la persona que está a la derecha de quien tiene una tortuga?', target: { type: 'mascota', value: 'Tortuga' }, offset: 1, ask: 'comida' },
  { id: 39, texto: '¿Qué bebe la persona que come croissant?', target: { type: 'comida', value: 'Croissant' }, offset: 0, ask: 'bebida' },
  { id: 40, texto: '¿De qué color es la casa de la persona que tiene un loro?', target: { type: 'mascota', value: 'Loro' }, offset: 0, ask: 'color' },
];