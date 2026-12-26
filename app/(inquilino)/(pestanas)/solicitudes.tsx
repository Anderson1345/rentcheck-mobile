import type { ReactNode } from 'react';
import { useRouter } from 'expo-router';

import type { ContratoInquilinoResumen } from '@/api/inquilino';
import type { SolicitudInquilino } from '@/api/mantenimiento';
import { Aviso } from '@/componentes/Aviso';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoEmergencia } from '@/componentes/v6/AvisoEmergencia';
import { DanosPropios } from '@/componentes/v6/propio/DanosPropios';
import { PestanaPropia } from '@/componentes/v6/propio/Pestana';
import { comoEmpezo, faltaSuRespuesta } from '@/mantenimiento/detalle';
import { tituloDeArreglo } from '@/mantenimiento/presentacion';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { enDosLineas, ImagenDeArreglo } from '@/componentes/v6/arreglos/FilaDeArreglo';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import {
  ContratoALaVista,
  SinContrato,
  useArrastrarInquilino,
} from '@/componentes/v6/inquilino/Compartido';
import { diaYMes } from '@/componentes/v6/inquilino/formato';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo, Seccion } from '@/componentes/v6/Textos';
import { VerMas } from '@/componentes/v6/VerMas';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useMisSolicitudes } from '@/consultas/mantenimiento';
import { useContratoSeleccionado } from '@/inquilino/ContratoSeleccionado';
import {
  filtrarSegmento,
  puedeCrearSolicitud,
  textoSinCrear,
} from '@/mantenimiento/reglas';

// Los arreglos del contrato elegido (v6, pantalla 84): los abiertos arriba y los terminados debajo. «Pedir un arreglo»
// solo con contrato ACTIVO. El cambio de estado avisa por la campana (B-18), pero la lista no se actualiza sola: se
// vuelve a pedir al abrir, al volver a enfocar y al arrastrar.
export default function SolicitudesInquilino() {
  const { lista, contrato } = useContratoSeleccionado();
  const arrastre = useArrastrarInquilino();
  useRefrescarAlEnfocar(lista);
  if (contrato !== null) {
    return <Arreglos key={contrato.id} contrato={contrato} {...arrastre} />;
  }
  const marco = (contenido: ReactNode) => (
    <Pantalla
      enPestana
      {...arrastre}
      cabecera={<CabeceraMomento tema="durazno" raiz="Arreglos" dibujo="herramientas" />}
    >
      <AvisoSinConexion hayDatos={false} />
      {contenido}
    </Pantalla>
  );
  return (
    <PestanaPropia marco={marco} sin={marco(<SinContrato />)}>
      {(arriendo) => <DanosPropios arriendo={arriendo} raiz="Arreglos" {...arrastre} />}
    </PestanaPropia>
  );
}

const enCamino = (abiertos: number) =>
  abiertos === 0 ? 'No tienes ninguno en camino' : `Tienes ${abiertos} en camino`;

function Arreglos({
  contrato,
  refrescando,
  onRefrescar,
}: {
  contrato: ContratoInquilinoResumen;
  refrescando: boolean;
  onRefrescar: () => void;
}) {
  const router = useRouter();
  const consulta = useMisSolicitudes(contrato.id);
  useRefrescarAlEnfocar(consulta);
  const motivoSinCrear = textoSinCrear(contrato.estado);
  const datos = consulta.data;
  const abiertos = filtrarSegmento(datos ?? [], 'abiertas');
  const resueltos = filtrarSegmento(datos ?? [], 'resueltas');
  const vigente = contrato.estado === 'ACTIVO';
  const porDecir = vigente ? resueltos.filter(faltaSuRespuesta) : [];
  const terminados = resueltos.filter((s) => !porDecir.includes(s));

  const fila = (s: SolicitudInquilino) => (
    <FilaPedido
      key={s.id}
      pedido={s}
      renovar={() => void consulta.refetch({ cancelRefetch: false })}
      onPress={() => router.push({ pathname: '/solicitud/[id]', params: { id: s.id } })}
    />
  );
  return (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={
        <CabeceraMomento
          tema="durazno"
          raiz={contrato.unidad.nombre}
          titulo="Arreglos"
          bajada={datos ? enCamino(abiertos.length) : undefined}
          dibujo="herramientas"
        />
      }
    >
      <AvisoSinConexion hayDatos={datos !== undefined} />
      <ContratoALaVista contrato={contrato} />
      {puedeCrearSolicitud(contrato.estado) ? (
        <Boton
          titulo="Pedir un arreglo"
          onPress={() => router.push('/nueva-solicitud')}
        />
      ) : motivoSinCrear ? (
        <Aviso tono="informacion" mensaje={motivoSinCrear} />
      ) : null}
      {datos === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="tus arreglos" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : datos.length === 0 ? (
        <Cuerpo testID="solicitudes-vacias">
          Cuando algo se dañe, pídelo aquí y mira cómo va.
        </Cuerpo>
      ) : (
        <>
          {porDecir.length > 0 ? (
            <Grupo testID="arreglos-por-decir">
              <Seccion>¿Quedó bien?</Seccion>
              {porDecir.map(fila)}
            </Grupo>
          ) : null}
          {abiertos.length > 0 ? (
            <Grupo testID="arreglos-abiertos">
              <Seccion>Abiertos</Seccion>
              {abiertos.map(fila)}
            </Grupo>
          ) : null}
          {terminados.length > 0 ? (
            <VerMas testID="ver-terminados" titulo="Ver los terminados" tituloAbierto="Ocultar los terminados">
              <Grupo testID="arreglos-terminados">
                <Seccion>Terminados</Seccion>
                {terminados.map(fila)}
              </Grupo>
            </VerMas>
          ) : null}
        </>
      )}
      <AvisoEmergencia />
    </Pantalla>
  );
}

const ESTADO = {
  PENDIENTE: 'Enviado, sin empezar',
  EN_PROCESO: 'Ya lo están arreglando',
  RESUELTO: 'Quedó listo',
} as const;

/** Un arreglo pedido. Con foto o sin ella, la imagen ocupa lo mismo: las filas no cambian de sangría. */
function FilaPedido({
  pedido: s,
  renovar,
  onPress,
}: {
  pedido: SolicitudInquilino;
  renovar: () => void;
  onPress: () => void;
}) {
  const urgente = s.estado !== 'RESUELTO' && s.urgencia === 'ALTO' ? 'urgente ' : '';
  const conVideo = s.adjunto_tipo === 'VIDEO' ? ', con video' : '';
  const { pedido, cuando } = comoEmpezo(s);
  const como = pedido ? `Lo pediste ${urgente}` : 'Lo anotaron ';
  const detalle = `${ESTADO[s.estado]}\n${como}el ${diaYMes(cuando)}${conVideo}`;
  return (
    <Fila
      testID="fila-arreglo"
      titulo={enDosLineas(tituloDeArreglo(s))}
      detalle={detalle}
      tono={s.estado === 'EN_PROCESO' ? 'azul' : s.estado === 'RESUELTO' ? 'verde' : 'apoyo'}
      accessibilityLabel={`${s.descripcion}, ${detalle.replace('\n', ', ')}`}
      imagen={<ImagenDeArreglo arreglo={s} renovar={renovar} />}
      onPress={onPress}
    />
  );
}
