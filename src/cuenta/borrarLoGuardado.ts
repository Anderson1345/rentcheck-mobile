// Al cerrar la cuenta no queda en el celular nada de esa persona. La sesión la borra quien la cierra (controlador).
import { Image } from 'expo-image';
import * as FileSystem from 'expo-file-system/legacy';

import { borrarRecordatorios } from '../cobro/registro';
import { borrarBorrador } from '../contratos/borrador';
import { borrarCasillas } from '../conversacion/casillas';
import { borrarNotas } from '../entrega/notas';
import { borrarBorradorExistente } from '../existente/borrador';
import { elegirArriendoPropio } from '../miArriendo/elegido';
import { olvidarBusqueda } from '../portal/busqueda';
import { olvidarLectorIa } from '../preferencias/lectorIa';

/** Donde la cámara, la galería y el compresor dejan sus copias. */
const CARPETAS = ['ImageManipulator', 'ImagePicker', 'DocumentPicker', 'Camera'];

/** Al cerrar la sesión: lo que quedó a medio escribir. */
export async function borrarAlCerrarSesion(): Promise<void> {
  elegirArriendoPropio(null);
  await Promise.all([borrarBorrador(), borrarBorradorExistente(), borrarNotas(), borrarCasillas()]);
}

export async function borrarLoGuardado(): Promise<void> {
  await Promise.allSettled([
    borrarBorrador(),
    borrarBorradorExistente(),
    borrarNotas(),
    borrarCasillas(),
    borrarRecordatorios(),
    olvidarLectorIa(),
    olvidarBusqueda(),
    Image.clearDiskCache(),
    Image.clearMemoryCache(),
    ...CARPETAS.map((carpeta) =>
      FileSystem.deleteAsync(`${FileSystem.cacheDirectory}${carpeta}`, { idempotent: true }),
    ),
  ]);
}
