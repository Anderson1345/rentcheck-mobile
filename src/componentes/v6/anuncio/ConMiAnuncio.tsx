// Un anuncio propio por su id. El servidor no tiene una ruta para uno solo: se busca en la lista, que también trae los
// cerrados. Cada pantalla de «mi anuncio» pone aquí su título mientras carga.
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import type { AnuncioPropio } from '../../../api/anuncios';
import { useMisAnuncios } from '../../../consultas/anuncios';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { RUTA_MIS_ANUNCIOS } from '../../../portal/rutas';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { Pantalla } from '../Pantalla';
import { ConPortal } from '../portal/ConPortal';

interface Props {
  titulo: string;
  children: (
    anuncio: AnuncioPropio,
    lista: ReturnType<typeof useMisAnuncios> & { data: AnuncioPropio[] },
  ) => ReactNode;
}

export function ConMiAnuncio(props: Props) {
  return (
    <ConPortal>
      <Carga {...props} />
    </ConPortal>
  );
}

function Carga({ titulo, children }: Props) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const consulta = useMisAnuncios();
  const volver = useVolver('/inmuebles');
  useRefrescarAlEnfocar(consulta);
  const { data } = consulta;
  const anuncio = Array.isArray(data) ? data.find((a) => a.id === id) : undefined;
  if (anuncio) return <>{children(anuncio, consulta as Parameters<Props['children']>[1])}</>;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo={titulo} onVolver={volver} />}>
      {consulta.isPending ? (
        <Esqueleto filas={4} />
      ) : data ? (
        <>
          <EstadoVacio
            dibujo="letrero"
            titulo="No encontramos ese anuncio"
            detalle="Puede ser de otra cuenta."
          />
          <Boton
            variante="secundario"
            titulo="Ver mis anuncios"
            onPress={() => router.replace(RUTA_MIS_ANUNCIOS)}
          />
        </>
      ) : (
        <ErrorConReintento que="tu anuncio" error={consulta.error} onReintentar={() => void consulta.refetch()} />
      )}
    </Pantalla>
  );
}

