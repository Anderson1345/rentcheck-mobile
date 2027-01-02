import { useRouter } from 'expo-router';

import { usePortalActivo } from '../../../consultas/capacidades';
import { RUTA_PESTANA_BUSCAR } from '../../../portal/rutas';
import { Enlace } from '../Acciones';
import { Boton } from '../Boton';

/** A dónde seguir después de avisar que se va o de aceptar terminar antes (v6, pantalla 83). */
export function Salidas({ contratoId }: { contratoId: string }) {
  const router = useRouter();
  const portal = usePortalActivo();
  return (
    <>
      <Boton titulo="Volver al inicio" onPress={() => router.dismissTo('/mi-panel')} />
      <Boton
        variante="secundario"
        titulo="Ver mi contrato"
        onPress={() =>
          router.dismissTo({ pathname: '/mi-contrato/[id]', params: { id: contratoId } })
        }
      />
      {portal ? <Enlace titulo="Buscar otro lugar" onPress={() => router.dismissTo(RUTA_PESTANA_BUSCAR)} /> : null}
    </>
  );
}
