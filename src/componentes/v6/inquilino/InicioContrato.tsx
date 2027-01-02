// El Inicio de quien vive ahí para un contrato (EA1-C): cómo va su mes, como escena y con lo que toca hacer; debajo,
// tres puertas y cómo hablar con quien le arrienda. Los estados del mes salen del estado de cuenta (o del panel en un contrato
// cerrado) y la app no los calcula.
import { type Href, useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import type { PeriodoCuenta } from '../../../api/contratos';
import type {
  ContratoInquilinoDetalle,
  ContratoInquilinoResumen,
  DeudaVencidaPanel,
  PanelContratoProgramado,
  PeriodoPanel,
} from '../../../api/inquilino';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import {
  useContratoInquilino,
  useEstadoCuentaInquilino,
  usePanelInquilino,
  useRefrescarSiNoEncontrado,
} from '../../../consultas/inquilino';
import { useActas } from '../../../consultas/entrega';
import { useMisArriendos } from '../../../consultas/miArriendo';
import { useMisPagos } from '../../../consultas/pagos';
import { useAlDia } from '../../../consultas/servicios';
import { comoVaElAcuerdo, debeElMes } from '../../../pagos/cuenta';
import { type MesQueManda, mesQueManda, puedeVerDatosDePago } from '../../../inquilino/mesQueManda';
import { mensajeFinalizado, variantePanel } from '../../../inquilino/seleccion';
import { usePendientesDelPortal } from '../../../inquilino/useDelPortal';
import { partesPorDar, type PendienteInquilino, pendientesDe } from '../../../inquilino/pendientes';
import { mientrasTanto } from '../../../pagos/desacuerdo';
import { primerNombre } from '../../../pagos/presentacion';
import { diaDePeriodo, montoSugerido } from '../../../pagos/reglas';
import type { TemaV6 } from '../../../tema';
import { esAlDia, faltaDeServicios } from '../../../servicios/textos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga, hoyBogota } from '../../../utilidades/fechas';
import { CampanaAlertas } from '../alertas/CampanaAlertas';
import { ContratoNoEncontrado } from '../../inquilino/PortalInquilino';
import { Esqueleto } from '../Esqueleto';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { ErrorConReintento } from '../ErrorConReintento';
import { Boton } from '../Boton';
import { CabeceraMomento } from '../Cabeceras';
import { Contacto } from '../Contacto';
import type { NombreEscena } from '../dibujos';
import { EscenaMomento } from '../EscenaMomento';
import { AccesoBuscar } from '../inicio/AccesoBuscar';
import { Grupo, Pantalla } from '../Pantalla';
import { Puertas } from '../Puertas';
import { rutaAcuerdo } from '../acuerdos/rutas';
import { rutaMiParte } from '../reparto/rutas';
import { rutaArriendo, rutaMes } from '../servicios/ConArriendo';
import { Cuerpo, Seccion } from '../Textos';
import { Tira } from '../Tira';
import { VerMas } from '../VerMas';
import { BuscarOtroLugar } from './BuscarOtroLugar';
import { ContratoALaVista } from './Compartido';
import { diaYMes, estaCerrado, nombreDelMes } from './formato';
import { LoQueSigue } from './LoQueSigue';

/** Cómo quedó el mes tras un rechazo, según su estado. */
const SIGUE: Partial<Record<PeriodoCuenta['estado'], string>> = {
  VENCIDO: 'vencido',
  PENDIENTE: 'por pagar',
  PARCIAL: 'pagado en parte',
};

/** Un período del panel (contrato cerrado) con la forma de los del estado de cuenta. */
const periodoDelPanel = (p: PeriodoPanel): PeriodoCuenta => ({
  periodo: p.periodo,
  fechaLimite: p.fecha_limite,
  canonVigenteCentavos: p.monto_centavos,
  estado: p.estado,
  montoAprobadoCentavos: 0,
  referencia: p.referencia,
});

/** Lo que espera respuesta y se ve sin abrir nada, además de lo primero. */
const A_LA_VISTA = 3;

interface BotonDeEscena {
  titulo: string;
  onPress: () => void;
}

/** Lo que dice la escena de arriba, con hasta dos botones. */
interface Franja {
  tema: TemaV6;
  escena: NombreEscena;
  titulo: string;
  bajada?: string;
  boton?: BotonDeEscena;
  otro?: BotonDeEscena;
}

interface Props {
  contrato: ContratoInquilinoResumen;
  saludo: string;
  /** Lo que va antes de todo (el aviso de un contrato recién agregado). */
  arriba: ReactNode;
  refrescando: boolean;
  onRefrescar: () => void;
}

export function InicioContrato({ contrato, saludo, arriba, refrescando, onRefrescar }: Props) {
  const router = useRouter();
  const id = contrato.id;
  const activo = contrato.estado === 'ACTIVO';
  const panel = usePanelInquilino(id);
  useRefrescarAlEnfocar(panel);
  const noEncontrado = useRefrescarSiNoEncontrado(panel.error);
  const datos = panel.data;
  const variante = datos ? variantePanel(datos) : null;
  const deuda = (datos as { periodos_vencidos?: DeudaVencidaPanel } | undefined)?.periodos_vencidos;
  // Cerrado con deuda: el recaudo y la llave llegan solo entonces (regla 11).
  const puedePagar = puedeVerDatosDePago(contrato.estado, deuda?.cantidad ?? 0);
  const cerradoConDeuda = variante === 'finalizado' && puedePagar;
  const detalle = useContratoInquilino(id, (activo || cerradoConDeuda) && !noEncontrado);
  const cuenta = useEstadoCuentaInquilino(id, activo && !noEncontrado);
  const conPagos = contrato.estado !== 'PROGRAMADO' && contrato.estado !== 'CANCELADO';
  const pagos = useMisPagos(id, conPagos && !noEncontrado);
  // Después de lo del contrato, que es lo que manda aquí.
  const propios = useMisArriendos(datos !== undefined && !noEncontrado);
  const alDia = useAlDia('inquilino', id, null, activo && !noEncontrado);
  // Solo si espera respuesta de una entrega hace falta saber cuál es la última versión.
  const actas = useActas(
    'inquilino',
    id,
    (contrato.pendientes?.entregas_por_responder?.cantidad ?? 0) > 0 && !noEncontrado,
  );
  const delPortal = usePendientesDelPortal(datos !== undefined && !noEncontrado);
  useRefrescarAlEnfocar(cuenta);
  useRefrescarAlEnfocar(pagos);
  useRefrescarAlEnfocar(alDia);
  useRefrescarAlEnfocar(propios);

  const pantalla = (franja: Franja | null, cuerpo: ReactNode) => (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={onRefrescar}
      cabecera={<FranjaDelMes saludo={saludo} franja={franja} />}
    >
      {arriba}
      <AvisoSinConexion hayDatos={datos !== undefined} />
      {cuerpo}
    </Pantalla>
  );

  // Un 404 manda sobre cualquier dato en caché: el contrato ya no es del inquilino.
  if (noEncontrado) {
    return pantalla(
      null,
      <ContratoNoEncontrado
        textoBoton="Ver mis contratos"
        onPress={() => router.push('/mis-contratos')}
      />,
    );
  }
  if (datos === undefined) {
    // Un solo «Reintentar»: también vuelve a pedir lo que falló a la vez (sin conexión falla todo).
    const reintentar = () => {
      void panel.refetch();
      for (const consulta of [cuenta, detalle, pagos]) {
        if (consulta.isError) void consulta.refetch();
      }
    };
    return pantalla(
      null,
      <>
        <ContratoALaVista contrato={contrato} />
        {panel.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="tu contrato" error={panel.error} onReintentar={reintentar} />
        )}
      </>,
    );
  }

  const arrendador = detalle.data?.arrendador;
  const servicios = activo && esAlDia(alDia.data) ? alDia.data : null;
  const debajo = (
    <>
      {partesPorDar(contrato).map((p) => (
        <Tira
          key={p.facturaId}
          testID={`parte-por-dar-${p.facturaId}`}
          dibujo={p.dibujo}
          titulo={p.titulo}
          dato={p.detalle}
          tono="rojo"
          onPress={() => router.push(rutaMiParte(id, p.facturaId))}
        />
      ))}
      <BuscarOtroLugar contrato={detalle.data} />
      <Puertas
        porFila={3}
        puertas={[
          // Un servidor que todavía no tiene el mes por servicios no la muestra.
          servicios && {
            clave: 'servicios',
            titulo: 'Servicios',
            dibujo: 'grifo',
            ...faltaDeServicios(servicios),
            onPress: () =>
              router.push(rutaMes({ rol: 'inquilino', contratoId: id }, servicios.mes)),
          },
          {
            clave: 'contrato',
            titulo: 'Contrato',
            dibujo: 'contrato',
            onPress: () => router.push({ pathname: '/mi-contrato/[id]', params: { id } }),
          },
          {
            clave: 'historia',
            titulo: 'Historia',
            dibujo: 'cuaderno',
            onPress: () => router.push(rutaArriendo({ rol: 'inquilino', contratoId: id }, 'historia')),
          },
        ]}
      />
      {arrendador?.telefono ? (
        <Grupo>
          <Seccion>{primerNombre(arrendador.nombre)}</Seccion>
          <Contacto nombre={arrendador.nombre} telefono={arrendador.telefono} />
        </Grupo>
      ) : null}
      <AccesoBuscar onPress={() => router.push('/mi-que-hacer' as unknown as Href)} />
    </>
  );
  const abrirPago = (pagoId: string) =>
    router.push({
      pathname: '/enviado/[id]',
      params: { id: pagoId, contratoId: id },
    } as unknown as Href);
  const abrirPendiente = (p: PendienteInquilino) => router.push(p.ruta);
  // Lo que espera su respuesta va primero, y el mes pasa a una franja con la misma acción. Lo del mes que ya está en la
  // escena no se repite.
  const conMes = (franja: Franja | null, cuerpo: ReactNode = null, delPago?: string | null) => {
    const pendientes = [
      ...delPortal,
      ...pendientesDe(
        contrato,
        arrendador ? primerNombre(arrendador.nombre) : null,
        propios.data,
        actas.data,
        detalle.data?.terminacion_anticipada,
      ),
    ].filter((p) => p.pagoId === null || p.pagoId !== delPago);
    const primero = pendientes.at(0);
    const demas = pendientes.slice(1).map((p) => (
      <Tira
        key={p.clave}
        testID={`por-responder-${p.clave}`}
        fondo={p.vencido ? undefined : 'azulSuave'}
        dibujo={p.dibujo}
        titulo={p.titulo}
        dato={p.detalle}
        tono={p.vencido ? 'rojo' : 'azul'}
        onPress={() => abrirPendiente(p)}
      />
    ));
    const guardadas = demas.length > A_LA_VISTA + 1 ? demas.slice(A_LA_VISTA) : [];
    return pantalla(
      primero
        ? {
            tema: 'azulSuave',
            ...primero.escena,
            boton: { titulo: primero.escena.boton, onPress: () => abrirPendiente(primero) },
          }
        : franja,
      <>
        <ContratoALaVista contrato={contrato} />
        {demas.slice(0, demas.length - guardadas.length)}
        {guardadas.length > 0 ? (
          <VerMas testID="lo-demas" titulo={`Y ${guardadas.length} cosas más por responder`}>
            {guardadas}
          </VerMas>
        ) : null}
        {primero && franja ? (
          <Tira
            testID="fila-del-mes"
            dibujo="calendario"
            titulo={franja.titulo}
            dato={franja.bajada}
            onPress={franja.boton?.onPress}
          />
        ) : null}
        {cuerpo}
        {debajo}
      </>,
    );
  };

  if (variante === 'programado') {
    const programado = datos as PanelContratoProgramado;
    return conMes({
      tema: 'ambar',
      titulo: `Tu contrato empieza el ${formatearFechaLarga(programado.fecha_inicio)}`,
      bajada: 'Cuando empiece, verás aquí tu próximo pago y cómo pagarlo',
      escena: 'decidir',
    }, <LoQueSigue contratoId={id} programado={programado} />);
  }

  const acuerdo = cuenta.data?.acuerdo_vigente ?? null;
  const verAcuerdo = () =>
    router.push(rutaAcuerdo({ rol: 'inquilino', contratoId: id }, acuerdo?.id));
  // Con una cuota vencida ya sale entre lo que espera respuesta; al día, se dice sin alarma.
  const comoVa = cuenta.data ? comoVaElAcuerdo(cuenta.data, 'inquilino') : null;
  const tiraDelAcuerdo =
    comoVa && acuerdo?.con_cuota_vencida !== true ? (
      <Tira
        testID="acuerdo-en-inicio"
        fondo={comoVa.vencida ? undefined : 'azulSuave'}
        dibujo={comoVa.vencida ? 'calendario_x' : 'calendario'}
        tono={comoVa.vencida ? 'rojo' : undefined}
        titulo="Acuerdo de pago"
        dato={comoVa.texto}
        onPress={verAcuerdo}
      />
    ) : null;

  const franjaDe = (actual: MesQueManda, periodos: readonly PeriodoCuenta[]) =>
    franjaDelMes({
      actual,
      detalle: detalle.data,
      proximo:
        variante === 'activo'
          ? periodos.find((p) => p.estado === 'PENDIENTE')?.fechaLimite
          : undefined,
      onPagar: puedePagar
        ? () =>
            router.push({
              pathname: '/como-pagar',
              params: { contratoId: id, periodo: diaDePeriodo(actual.periodo.periodo) },
            } as unknown as Href)
        : undefined,
      onVerPago: abrirPago,
      onVerAcuerdo: acuerdo ? verAcuerdo : undefined,
      onVerRecibo: (pagoId) =>
        router.push(
          pagoId
            ? ({
                pathname: '/mi-contrato/[id]/recibo',
                params: { id, pagoId },
              } as unknown as Href)
            : '/pagos',
        ),
    });
  // Con una cuota vencida el servidor cuenta otra vez los meses del acuerdo. Esos se pagan con su cuota, que ya sale aparte:
  // aquí solo van los que se pagan directo.
  const cuotaVencida = acuerdo?.con_cuota_vencida === true;
  const directos = cuotaVencida ? (cuenta.data?.periodos ?? []).filter(debeElMes).length : null;
  const delMes =
    directos !== null ? (
      directos > 1 ? (
        <Tira
          testID="aviso-deuda"
          dibujo="calendario_x"
          titulo={`Debes ${directos} meses`}
          dato="Aparte de las cuotas del acuerdo. Empieza por el más viejo."
          onPress={() => router.push('/pagos')}
        />
      ) : null
    ) : deuda && deuda.cantidad > 1 ? (
      <Tira
        testID="aviso-deuda"
        dibujo="calendario_x"
        titulo={`Debes ${deuda.cantidad} meses`}
        dato={`${centavosAPesosTexto(deuda.total_pendiente_centavos)} en total. Empieza por el más viejo.`}
        onPress={() => router.push('/pagos')}
      />
    ) : null;

  if (variante === 'finalizado') {
    const mensaje = mensajeFinalizado((datos as { estado: ContratoInquilinoResumen['estado'] }).estado);
    const periodos = cerradoConDeuda ? (deuda?.periodos ?? []).map(periodoDelPanel) : [];
    const actual = pagos.isLoading ? null : mesQueManda(periodos, pagos.data ?? []);
    return actual
      ? conMes(
          franjaDe(actual, periodos),
          <>
            <Cuerpo>{mensaje}</Cuerpo>
            {delMes}
          </>,
          actual.caso === 'en_desacuerdo' ? actual.pago?.id : null,
        )
      : conMes({
          tema: 'gris',
          titulo: mensaje,
          bajada: estaCerrado(contrato.estado) ? 'Tus recibos y documentos siguen aquí' : undefined,
          escena: 'salida',
        });
  }

  if (cuenta.data === undefined || pagos.isLoading) {
    return conMes(
      null,
      cuenta.data === undefined && !cuenta.isPending ? (
        <ErrorConReintento que="cómo va tu mes" error={cuenta.error} onReintentar={() => void cuenta.refetch()} />
      ) : (
        <Esqueleto filas={2} />
      ),
    );
  }
  const periodos = cuenta.data.periodos;
  const actual = mesQueManda(periodos, pagos.data ?? []);
  return actual
    ? conMes(
        franjaDe(actual, periodos),
        <>
          {delMes}
          {actual.caso === 'en_acuerdo' ? null : tiraDelAcuerdo}
        </>,
        actual.caso === 'en_desacuerdo' ? actual.pago?.id : null,
      )
    : conMes({
        tema: 'ambar',
        titulo: 'Todavía no hay cobros',
        bajada: 'Cuando salga el primero, verás aquí cuánto y hasta cuándo',
        escena: 'calma',
      });
}

function FranjaDelMes({ saludo, franja }: { saludo: string; franja: Franja | null }) {
  const barra = { raiz: saludo, derecha: <CampanaAlertas rol="inquilino" /> };
  if (!franja) return <CabeceraMomento testID="franja-mes" tema="ambar" {...barra} />;
  const { boton, otro, ...escena } = franja;
  return (
    <EscenaMomento testID="franja-mes" {...escena} {...barra}>
      {boton ? <Boton titulo={boton.titulo} onPress={boton.onPress} /> : null}
      {otro ? <Boton variante="secundario" titulo={otro.titulo} onPress={otro.onPress} /> : null}
    </EscenaMomento>
  );
}

/** El mes que manda, según su caso: qué se dice y qué se puede hacer. */
function franjaDelMes({
  actual,
  detalle,
  proximo,
  onPagar,
  onVerPago,
  onVerAcuerdo,
  onVerRecibo,
}: {
  actual: MesQueManda;
  detalle: ContratoInquilinoDetalle | undefined;
  /** Fecha límite del próximo mes por pagar, si el estado de cuenta ya lo trae. */
  proximo: string | undefined;
  /** Sin él (regla 11) no se ofrece pagar. */
  onPagar: (() => void) | undefined;
  onVerPago: (pagoId: string) => void;
  onVerAcuerdo: (() => void) | undefined;
  onVerRecibo: (pagoId: string | null) => void;
}): Franja {
  const { periodo, caso, pago } = actual;
  const Mes = nombreDelMes(periodo.periodo);
  const mes = Mes.toLowerCase();
  const arrendador = detalle?.arrendador;
  const Nombre = arrendador ? primerNombre(arrendador.nombre) : 'Tu arrendador';
  const falta = centavosAPesosTexto(montoSugerido(periodo));
  const limite = diaYMes(periodo.fechaLimite);
  const pagar = onPagar ? { titulo: 'Pagar', onPress: onPagar } : undefined;
  const ver = (titulo: string) => (pago ? { titulo, onPress: () => onVerPago(pago.id) } : undefined);
  const cuanto = pago ? `, ${centavosAPesosTexto(pago.monto_centavos)}` : '';

  switch (caso) {
    case 'en_revision':
      return {
        tema: 'azulSuave',
        escena: 'pago',
        titulo: `${Nombre} está revisando tu pago`,
        bajada: `${Mes}${cuanto}. Te avisamos cuando responda.`,
        otro: ver('Ver lo que enviaste'),
      };
    case 'por_confirmar':
      return {
        tema: 'azulSuave',
        escena: 'efectivo',
        titulo: `Falta que ${arrendador ? Nombre : 'tu arrendador'} confirme`,
        bajada: `${Mes}${pago ? `${cuanto} en efectivo` : ''}. Todavía no cuenta como pagado.`,
        boton: ver('Ver cómo va'),
      };
    case 'en_desacuerdo':
      return {
        tema: 'rojoSuave',
        escena: 'versiones',
        titulo: `No coinciden en el pago de ${mes}`,
        bajada: pago?.desacuerdo ? mientrasTanto(pago, pago.desacuerdo.tipo) : 'Mira las dos versiones',
        boton: ver('Aclararlo'),
        otro: periodo.estado !== 'PAGADO' && pagar ? { ...pagar, titulo: `Pagar ${mes}` } : undefined,
      };
    case 'por_pagar':
      return {
        tema: 'ambar',
        escena: 'pagar',
        titulo: `Te toca pagar ${mes}`,
        bajada: `${falta}, hasta ${
          periodo.fechaLimite.slice(0, 10) === hoyBogota() ? 'hoy' : `el ${limite}`
        }`,
        boton: pagar,
      };
    case 'vencido':
      return {
        tema: 'rojoSuave',
        escena: 'pagar',
        titulo: `Debes ${mes}`,
        bajada: `${falta}. Se pagaba el ${limite}.`,
        boton: pagar,
      };
    case 'parcial':
      return {
        tema: 'rojoSuave',
        escena: 'pagar',
        titulo: `Te falta una parte de ${mes}`,
        bajada: `${falta}.${
          periodo.montoAprobadoCentavos > 0
            ? ` ${Nombre} ya aprobó ${centavosAPesosTexto(periodo.montoAprobadoCentavos)}.`
            : ''
        }`,
        boton: pagar,
      };
    case 'en_acuerdo':
      return {
        tema: 'azulSuave',
        escena: 'pagar',
        titulo: `${Mes} va en tu acuerdo de pago`,
        bajada: 'Se paga con las cuotas',
        boton: onVerAcuerdo ? { titulo: 'Ver el acuerdo', onPress: onVerAcuerdo } : undefined,
      };
    case 'pagado':
      return {
        tema: 'menta',
        escena: 'calma',
        titulo: `${Mes} ya está pagado`,
        bajada: proximo ? `El próximo se paga el ${diaYMes(proximo)}` : undefined,
        otro: { titulo: 'Ver el recibo', onPress: () => onVerRecibo(pago?.id ?? null) },
      };
    case 'rechazado':
      return {
        tema: 'rojoSuave',
        escena: 'pago',
        titulo: `No aprobaron tu pago de ${mes}`,
        bajada: `${Mes} sigue ${SIGUE[periodo.estado] ?? 'por pagar'}`,
        boton: ver('Ver qué pasó') ?? pagar,
      };
  }
}
