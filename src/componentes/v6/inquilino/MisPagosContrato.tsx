// «Mis pagos» de un contrato (v6, pantalla 74): cada mes es una ventana; tocarla dice cómo va, abre su recibo o lleva
// a pagarla. Los meses salen del estado de cuenta (contrato activo o cerrado) y la puntualidad, del panel.
import { type Href, useRouter } from 'expo-router';
import { type ReactNode, useState } from 'react';

import type { PeriodoCuenta } from '../../../api/contratos';
import type { ContratoInquilinoResumen, PuntualidadPanel } from '../../../api/inquilino';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import {
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '../../../consultas/inquilino';
import { useMisPagos } from '../../../consultas/pagos';
import { useRecibosInquilino } from '../../../consultas/recibos';
import { pagoEnDesacuerdo, pagosDelMes } from '../../../inquilino/mesQueManda';
import { titularDeMisPagos } from '../../../inquilino/misPagos';
import { mesDelPeriodo } from '../../../pagos/presentacion';
import { diaDePeriodo, periodosReportables } from '../../../pagos/reglas';
import { hoyBogota } from '../../../utilidades/fechas';
import { ContratoNoEncontrado } from '../../inquilino/PortalInquilino';
import { Esqueleto } from '../Esqueleto';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { ErrorConReintento } from '../ErrorConReintento';
import { Enlace } from '../Acciones';
import { CabeceraMomento } from '../Cabeceras';
import { type ClaseVentana, Edificio, LeyendaVentanas, VENTANA_DE_ESTADO } from '../Escena';
import { Fila } from '../Listas';
import { FilaSaldo } from '../existente/SaldoDeAntes';
import { VentanasGrandes } from '../pagos/VentanasGrandes';
import { Grupo, Pantalla } from '../Pantalla';
import { ContratoALaVista } from './Compartido';
import { DetalleDelMes } from './DetalleDelMes';

/** Más meses que estos quedan detrás de «Ver meses anteriores». */
const MESES_A_LA_VISTA = 12;

export const TEXTO_VENTANA_INQUILINO: Record<ClaseVentana, string> = {
  pago: 'Pagado',
  debe: 'Lo debes',
  revision: 'Por revisar',
  futuro: 'Aún no toca',
};

const clave = (p: PeriodoCuenta) => diaDePeriodo(p.periodo);

/** Con cuál se abre: lo más viejo que se debe; si no, lo que está por revisar; si no, el último pagado. */
function mesInicial(periodos: readonly PeriodoCuenta[]): string {
  const elegido =
    periodos.find((p) => p.estado === 'VENCIDO' || p.estado === 'PARCIAL') ??
    periodos.find((p) => p.estado === 'EN_REVISION') ??
    [...periodos].reverse().find((p) => p.estado === 'PAGADO') ??
    periodos[0];
  return clave(elegido);
}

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
    const { titulo } = titularDeMisPagos({
      estadoContrato: contrato.estado,
      fechaInicio: contrato.fecha_inicio,
      periodos: [],
      hoy: hoyBogota(),
    });
    return (
      <Marco {...props} titulo={titulo}>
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
  const recibos = useRecibosInquilino(id);
  const [elegidoPorTi, setElegidoPorTi] = useState<string | null>(null);
  const [todos, setTodos] = useState(false);
  useRefrescarAlEnfocar(panel);
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(pagos);
  useRefrescarAlEnfocar(recibos);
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
          <ErrorConReintento que="tus pagos" error={cuenta.error} onReintentar={() => void cuenta.refetch()} />
        )}
      </Marco>
    );
  }

  const periodos = [...cuenta.data.periodos].sort((a, b) => a.periodo.localeCompare(b.periodo));
  const titular = titularDeMisPagos({
    estadoContrato: contrato.estado,
    fechaInicio: contrato.fecha_inicio,
    periodos,
    hoy: hoyBogota(),
    puntualidad: (panel.data as { puntualidad?: PuntualidadPanel } | undefined)?.puntualidad,
  });
  const enviados = (
    <>
      <FilaSaldo
        saldo={cuenta.data.saldo_anterior}
        onPress={() =>
          router.push({ pathname: '/mi-contrato/[id]/saldo', params: { id } } as unknown as Href)
        }
      />
      <Fila
        testID="todo-lo-enviado"
        dibujo="sobre"
        titulo="Todo lo que has enviado"
        detalle="Comprobantes y respuestas"
        onPress={() =>
          router.push({ pathname: '/enviados', params: { contratoId: id } } as unknown as Href)
        }
      />
    </>
  );
  if (periodos.length === 0) {
    return (
      <Marco {...props} {...titular}>
        {enviados}
      </Marco>
    );
  }

  const ocultos = todos ? 0 : Math.max(0, periodos.length - MESES_A_LA_VISTA);
  const visibles = periodos.slice(ocultos);
  // El año solo se escribe si el mismo mes sale dos veces.
  const conAnio = visibles.length > MESES_A_LA_VISTA;
  const elegido =
    periodos.find((p) => clave(p) === elegidoPorTi) ??
    periodos.find((p) => clave(p) === mesInicial(periodos)) ??
    periodos[0];
  const reportables = new Set(periodosReportables(periodos, contrato.estado).map(clave));

  return (
    <Marco
      {...props}
      {...titular}
      edificio={
        <Edificio>
          <VentanasGrandes
            textos={TEXTO_VENTANA_INQUILINO}
            meses={visibles.map((p) => ({
              clave: clave(p),
              nombre: conAnio
                ? `${mesDelPeriodo(p.periodo)} ${p.periodo.slice(0, 4)}`
                : mesDelPeriodo(p.periodo),
              // Un mes que cuenta como pagado pero no coincide no se ve conforme.
              clase:
                p.estado === 'PAGADO' && pagoEnDesacuerdo(pagosDelMes(pagos.data ?? [], p.periodo))
                  ? 'revision'
                  : VENTANA_DE_ESTADO[p.estado],
            }))}
            elegido={clave(elegido)}
            onElegir={setElegidoPorTi}
          />
        </Edificio>
      }
    >
      <Grupo>
        <LeyendaVentanas textos={TEXTO_VENTANA_INQUILINO} />
        {ocultos > 0 ? (
          <Enlace titulo="Ver meses anteriores" onPress={() => setTodos(true)} />
        ) : null}
      </Grupo>
      <DetalleDelMes
        key={clave(elegido)}
        contratoId={id}
        periodo={elegido}
        pagos={pagos}
        recibos={recibos}
        puedeEnviar={reportables.has(clave(elegido))}
      />
      {enviados}
    </Marco>
  );
}
