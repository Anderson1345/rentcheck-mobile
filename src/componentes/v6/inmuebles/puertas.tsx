// Lo que se repite en las pantallas de un lugar: las puertas de sus datos y sus arreglos, y lo de menos uso al final.
import { type Href, useRouter } from 'expo-router';
import { View } from 'react-native';

import type { ContratoResumen } from '../../../api/contratos';
import type { UnidadInmueble } from '../../../api/inmuebles';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useFicha } from '../../../consultas/ficha';
import { useSolicitudes } from '../../../consultas/mantenimiento';
import { useSegunPanel } from '../../../consultas/panel';
import { esFicha, respuestasQueFaltan, textoFaltan } from '../../../ficha/reglas';
import { unidadPorCompletar } from '../../../inmuebles/etiquetas';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Enlace } from '../Acciones';
import { Fila } from '../Listas';
import type { DatosPuerta } from '../Puertas';
import { VerMas } from '../VerMas';

export type PantallaDeUnidad = 'editar' | 'ficha' | 'fotos' | 'historia' | 'lugar' | 'precio' | 'servicios';

export const rutaUnidad = (inmuebleId: string, unidadId: string, pantalla?: PantallaDeUnidad): Href =>
  ({
    pathname: `/inmueble/[id]/unidad/[unidadId]${pantalla ? `/${pantalla}` : ''}`,
    params: { id: inmuebleId, unidadId },
  }) as unknown as Href;

/**
 * Los arreglos de esta unidad. Si no cargan, la puerta queda sin dato y la lista lo dice. `soloUrgentes`: a la pantalla solo
 * le importa si alguno es urgente.
 */
export function usePuertaArreglos(
  unidadId: string,
  soloUrgentes = false,
): { puerta: DatosPuerta; hay: boolean } {
  const router = useRouter();
  const hayPorMirar = useSegunPanel(({ solicitudes_abiertas: s }) => (soloUrgentes ? s.urgentes : s.total) > 0);
  const consulta = useSolicitudes({ unidadId }, hayPorMirar);
  useRefrescarAlEnfocar(consulta);
  // Con cero en el Panel no se piden: los que hayan quedado guardados ya se resolvieron.
  const abiertos = (hayPorMirar ? (consulta.data ?? []) : []).filter((a) => a.unidad_id === unidadId && a.estado !== 'RESUELTO');
  const urgente = abiertos.some((a) => a.urgencia === 'ALTO');
  return {
    hay: abiertos.length > 0,
    puerta: {
      clave: 'arreglos',
      titulo: 'Arreglos',
      dibujo: 'herramientas',
      ...(urgente ? { dato: 'Urgente', tono: 'rojo' as const } : {}),
      onPress: () => router.push({ pathname: '/mantenimiento', params: { unidadId } }),
    },
  };
}

/**
 * Fotos y Datos, con cuántas respuestas faltan. `yaSeSabe`: lo que dijo el anuncio, que trae lo mismo y ahorra pedir la
 * ficha; null, todavía viene en camino.
 */
export function usePuertasDelLugar(
  inmuebleId: string,
  unidad: UnidadInmueble,
  yaSeSabe?: number | null,
): readonly [DatosPuerta, DatosPuerta] {
  const router = useRouter();
  const consulta = useFicha(inmuebleId, unidad.id, yaSeSabe === undefined);
  useRefrescarAlEnfocar(consulta);
  const faltan = yaSeSabe ?? (esFicha(consulta.data) ? respuestasQueFaltan(consulta.data.faltan) : null);
  const falta = faltan === null ? (unidadPorCompletar(unidad) ? 'Faltan datos' : null) : faltan > 0 ? textoFaltan(faltan) : null;
  return [
    {
      clave: 'fotos',
      titulo: 'Fotos',
      dibujo: 'camara',
      onPress: () => router.push(rutaUnidad(inmuebleId, unidad.id, 'fotos')),
    },
    {
      clave: 'datos',
      titulo: 'Datos',
      dibujo: 'regla',
      ...(falta ? { dato: falta, tono: 'azul' as const } : {}),
      onPress: () => router.push(rutaUnidad(inmuebleId, unidad.id, 'editar')),
    },
  ];
}

/** En un inmueble de una sola unidad, lo del inmueble se alcanza desde aquí. */
export function DelInmueble({ inmuebleId }: { inmuebleId: string }) {
  const router = useRouter();
  const params = { id: inmuebleId };
  return (
    <View testID="el-inmueble">
      <Enlace
        titulo="Datos del inmueble"
        onPress={() => router.push({ pathname: '/inmueble/[id]/editar', params })}
      />
      <Enlace
        titulo="Agregar otra unidad"
        onPress={() => router.push({ pathname: '/inmueble/[id]/unidad/nueva', params })}
      />
    </View>
  );
}

/** Quién la tuvo antes: cada uno abre su contrato. */
export function ContratosAnteriores({ contratos }: { contratos: readonly ContratoResumen[] }) {
  const router = useRouter();
  if (contratos.length === 0) return null;
  return (
    <VerMas testID="contratos-anteriores" titulo="Contratos anteriores">
      <View>
        {contratos.map((contrato) => {
          const debiendo = contrato.estado !== 'CANCELADO' && contrato.estado_pago === 'EN_MORA';
          return (
            <Fila
              key={contrato.id}
              dibujo="carpeta"
              titulo={contrato.inquilino.nombre}
              detalle={
                contrato.estado === 'CANCELADO'
                  ? 'El contrato se canceló'
                  : debiendo
                    ? 'Quedó debiendo'
                    : `Desde el ${formatearFechaLarga(contrato.fecha_inicio)}`
              }
              tono={debiendo ? 'rojo' : 'apoyo'}
              onPress={() => router.push({ pathname: '/contrato/[id]', params: { id: contrato.id } })}
            />
          );
        })}
      </View>
    </VerMas>
  );
}
