import { useLocalSearchParams, useRouter } from 'expo-router';

import type { ContratoInquilinoDetalle } from '@/api/inquilino';
import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { EnCursoInquilino } from '@/componentes/inquilino/AccionesInquilino';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { Plazo } from '@/componentes/v6/contratos/Plazo';
import { nombreOArrendador } from '@/componentes/v6/inquilino/formato';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo, Cuerpo } from '@/componentes/v6/Textos';
import { useIaActiva } from '@/consultas/capacidades';
import { useDetalleInquilino } from '@/consultas/inquilino';
import { accionesInquilino } from '@/contratos/acciones';
import { vaHasta } from '@/contratos/presentacion';
import { conMayuscula, primerNombre } from '@/pagos/presentacion';
import { formatearFechaLarga, hoyBogota } from '@/utilidades/fechas';

// «Me quiero ir» (v6, pantalla 80): avisar que no se renueva o pedir irse antes. Solo sale lo que el servidor permite
// hoy (puede_dar) y, si ya hay algo en curso, cómo va.
export default function MeQuieroIr() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato
      id={id}
      titulo="¿Cuándo te quieres ir?"
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado />}
    >
      {(contrato) => <Opciones contrato={contrato} />}
    </CargaContrato>
  );
}

function Opciones({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  const router = useRouter();
  const volver = useVolver('/mi-panel');
  const iaActiva = useIaActiva();
  const params = { id: c.contratoId };
  const { darAviso, solicitarTerminacion } = accionesInquilino(c);
  const arrendador = nombreOArrendador(
    c.arrendador ? primerNombre(c.arrendador.nombre) : undefined,
  );
  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="durazno"
          titulo="¿Cuándo te quieres ir?"
          bajada={`Tu contrato va hasta el ${formatearFechaLarga(vaHasta(c))}`}
          dibujo="caja"
          onVolver={volver}
        />
      }
    >
      <EnCursoInquilino contrato={c} />
      {c.estado === 'ACTIVO' ? (
        <Plazo
          inicio={c.fecha_inicio}
          fin={vaHasta(c)}
          hoy={hoyBogota()}
          quienAlarga={arrendador}
        />
      ) : null}
      {darAviso || solicitarTerminacion ? (
        <Grupo testID="opciones-irme">
          {darAviso ? (
            <Fila
              dibujo="calendario"
              titulo="Cuando se acabe"
              detalle="Avisas que no renuevas"
              onPress={() => router.push({ pathname: '/mi-contrato/[id]/aviso', params })}
            />
          ) : null}
          {solicitarTerminacion ? (
            <Fila
              dibujo="sobre"
              titulo="Antes de esa fecha"
              detalle={`${conMayuscula(arrendador)} debe aceptar`}
              onPress={() => router.push({ pathname: '/mi-contrato/[id]/terminacion', params })}
            />
          ) : null}
        </Grupo>
      ) : (
        <Cuerpo>Por ahora no puedes avisar ni pedirlo desde aquí. Habla con tu arrendador.</Cuerpo>
      )}
      {darAviso && c.terminacion_anticipada.estado !== 'CONFIRMADA' ? (
        <Apoyo>Si no avisas, se renueva solo por el mismo tiempo que tenía.</Apoyo>
      ) : null}
      {iaActiva ? (
        <Fila
          dibujo="chat"
          titulo="¿Con cuánto tiempo aviso?"
          detalle="Pregúntale al asistente"
          onPress={() => router.push('/asistente')}
        />
      ) : null}
    </Pantalla>
  );
}
