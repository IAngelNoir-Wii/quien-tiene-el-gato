// src/data/imagenes.ts
//
// Carga automática de todos los PNG de la carpeta de imágenes.
// Estructura esperada (ajusta la ruta del glob si tu carpeta está en otro lugar):
//   src/assets/imagenes/pais/Canadá.png
//   src/assets/imagenes/bebida/Café.png
//   src/assets/imagenes/comida/Sushi.png
//   src/assets/imagenes/casas/blanco.png  (+ Rojo.png, Azul.png, ...)
//   src/assets/imagenes/mascota/Gato.png

export type CategoriaImagen = 'color' | 'pais' | 'comida' | 'bebida' | 'mascota';

const archivos = import.meta.glob('../assets/imagenes/**/*.png', {
  eager: true,
  query: '?url',
  import: 'default',
}) as Record<string, string>;

// "Té verde", "te_verde" y "TE VERDE" -> "teverde" (sin tildes, espacios ni mayúsculas)
export function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

// Nombre de carpeta (normalizado) -> categoría del juego
const CARPETA_A_CATEGORIA: Record<string, CategoriaImagen> = {
  pais: 'pais',
  paises: 'pais',
  bebida: 'bebida',
  bebidas: 'bebida',
  comida: 'comida',
  comidas: 'comida',
  casas: 'color',
  casa: 'color',
  mascota: 'mascota',
  mascotas: 'mascota',
};

const indice: Record<CategoriaImagen, Record<string, string>> = {
  color: {},
  pais: {},
  comida: {},
  bebida: {},
  mascota: {},
};

for (const [ruta, url] of Object.entries(archivos)) {
  const partes = ruta.split('/');
  const archivo = (partes.pop() ?? '').replace(/\.png$/i, '');
  const carpeta = partes.pop() ?? '';
  const categoria = CARPETA_A_CATEGORIA[normalizar(carpeta)];
  if (categoria) indice[categoria][normalizar(archivo)] = url;
}

if (import.meta.env.DEV && Object.keys(archivos).length === 0) {
  console.warn('[imagenes] No se encontró ningún PNG en src/assets/imagenes. Revisa la ruta del glob.');
}

export function imagenDe(categoria: CategoriaImagen, valor: string): string | undefined {
  const url = indice[categoria][normalizar(valor)];
  if (!url && import.meta.env.DEV) {
    console.warn(`[imagenes] Falta el asset de ${categoria}: "${valor}"`);
  }
  return url;
}

export const CASA_BLANCA: string | undefined = indice.color['blanco'];
