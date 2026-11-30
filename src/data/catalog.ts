export const COLORES = ['Rojo', 'Azul', 'Naranja', 'Violeta', 'Verde'] as const;
export const PAISES = ['Colombia', 'Japón', 'Francia', 'Canadá', 'Brasil'] as const;
export const COMIDAS = ['Empanada', 'Sushi', 'Croissant', 'Pancakes', 'Churrasco'] as const;
export const BEBIDAS = ['Café', 'Té verde', 'Chocolate caliente', 'Malteada', 'Limonada'] as const;
export const MASCOTAS = ['Gato', 'Perro', 'Pez', 'Loro', 'Tortuga'] as const;

export type Color = (typeof COLORES)[number];
export type Pais = (typeof PAISES)[number];
export type Comida = (typeof COMIDAS)[number];
export type Bebida = (typeof BEBIDAS)[number];
export type Mascota = (typeof MASCOTAS)[number];

export interface Casa {
  posicion: 1 | 2 | 3 | 4 | 5;
  color: Color;
  pais: Pais;
  comida: Comida;
  bebida: Bebida;
  mascota: Mascota;
}

export interface Carton {
  id: string; // "C01" .. "C25"
  casas: [Casa, Casa, Casa, Casa, Casa];
}