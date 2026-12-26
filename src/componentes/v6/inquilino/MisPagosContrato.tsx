// «Mis pagos» de un contrato: cada mes es una ventana y tocarla abre ese mes, con su recibo o para pagarlo. Los meses salen del estado de cuenta (contrato activo o cerrado) y la puntualidad, del panel.
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import type { ContratoInquilinoResumen, PuntualidadPanel } from '../../../api/inquilino';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import {
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '../../../consultas/inquilino';
import { useMisPagos } from '../../../consultas/pagos';
import { pagoEnDesacuerdo, pagosDelMes } from '../../../inquilino/mesQueManda';
import { textoPuntualidad, titularDeMisPagos } from '../../../inquilino/misPagos';
import { hoyBogota } from '../../../utilidades/fechas';
import { ContratoNoEncontrado } from '../../inquilino/PortalInquilino';
import { Esqueleto } from '../Esqueleto';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { ErrorConReintento } from '../ErrorConReintento';
import { Enlace } from '../Acciones';
import { CabeceraMomento } from '../Cabeceras';
import { type ClaseVentana, Fachada, LeyendaVentanas } from '../Escena';
import { EnlaceOtrosCobros, TirasAparte } from '../acuerdos/TirasAparte';
import { comoSeVe, ventanasDeMeses } from '../pagos/meses';
import { comoVaElAcuerdo } from '../../../pagos/cuenta';
import { Grupo, Pantalla } from '../Pantalla';
import { rutaMes } from '../servicios/ConArriendo';
import { Apoyo } from '../Textos';
import { ContratoALaVista } from './Compartido';

export const TEXTO_VENTANA_INQUILINO: Record<ClaseVentana, string> = {
  pago: 'Pagado',
  debe: 'Lo debes',
  revision: 'Por revisar',
  futuro: 'Aún no toca',
};

interface Props {
  contrato: ContratoInquilinoResumen;
  refrescando: boolean;
  onRefrescar: () => void;
}

interface PropsMarco extends Props {
  titulo?: string;
  bajada?: string;
  edificio?: ReactNode;
  /** false mientras no haya nada que mostrar: la conexión se cuenta en el centro. */
  hayDatos?: boolean;
  children: ReactNode;
}

function Marco({
  contrato,
  refrescando,
  onRefrescar,
  titulo,
  bajada,
  edificio,
  hayDatos = true,
  children,
}: PropsMarco) {
  return (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={
        <CabeceraMomento
          tema="cielo"
          raiz="Mis pagos"
          recta={edificio !== undefined}
          titulo={titulo}
          bajada={bajada}
        >
          {edificio}
        </CabeceraMomento>
      }
    >
      <AvisoSinConexion hayDatos={hayDatos} />
      <ContratoALaVista contrato={contrato} />
      {children}
    </Pantalla>
  );
}

export function MisPagosContrato(props: Props) {
  const { contrato } = props;
  // Un contrato PROGRAMADO no tiene períodos ni pagos: no se pide nada.
  if (contrato.estado === 'PROGRAMADO') {
    const titular = titularDeMisPagos({
      estadoContrato: contrato.estado,
      fechaInicio: contrato.fecha_inicio,
      periodos: [],
      hoy: hoyBogota(),
    });
    return (
      <Marco {...props} {...titular}>
        {null}
      </Marco>
    );
  }
  return <Meses {...props} />;
}

function Meses(props: Props) {
  const router = useRouter();
  const { contrato } = props;
  const id = contrato.id;
  const panel = usePanelInquilino(id);
  const cuenta = useEstadoCuentaInquilino(id);
  const pagos = useMisPagos(id);
  const [todos, setTodos] = useState(false);
  useRefrescarAlEnfocar(panel);
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(pagos);
  const noEncontrado = useRefrescarSiNoEncontrado(panel.error ?? cuenta.error ?? pagos.error);

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado || cuenta.data === undefined) {
    return (
      <Marco {...props} hayDatos={noEncontrado}>
        {noEncontrado ? (
          <ContratoNoEncontrado
            textoBoton="Ver mis contratos"
            onPress={() => router.push('/mis-contratos')}
          />
        ) : cuenta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento
            que="tus pagos"
            error={cuenta.error}
            onReintentar={() => void cuenta.refetch()}
          />
        )}
      </Marco>
    );
  }

  const { periodos } = cuenta.data;
  const titular = titularDeMisPagos({
    estadoContrato: contrato.estado,
    fechaInicio: contrato.fecha_inicio,
    periodos,
    hoy: hoyBogota(),
    acuerdo: comoVaElAcuerdo(cuenta.data, 'inquilino'),
  });
  const puntualidad = textoPuntualidad(
    (panel.data as { puntualidad?: PuntualidadPanel } | undefined)?.puntualidad,
  );
  const alFinal = (
    <>
      <TirasAparte rol="inquilino" contratoId={id} cuenta={cuenta.data} />
      <Enlace
        testID="todo-lo-enviado"
        titulo="Ver los comprobantes que enviaste"
        onPress={() =>
          router.push({ pathname: '/enviados', params: { contratoId: id } } as unknown as Href)
        }
      />
      <EnlaceOtrosCobros rol="inquilino" contratoId={id} cuenta={cuenta.data} />
    </>
  );
  if (periodos.length === 0) {
    return (
      <Marco {...props} {...titular}>
        {alFinal}
      </Marco>
    );
  }

  const { ventanas, ocultos, siguientes } = ventanasDeMeses(periodos, {
    todos,
    hasta: contrato.fecha_fin,
    // Un mes que cuenta como pagado pero no coincide no se ve conforme.
    verDe: (p) =>
      p.estado === 'PAGADO' && pagoEnDesacuerdo(pagosDelMes(pagos.data ?? [], p.periodo))
        ? comoSeVe({ ...p, desacuerdo_abierto: true })
        : comoSeVe(p, cuenta.data.acuerdo_vigente),
  });
  return (
    <Marco
      {...props}
      {...titular}
      edificio={
        <Fachada
          textos={TEXTO_VENTANA_INQUILINO}
          ventanas={ventanas}
          siguientes={siguientes}
          onElegir={(mes) => router.push(rutaMes({ rol: 'inquilino', contratoId: id }, mes))}
        />
      }
    >
      <Grupo>
        <LeyendaVentanas textos={TEXTO_VENTANA_INQUILINO} />
        {ocultos > 0 ? (
          <Enlace titulo="Ver meses anteriores" onPress={() => setTodos(true)} />
        ) : null}
        {puntualidad ? <Apoyo>{puntualidad}</Apoyo> : null}
      </Grupo>
      {alFinal}
    </Marco>
  );
}
