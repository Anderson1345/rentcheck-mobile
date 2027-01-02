import { useRouter } from 'expo-router';

import type { useGuardar } from '../../../consultas/guardados';
import { RUTA_GUARDADOS } from '../../../portal/rutas';
import { Aviso } from '../../Aviso';
import { Enlace } from '../Acciones';
import { Grupo } from '../Pantalla';

/** Por qué no quedó guardado. Si ya no caben más, lleva a quitar alguno. */
export function NoSeGuardo({ error, lleno }: Pick<ReturnType<typeof useGuardar>, 'error' | 'lleno'>) {
  const router = useRouter();
  if (!error) return null;
  return (
    <Grupo>
      <Aviso mensaje={error} />
      {lleno ? <Enlace alInicio titulo="Ver tus guardados" onPress={() => router.push(RUTA_GUARDADOS)} /> : null}
    </Grupo>
  );
}
