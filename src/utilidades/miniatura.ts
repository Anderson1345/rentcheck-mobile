// La copia pequeña de una foto de la ficha: es la que se ve en las listas, para gastar menos datos.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';

import type { ArchivoSubida } from '../api/cliente';

/** Lo máximo que recibe el servidor. */
export const TAMANO_MAXIMO_MINIATURA_BYTES = 100 * 1024;
/** De la más nítida a la que menos pesa. */
const INTENTOS = [
  { ancho: 640, calidad: 0.6 },
  { ancho: 480, calidad: 0.5 },
  { ancho: 320, calidad: 0.4 },
] as const;

/** null: no se pudo o no cabe. La foto se sube igual, sin ella. */
export async function hacerMiniatura(foto: ArchivoSubida): Promise<ArchivoSubida | null> {
  try {
    for (const { ancho, calidad } of INTENTOS) {
      const original = await ImageManipulator.manipulate(foto.uri).renderAsync();
      const imagen =
        original.width > ancho
          ? await ImageManipulator.manipulate(original).resize({ width: ancho }).renderAsync()
          : original;
      const { uri } = await imagen.saveAsync({ compress: calidad, format: SaveFormat.JPEG });
      const info = await FileSystem.getInfoAsync(uri);
      if (info.exists && info.size > 0 && info.size <= TAMANO_MAXIMO_MINIATURA_BYTES) {
        return { uri, name: 'miniatura.jpg', type: 'image/jpeg' };
      }
    }
  } catch {
    // Sin miniatura la foto sirve igual.
  }
  return null;
}
