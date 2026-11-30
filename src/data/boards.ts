import { BEBIDAS, COLORES, COMIDAS, MASCOTAS, PAISES, Carton, Casa } from './catalog';

type Perm = [number, number, number, number, number];

// 25 permutaciones únicas agrupadas por la posición del índice 0 (Gato) en casas 1..5
const PERMS: Perm[][] = [
  // Grupo 0 (índice 0 en Casa 1)
  [[0, 1, 2, 3, 4], [0, 2, 4, 1, 3], [0, 3, 1, 4, 2], [0, 4, 3, 2, 1], [0, 1, 4, 2, 3]],
  // Grupo 1 (índice 0 en Casa 2)
  [[1, 0, 2, 4, 3], [2, 0, 4, 3, 1], [3, 0, 1, 2, 4], [4, 0, 3, 1, 2], [1, 0, 3, 2, 4]],
  // Grupo 2 (índice 0 en Casa 3)
  [[1, 3, 0, 4, 2], [2, 4, 0, 1, 3], [3, 1, 0, 2, 4], [4, 2, 0, 3, 1], [2, 3, 0, 4, 1]],
  // Grupo 3 (índice 0 en Casa 4)
  [[1, 4, 2, 0, 3], [2, 1, 4, 0, 3], [3, 4, 1, 0, 2], [4, 3, 2, 0, 1], [2, 3, 4, 0, 1]],
  // Grupo 4 (índice 0 en Casa 5)
  [[1, 2, 3, 4, 0], [2, 4, 1, 3, 0], [3, 1, 4, 2, 0], [4, 3, 2, 1, 0], [3, 4, 2, 1, 0]],
];

export const CARTONES: Carton[] = Array.from({ length: 25 }, (_, i) => {
  const g = Math.floor(i / 5);
  const r = i % 5;

  const pMascota = PERMS[g][r];
  const pColor = PERMS[(g + r + 1) % 5][(2 * r + 2) % 5];
  const pPais = PERMS[(g + 2 * r + 2) % 5][(3 * r + 1) % 5];
  const pComida = PERMS[(g + 3 * r + 3) % 5][(4 * r + 1) % 5];
  const pBebida = PERMS[(g + 4 * r + 4) % 5][(r + 2) % 5];

  const casas = [0, 1, 2, 3, 4].map((idx): Casa => ({
    posicion: (idx + 1) as 1 | 2 | 3 | 4 | 5,
    color: COLORES[pColor[idx]],
    pais: PAISES[pPais[idx]],
    comida: COMIDAS[pComida[idx]],
    bebida: BEBIDAS[pBebida[idx]],
    mascota: MASCOTAS[pMascota[idx]],
  })) as [Casa, Casa, Casa, Casa, Casa];

  return {
    id: `C${String(i + 1).padStart(2, '0')}`,
    casas,
  };
});