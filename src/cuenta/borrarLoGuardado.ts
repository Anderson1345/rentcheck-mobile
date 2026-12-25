// Al cerrar la cuenta no queda en el celular nada de esa persona. La sesión la borra quien la cierra (controlador).
import { Image } from 'expo-image';
import * as FileSystem from 'expo-file-system/legacy';

import { borrarRecordatorios } from '../cobro/registro';
import { borrarBorrador } from '../contratos/borrador';
import { borrarBorradorExistente } from '../existente/borrador';
import { olvidarLectorIa } from '../preferencias/lectorIa';
import { anotarPoliticaAceptada } from './politicaAceptada';

/** Donde la cámara, la galería y el compresor dejan sus copias. */
const CARPETAS = ['ImageManipulator', 'ImagePicker', 'DocumentPicker', 'Camera'];

export async function borrarLoGuardado(): Promise<void> {
  anotarPoliticaAceptada('', null);
  await Promise.allSettled([
    borrarBorrador(),
    borrarBorradorExistente(),
    borrarRecordatorios(),
    olvidarLectorIa(),
    Image.clearDiskCache(),
    Image.clearMemoryCache(),
    ...CARPETAS.map((carpeta) =>
      FileSystem.deleteAsync(`${FileSystem.cacheDirectory}${carpeta}`, { idempotent: true }),
    ),
  ]);
}
