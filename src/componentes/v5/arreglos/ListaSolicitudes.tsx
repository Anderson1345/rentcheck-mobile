import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { ContratoInquilinoResumen } from '@/api/inquilino';
import type { SolicitudInquilino } from '@/api/mantenimiento';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useMisSolicitudes } from '@/consultas/mantenimiento';
import {
  contarSegmentos,
  filtrarSegmento,
  puedeCrearSolicitud,
  type SegmentoSolicitudes,
  textoSinCrear,
} from '@/mantenimiento/reglas';
import { espaciado } from '@/tema';
import { Aviso } from '@/componentes/Aviso';
import { Boton } from '../Boton';
import { Segmento } from '../Segmento';
import { EstadoVacio } from '../EstadoVacio';
import { FilaArreglo } from './FilaArreglo';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { ErrorConReintento } from '@/componentes/v5/ErrorConReintento';

const VACIO: Record<SegmentoSolicitudes, { titulo: string; mensaje: string }> = {
  abiertas: {
    titulo: 'No tienes solicitudes abiertas',
    mensaje: 'Cuando algo de tu vivienda necesite arreglo, pídelo aquí y sigue cómo avanza.',
  },
  resueltas: {
    titulo: 'No tienes solicitudes resueltas',
    mensaje: 'Aquí verás las que tu arrendador marque como resueltas.',
  },
};

export function ListaSolicitudes({ contrato }: { contrato: ContratoInquilinoResumen }) {
  const router = useRouter();
  const consulta = useMisSolicitudes(contrato.id);
  useRefrescarAlEnfocar(consulta);
  const [segmento, setSegmento] = useState<SegmentoSolicitudes>('abiertas');
  const motivoSinCrear = textoSinCrear(contrato.estado);

  return (
    <View style={estilos.grupo}>
      {puedeCrearSolicitud(contrato.estado) ? (
        <Boton
          variante="ambar"
          titulo="Nueva solicitud"
          onPress={() => router.push('/nueva-solicitud')}
        />
      ) : motivoSinCrear ? (
        <Aviso tono="informacion" mensaje={motivoSinCrear} />
      ) : null}
      {consulta.data === undefined ? (
        consulta.isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <ErrorConReintento error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <ListaConSegmentos
          solicitudes={consulta.data}
          unidad={contrato.unidad.nombre}
          segmento={segmento}
          onSegmento={setSegmento}
        />
      )}
    </View>
  );
}

function ListaConSegmentos({
  solicitudes,
  unidad,
  segmento,
  onSegmento,
}: {
  unidad: string;
  solicitudes: SolicitudInquilino[];
  segmento: SegmentoSolicitudes;
  onSegmento: (segmento: SegmentoSolicitudes) => void;
}) {
  const router = useRouter();
  const cuenta = contarSegmentos(solicitudes);
  const visibles = filtrarSegmento(solicitudes, segmento);
  return (
    <>
      <Segmento
        accessibilityLabel="Estado de la solicitud"
        opciones={[
          { clave: 'abiertas', etiqueta: 'Abiertas · ' + cuenta.abiertas },
          { clave: 'resueltas', etiqueta: 'Cerradas · ' + cuenta.resueltas },
        ]}
        activa={segmento}
        onCambiar={onSegmento}
      />
      {visibles.length === 0 ? (
        <EstadoVacio
          testID="solicitudes-vacias"
          titulo={VACIO[segmento].titulo}
          detalle={VACIO[segmento].mensaje}
        />
      ) : (
        <View>
          {visibles.map((solicitud, indice) => (
            <FilaArreglo
              key={solicitud.id}
              solicitud={solicitud}
              numero={indice + 1}
              contexto={unidad}
              onPress={() =>
                router.push({ pathname: '/solicitud/[id]', params: { id: solicitud.id } })
              }
            />
          ))}
        </View>
      )}
    </>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espaciado.md },
});
