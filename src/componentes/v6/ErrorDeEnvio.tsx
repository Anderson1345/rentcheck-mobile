// Lo que pasó al enviar y, si el error nombra otra cosa, cómo llegar a ella.
import { useRouter } from 'expo-router';

import type { RolDePago } from '../../api/pagos';
import type { useEnvio } from '../../consultas/useEnvio';
import { destinoDeError, textoSegunQuien } from '../../pagos/errorConDestino';
import { Aviso } from '../Aviso';
import { Enlace } from './Acciones';

export function ErrorDeEnvio({
  envio,
  rol,
  contratoId,
}: {
  envio: Pick<ReturnType<typeof useEnvio>, 'error' | 'falla'>;
  rol: RolDePago;
  contratoId: string;
}) {
  const router = useRouter();
  if (!envio.error) return null;
  const salida = destinoDeError(envio.falla, rol, contratoId);
  return (
    <>
      <Aviso mensaje={textoSegunQuien(envio.falla, rol) ?? envio.error} />
      {salida ? (
        <Enlace
          testID="ir-a-lo-del-error"
          titulo={salida.titulo}
          onPress={() => router.push(salida.ruta)}
        />
      ) : null}
    </>
  );
}
