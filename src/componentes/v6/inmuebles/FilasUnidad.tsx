// Las filas que se repiten en una unidad: sus arreglos, y el inmueble cuando es de una sola unidad.
import { type Href, useRouter } from 'expo-router';

import { esFallaDeConexion } from '../../../api/cliente';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useSolicitudes } from '../../../consultas/mantenimiento';
import { textoArreglosAbiertos } from '../../../mantenimiento/presentacion';
import { Fila } from '../Listas';
import { Grupo } from '../Pantalla';
import { Seccion } from '../Textos';

/** Un solo arreglo abierto se abre de una; con varios, la lista de esta unidad. */
export function FilaArreglos({ unidadId }: { unidadId: string }) {
  const router = useRouter();
  const consulta = useSolicitudes({ unidadId });
  useRefrescarAlEnfocar(consulta);
  if (consulta.data === undefined && consulta.isError) {
    return (
      <Fila
        testID="arreglos-unidad"
        dibujo="herramientas"
        titulo="Arreglos"
        detalle={
          esFallaDeConexion(consulta.error)
            ? 'Falta por cargar.'
            : 'No cargaron. Toca para reintentar.'
        }
        accessibilityLabel="Reintentar arreglos"
        onPress={() => void consulta.refetch()}
      />
    );
  }
  const abiertos = consulta.data?.filter(
    (a) => a.unidad_id === unidadId && a.estado !== 'RESUELTO',
  );
  const { texto, urgente } = textoArreglosAbiertos(abiertos ?? []);
  const destino: Href =
    abiertos?.length === 1
      ? { pathname: '/mantenimiento/[id]', params: { id: abiertos[0].id } }
      : { pathname: '/mantenimiento', params: { unidadId } };
  return (
    <Fila
      testID="arreglos-unidad"
      dibujo="herramientas"
      titulo="Arreglos"
      detalle={abiertos ? texto : undefined}
      tono={urgente ? 'rojo' : 'apoyo'}
      onPress={() => router.push(destino)}
    />
  );
}

/** En un inmueble de una sola unidad, lo del inmueble se alcanza desde aquí. */
export function ElInmueble({ inmuebleId, direccion }: { inmuebleId: string; direccion: string }) {
  const router = useRouter();
  const params = { id: inmuebleId };
  return (
    <Grupo testID="el-inmueble">
      <Seccion>El inmueble</Seccion>
      <Fila
        dibujo="edificio"
        titulo="Datos del inmueble"
        detalle={direccion}
        onPress={() => router.push({ pathname: '/inmueble/[id]/editar', params })}
      />
      <Fila
        dibujo="llave"
        titulo="Agregar otra unidad"
        detalle="Si aquí arriendas algo más"
        onPress={() => router.push({ pathname: '/inmueble/[id]/unidad/nueva', params })}
      />
    </Grupo>
  );
}
