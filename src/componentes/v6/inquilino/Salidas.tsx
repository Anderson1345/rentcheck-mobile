import { useRouter } from 'expo-router';

import { Boton } from '../Boton';

/** A dónde seguir después de una acción sobre el contrato (v6, pantalla 83). */
export function Salidas({ contratoId }: { contratoId: string }) {
  const router = useRouter();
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
    </>
  );
}
