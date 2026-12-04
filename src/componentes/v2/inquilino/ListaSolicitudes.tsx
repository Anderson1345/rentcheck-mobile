import { TextoV2 } from '@/componentes/v2/TextoV2';
import { Ventana } from '@/componentes/v2/Ventana';
import { Fila } from '@/componentes/v2/Fila';
import { PestanasTexto } from '@/componentes/v2/PestanasTexto';
// Lista de solicitudes de mantenimiento del contrato seleccionado: "Abiertas" (pendientes y en proceso,
// por defecto) y "Resueltas", cada una con su contador. El segmento es solo de la app: el servidor
// devuelve todas, de la más reciente a la más antigua. Crear solo se ofrece con contrato ACTIVO; con
// otro estado se explica por qué, pero la lista sigue a la vista. R4-A: filas en un contenedor con la
// miniatura (si hay foto), la descripción, "Urgencia X · hace N días" y el estado.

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
import { textoSolicitud } from '@/inquilino/miPanel';
import { espaciado } from '@/tema';
import { Aviso } from '@/componentes/Aviso';
import { BotonInquilino as Boton } from '@/componentes/v2/inquilino/BaseInquilino';
import { EsqueletoCarga } from '@/componentes/EsqueletoCarga';
import { ESTADOS_MANTENIMIENTO } from '@/componentes/estados';
import { MiniaturaSolicitud } from '@/componentes/inquilino/BloquesMiPanel';
import { ErrorConReintento } from '@/componentes/inquilino/PortalInquilino';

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

function FilaSolicitud({ solicitud }: { solicitud: SolicitudInquilino }) {
  const router = useRouter();
  const detalle = textoSolicitud(solicitud.urgencia, solicitud.creado_en);
  const estado = ESTADOS_MANTENIMIENTO[solicitud.estado].etiqueta;
  const ventana = solicitud.estado === 'RESUELTO' ? 'pagado' : solicitud.estado === 'EN_PROCESO' ? 'revision' : 'sinReportar';
  return (
    <Fila
      glifo={<MiniaturaSolicitud solicitud={solicitud} />}
      titulo={solicitud.descripcion}
      subtitulo={detalle}
      derecha={<View style={estilos.estado}><Ventana estado={ventana} tamano="lista" /><TextoV2 variante="filaSubtitulo">{estado}</TextoV2></View>}
      accessibilityHint={detalle + '. ' + estado}
      onPress={() => router.push({ pathname: '/solicitud/[id]', params: { id: solicitud.id } })}
    />
  );
}

export function ListaSolicitudes({ contrato }: { contrato: ContratoInquilinoResumen }) {
  const router = useRouter();
  const consulta = useMisSolicitudes(contrato.id);
  useRefrescarAlEnfocar(consulta);
  const [segmento, setSegmento] = useState<SegmentoSolicitudes>('abiertas');
  const motivoSinCrear = textoSinCrear(contrato.estado);

  return (
    <View style={estilos.grupo}>
      {consulta.data === undefined ? (
        consulta.isPending ? (
          <EsqueletoCarga filas={3} />
        ) : (
          <ErrorConReintento error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <ListaConSegmentos
          solicitudes={consulta.data}
          segmento={segmento}
          onSegmento={setSegmento}
        />
      )}
      {puedeCrearSolicitud(contrato.estado) ? (
        <Boton titulo="Nueva solicitud" onPress={() => router.push('/nueva-solicitud')} />
      ) : motivoSinCrear ? <Aviso tono="informacion" mensaje={motivoSinCrear} /> : null}
    </View>
  );
}

function ListaConSegmentos({
  solicitudes,
  segmento,
  onSegmento,
}: {
  solicitudes: SolicitudInquilino[];
  segmento: SegmentoSolicitudes;
  onSegmento: (segmento: SegmentoSolicitudes) => void;
}) {
  const cuenta = contarSegmentos(solicitudes);
  const visibles = filtrarSegmento(solicitudes, segmento);
  return (
    <>
      <PestanasTexto
        pestanas={[
          { clave: "abiertas", etiqueta: "Abiertas · " + cuenta.abiertas },
          { clave: "resueltas", etiqueta: "Cerradas · " + cuenta.resueltas },
        ]}
        activa={segmento}
        onCambio={(clave) => { if (clave === "abiertas" || clave === "resueltas") onSegmento(clave); }}
      />
      {visibles.length === 0 ? (
        <View testID="solicitudes-vacias" style={estilos.vacio}><Ventana estado="libre" tamano="seleccion" /><TextoV2 variante="tituloFila">{VACIO[segmento].titulo}</TextoV2><TextoV2 variante="filaSubtitulo">{VACIO[segmento].mensaje}</TextoV2></View>
      ) : (
        <View>{visibles.map((solicitud) => <FilaSolicitud key={solicitud.id} solicitud={solicitud} />)}</View>
      )}
    </>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: espaciado.md },
  estado: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  vacio: { paddingVertical: 24, gap: 10 },
});
