import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';

import type { ContratoInquilinoDetalle } from '@/api/inquilino';
import { EnCursoInquilino } from '@/componentes/inquilino/AccionesInquilino';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { rutaArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraLugar, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Contacto } from '@/componentes/v6/Contacto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { estaCerrado } from '@/componentes/v6/inquilino/formato';
import { dibujoDeUnidad, type TipoUnidad } from '@/componentes/v6/lugares';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Puertas } from '@/componentes/v6/Puertas';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { useActas } from '@/consultas/entrega';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useContratoInquilino, useRefrescarSiNoEncontrado } from '@/consultas/inquilino';
import { accionesInquilino } from '@/contratos/acciones';
import { mesYAnio, vaHasta } from '@/contratos/presentacion';
import { yaExistia } from '@/existente/reglas';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';

const TITULO_CERRADO: Partial<Record<ContratoInquilinoDetalle['estado'], string>> = {
  VENCIDO: 'Tu contrato terminó',
  TERMINADO_ANTICIPADAMENTE: 'Tu contrato terminó antes',
  CANCELADO: 'Tu contrato se canceló',
};

// El contrato de quien vive ahí: leerlo, las fotos de cuando recibió, el paz y salvo y cómo irse. Cuánto paga, a dónde y
// las fechas se leen en «Leer o enviar»; cuánto falta, en «Me quiero ir». `pdf_contrato_url` es obsoleto.
export default function MiContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/mi-panel');
  const consulta = useContratoInquilino(id);
  const { data: contrato, isPending, error, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  const noEncontrado = useRefrescarSiNoEncontrado(error);
  // El tipo de unidad sale de la lista de contratos (el detalle solo trae su id).
  const { lista } = useContratoSeleccionado();
  const resumen = lista.data?.find((c) => c.id === id) ?? null;
  const [refrescando, setRefrescando] = useState(false);
  const router = useRouter();

  async function arrastrar() {
    setRefrescando(true);
    try {
      await refetch();
    } finally {
      setRefrescando(false);
    }
  }

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado || contrato === undefined) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Tu contrato" onVolver={volver} />}>
        {noEncontrado ? (
          <ContratoNoEncontrado />
        ) : isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="tu contrato" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }

  const cerrado = estaCerrado(contrato.estado);
  const arrendador = contrato.arrendador;
  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraLugar
          chica
          tema={cerrado ? 'gris' : 'ambarSuave'}
          titulo={TITULO_CERRADO[contrato.estado] ?? 'Tu contrato'}
          bajada={
            cerrado
              ? resumen?.unidad.nombre
              : contrato.estado === 'PROGRAMADO'
                ? `Desde ${mesYAnio(contrato.fecha_inicio)}`
                : `Hasta ${mesYAnio(vaHasta(contrato))}`
          }
          uri={contrato.unidad?.foto_principal_url}
          dibujo={dibujoDeUnidad(resumen?.unidad.tipo as TipoUnidad | undefined)}
          renovar={async () => (await refetch()).data?.unidad?.foto_principal_url ?? null}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      <EnCursoInquilino contrato={contrato} />
      {cerrado ? (
        <Cuerpo>Está guardado y ya no cambia. Sus documentos siguen aquí.</Cuerpo>
      ) : null}
      <LoQueTiene contrato={contrato} />
      <Grupo testID="papeles">
        <Enlace
          testID="todo-en-un-pdf"
          titulo="Todo en un PDF"
          onPress={() => router.push(rutaArriendo({ rol: 'inquilino', contratoId: id }, 'expediente'))}
        />
        <Enlace
          testID="cartas-guardadas"
          titulo="Cartas guardadas"
          onPress={() => router.push(rutaArriendo({ rol: 'inquilino', contratoId: id }, 'cartas'))}
        />
      </Grupo>
      {/* Con el contrato activo, quien arrienda está en el Inicio. */}
      {arrendador && contrato.estado !== 'ACTIVO' ? (
        <Grupo testID="tu-arrendador">
          <Seccion>Quien te arrienda</Seccion>
          <Cuerpo>{arrendador.nombre}</Cuerpo>
          <Contacto nombre={arrendador.nombre} telefono={arrendador.telefono} />
        </Grupo>
      ) : null}
    </Pantalla>
  );
}

function LoQueTiene({ contrato: c }: { contrato: ContratoInquilinoDetalle }) {
  const router = useRouter();
  const permite = accionesInquilino(c);
  // Una devolución enviada también se responde ahí, aunque no haya fotos de cuando se entregó.
  const conActa = (useActas('inquilino', c.contratoId).data ?? []).length > 0;
  const abrir = (pantalla: string) =>
    router.push({
      pathname: `/mi-contrato/[id]/${pantalla}`,
      params: { id: c.contratoId },
    } as unknown as Href);
  return (
    <Puertas
      puertas={[
        {
          clave: 'leer',
          titulo: yaExistia(c) ? 'Los datos' : 'Leer o enviar',
          dibujo: 'contrato',
          onPress: () => abrir('leer'),
        },
        (c.fotos_entrega.length > 0 || conActa) && {
          clave: 'fotos',
          titulo: 'Fotos de entrega',
          dibujo: 'camara',
          onPress: () => abrir('fotos'),
        },
        {
          clave: 'paz',
          titulo: 'Paz y salvo',
          dibujo: 'medalla',
          onPress: () => abrir('paz-y-salvo'),
        },
        (permite.darAviso || permite.solicitarTerminacion) && {
          clave: 'irme',
          titulo: 'Me quiero ir',
          dibujo: 'caja',
          onPress: () => abrir('irme'),
        },
      ]}
    />
  );
}
