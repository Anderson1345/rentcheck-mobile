// El arriendo de un mes, para cada rol: cómo va, qué recibo o comprobante lo respalda y qué se puede hacer. El estado
// y los montos son del servidor.
import type { UseQueryResult } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';

import { ErrorApi } from '../../../api/cliente';
import type { PeriodoCuenta } from '../../../api/contratos';
import type { PagoRespuesta } from '../../../api/pagos';
import type { PagoConReciboVista } from '../../../api/recibos';
import type { AlDia } from '../../../api/servicios';
import { useEstadoCuenta } from '../../../consultas/contratos';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useEstadoCuentaInquilino } from '../../../consultas/inquilino';
import { useMisPagos, useTodosLosPagosDeContrato } from '../../../consultas/pagos';
import { useRecibosInquilino } from '../../../consultas/recibos';
import { rutaCobrar } from '../../../inicio/cola';
import {
  efectivoPorConfirmar,
  pagoEnDesacuerdo,
  pagosDelMes,
} from '../../../inquilino/mesQueManda';
import { nombreDelMes } from '../../../panel/presentacion';
import { aPagarDe, debePorFuera, estaEnAcuerdo, estaEnMora, faltaDe } from '../../../pagos/cuenta';
import { diaDePeriodo, periodosReportables, textoMotivoRechazo } from '../../../pagos/reglas';
import { esDeUnMes, esperaRespuesta, situacionDe } from '../../../pagos/situacion';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { hoyBogota } from '../../../utilidades/fechas';
import { diaYMes } from '../inquilino/formato';
import type { TonoV6 } from '../Listas';
import type { Arriendo } from '../servicios/ConArriendo';
import { Tira } from '../Tira';

type ArriendoAlDia = AlDia['arriendo'];

/** Lo que hay que saber del arriendo de ese mes, venga de donde venga. */
export interface ArriendoDelMes {
  isPending: boolean;
  /** La falla que no deja decir cómo va. */
  error: unknown;
  /** Lo que no se pudo traer: el mes se ve igual, y se dice. */
  falla: { que: string; error: unknown } | null;
  /** Está pagado y su recibo no aparece, o no lo tiene porque se pagó con las cuotas de un acuerdo. */
  sinRecibo: 'NO_APARECE' | 'CON_CUOTAS' | null;
  /** `null`: el estado de cuenta no tiene ese mes. */
  periodo: PeriodoCuenta | null;
  reintentar: () => Promise<unknown>;
  /** El comprobante o el efectivo que espera una respuesta. */
  porRevisar: PagoRespuesta | null;
  /** El pago en el que no coinciden. */
  noCoincide: PagoRespuesta | null;
  /** Está en mora, según el servidor. */
  vencido: boolean;
  /** Va en un acuerdo y además debe algo que el acuerdo no cubre. */
  porFuera: boolean;
  recibos: readonly { id: string; valor: string; abrir: () => void }[];
  abrirPago: (id: string) => void;
  /** Lo que toca hacer con el arriendo de ese mes. `null`: nada. */
  accion: { testID: string; titulo: string; icono?: 'camara'; onPress: () => void } | null;
  /** Quien arrienda puede anotar lo que ya le pagaron de ese mes. */
  anotar: (() => void) | null;
  /** Lo que alguien dijo de ese mes y espera. */
  avisos: React.ReactNode;
}

const delMes = (periodos: readonly PeriodoCuenta[] | undefined, mes: string) =>
  periodos?.find((p) => p.periodo.slice(0, 7) === mes) ?? null;
type Aprobado = Pick<PagoConReciboVista, 'periodo' | 'concepto'>;
/** Lo que no es el arriendo trae un período, pero no es de ningún mes. */
const delMesQue = <T extends Aprobado>(aprobados: readonly T[] | undefined, mes: string): T[] =>
  (aprobados ?? []).filter((r) => r.periodo.slice(0, 7) === mes && esDeUnMes(r));

type Consulta = Pick<UseQueryResult, 'isLoadingError' | 'error'>;
function loQueFallo(pagos: Consulta, recibos: Consulta): ArriendoDelMes['falla'] {
  if (pagos.isLoadingError) return { que: 'los pagos de este mes', error: pagos.error };
  return recibos.isLoadingError ? { que: 'el recibo de este mes', error: recibos.error } : null;
}
const noTieneRecibo = (
  periodo: PeriodoCuenta | null,
  aprobados: readonly Aprobado[] | undefined,
  mes: string,
): ArriendoDelMes['sinRecibo'] => {
  if (periodo?.estado !== 'PAGADO' || !aprobados || delMesQue(aprobados, mes).length > 0) return null;
  // Cada cuota tiene su recibo, y no es de ningún mes.
  return aprobados.some((r) => r.concepto === 'CUOTA_ACUERDO') ? 'CON_CUOTAS' : 'NO_APARECE';
};

function NoCoinciden({ mes, onPress }: { mes: string; onPress: () => void }) {
  return (
    <Tira
      testID="mes-no-coincide"
      fondo="azulSuave"
      dibujo="balanza"
      titulo={`No coinciden en un pago de ${nombreDelMes(mes)}`}
      dato="Mira las dos versiones"
      onPress={onPress}
    />
  );
}

/** Un contrato que ya no está manda sobre lo guardado. */
const noExiste = (error: unknown) => error instanceof ErrorApi && error.status === 404;

export function useArriendoDeQuienArrienda({ contratoId }: Arriendo, mes: string): ArriendoDelMes {
  const router = useRouter();
  const cuenta = useEstadoCuenta(contratoId);
  const periodo = noExiste(cuenta.error) ? null : delMes(cuenta.data?.periodos, mes);
  const conAprobado = (periodo?.montoAprobadoCentavos ?? 0) > 0;
  const pagos = useTodosLosPagosDeContrato(
    contratoId,
    periodo !== null && (periodo.estado !== 'PAGADO' || conAprobado),
  );
  // Cada pago aprobado tiene su recibo: no hace falta pedir otra lista.
  const aprobados = pagos.data?.filter((p) => p.estado === 'APROBADO');
  useRefrescarAlEnfocar(cuenta);

  const esDelMes = (p: PagoRespuesta) => p.periodo.slice(0, 7) === mes && esDeUnMes(p);
  const porRevisar =
    periodo?.estado === 'PAGADO'
      ? null
      : (pagos.data?.find((p) => p.estado === 'PENDIENTE' && esDelMes(p)) ?? null);
  const noCoincide =
    aprobados?.find((p) => esDelMes(p) && situacionDe(p) === 'EN_DESACUERDO') ?? null;
  const vencido = periodo !== null && estaEnMora(periodo);
  const abrirPago = (id: string) => router.push({ pathname: '/pago/[id]', params: { id } });
  const anotar = () =>
    router.push({
      pathname: '/me-pago',
      params: { contratoId, periodo: `${mes}-01` },
    } as unknown as Href);
  return {
    // Hasta saber si hay un pago por revisar o en desacuerdo no se ofrece cobrar.
    isPending: cuenta.isPending || pagos.isLoading,
    error: cuenta.data === undefined || noExiste(cuenta.error) ? cuenta.error : null,
    falla: pagos.isLoadingError ? { que: 'los pagos de este mes', error: pagos.error } : null,
    sinRecibo: noTieneRecibo(periodo, aprobados, mes),
    periodo,
    reintentar: () =>
      Promise.all([
        cuenta.refetch(),
        ...(conAprobado || pagos.isLoadingError ? [pagos.refetch()] : []),
      ]),
    porRevisar,
    noCoincide,
    vencido,
    porFuera: periodo !== null && debePorFuera(periodo, cuenta.data?.acuerdo_vigente),
    recibos: delMesQue(aprobados, mes).map((p) => ({
      id: p.id,
      valor: centavosAPesosTexto(p.monto_centavos),
      abrir: () =>
        router.push({
          pathname: '/pago/[id]/recibo',
          params: { id: p.id },
        } as unknown as Href),
    })),
    abrirPago,
    accion: porRevisar
      ? {
          testID: 'revisar-pago',
          titulo: 'Revisar el pago',
          onPress: () => abrirPago(porRevisar.id),
        }
      : vencido && !noCoincide
        ? {
            testID: 'cobrar-arriendo',
            titulo: 'Cobrar',
            onPress: () => router.push(rutaCobrar(contratoId)),
          }
        : null,
    anotar:
      periodo !== null &&
      periodo.estado !== 'PAGADO' &&
      !estaEnAcuerdo(periodo) &&
      !porRevisar &&
      !noCoincide
        ? anotar
        : null,
    avisos: noCoincide ? <NoCoinciden mes={mes} onPress={() => abrirPago(noCoincide.id)} /> : null,
  };
}

export function useArriendoDeQuienVive(
  { contratoId, estado }: Arriendo,
  mes: string,
): ArriendoDelMes {
  const router = useRouter();
  const cuenta = useEstadoCuentaInquilino(contratoId);
  const periodo = noExiste(cuenta.error) ? null : delMes(cuenta.data?.periodos, mes);
  const pagos = useMisPagos(contratoId, periodo !== null);
  const conAprobado = (periodo?.montoAprobadoCentavos ?? 0) > 0;
  const recibos = useRecibosInquilino(contratoId, conAprobado);
  useRefrescarAlEnfocar(cuenta);

  const suyos = periodo ? pagosDelMes(pagos.data ?? [], periodo.periodo) : [];
  const porRevisar =
    periodo?.estado === 'PAGADO'
      ? null
      : (efectivoPorConfirmar(suyos) ?? suyos.find((p) => p.estado === 'PENDIENTE') ?? null);
  const noCoincide = pagoEnDesacuerdo(suyos);
  const porResponder = suyos.find(esperaRespuesta);
  const rechazado =
    !noCoincide && periodo?.estado !== 'PAGADO' && suyos[0]?.estado === 'RECHAZADO'
      ? suyos[0]
      : null;
  const motivo = rechazado
    ? textoMotivoRechazo(rechazado.motivo_rechazo, rechazado.mensaje_rechazo)
    : null;
  const abrirPago = (id: string) =>
    router.push({ pathname: '/enviado/[id]', params: { id, contratoId } } as unknown as Href);
  const puedePagar =
    periodo !== null &&
    periodo.estado !== 'EN_REVISION' &&
    periodosReportables([periodo], estado).length > 0 &&
    !porRevisar;
  return {
    isPending: cuenta.isPending || pagos.isLoading,
    error: cuenta.data === undefined || noExiste(cuenta.error) ? cuenta.error : null,
    falla: loQueFallo(pagos, recibos),
    sinRecibo: noTieneRecibo(periodo, recibos.data, mes),
    periodo,
    reintentar: () =>
      Promise.all([
        cuenta.refetch(),
        pagos.refetch(),
        ...(conAprobado ? [recibos.refetch()] : []),
      ]),
    porRevisar,
    noCoincide,
    vencido: periodo !== null && estaEnMora(periodo),
    porFuera: periodo !== null && debePorFuera(periodo, cuenta.data?.acuerdo_vigente),
    recibos: delMesQue(recibos.data, mes).map((r) => ({
      id: r.pago_id,
      valor: centavosAPesosTexto(r.monto_centavos),
      abrir: () =>
        router.push({
          pathname: '/mi-contrato/[id]/recibo',
          params: { id: contratoId, pagoId: r.pago_id },
        } as unknown as Href),
    })),
    abrirPago,
    accion: puedePagar
      ? {
          testID: 'pagar-arriendo',
          titulo: `Pagar ${nombreDelMes(mes)}`,
          onPress: () =>
            router.push({
              pathname: '/como-pagar',
              params: { contratoId, periodo: diaDePeriodo(periodo.periodo) },
            } as unknown as Href),
        }
      : null,
    anotar: null,
    avisos: (
      <>
        {noCoincide ? <NoCoinciden mes={mes} onPress={() => abrirPago(noCoincide.id)} /> : null}
        {porResponder ? (
          <Tira
            testID="mes-por-responder"
            fondo="azulSuave"
            dibujo="billetes"
            titulo="Te anotaron este pago"
            dato="Di si está bien"
            tono="azul"
            onPress={() => abrirPago(porResponder.id)}
          />
        ) : null}
        {rechazado ? (
          <Tira
            testID="mes-no-aprobado"
            dibujo="calendario_x"
            titulo="No aprobaron tu último envío"
            dato={motivo?.motivo ?? motivo?.mensaje ?? 'Mira qué pasó'}
            tono="rojo"
            onPress={() => abrirPago(rechazado.id)}
          />
        ) : null}
      </>
    ),
  };
}

/** Lo mismo que «al día», armado con el estado de cuenta: para un servidor que todavía no tiene el mes por servicios. */
export function arriendoDePeriodo(p: PeriodoCuenta): ArriendoAlDia {
  return {
    estado:
      p.estado === 'PAGADO' ? 'PAGADO' : p.estado === 'EN_REVISION' ? 'POR_CONFIRMAR' : 'FALTA',
    valor_centavos: aPagarDe(p),
    pagado_centavos: p.montoAprobadoCentavos,
    vence: p.fechaLimite,
    dicho_por: null,
    con_comprobante: false,
    ...(estaEnAcuerdo(p) ? { en_acuerdo: true } : {}),
  };
}

/** Ya se pasó la fecha: lo dice el servidor. Solo si no trajo ese mes se mira el día. */
export const vaTarde = (
  a: ArriendoAlDia,
  { periodo, vencido }: Pick<ArriendoDelMes, 'periodo' | 'vencido'>,
): boolean =>
  periodo ? vencido : a.vence !== null && a.vence.slice(0, 10) < hoyBogota();

/** Cómo va, debajo del valor. */
export function comoVaElArriendo(
  a: ArriendoAlDia,
  {
    porRevisar,
    noCoincide,
    vencido,
    porFuera,
    periodo,
  }: Pick<ArriendoDelMes, 'porRevisar' | 'noCoincide' | 'vencido' | 'periodo'> &
    Partial<Pick<ArriendoDelMes, 'porFuera'>>,
  { rol, pagadoEl }: { rol: Arriendo['rol']; pagadoEl?: string },
): { dato: string; tono: TonoV6 } {
  if (noCoincide) return { dato: 'No coinciden', tono: 'apoyo' };
  if (porRevisar || a.estado === 'POR_CONFIRMAR') {
    return { dato: rol === 'arrendador' ? 'Por revisar' : 'En revisión', tono: 'azul' };
  }
  switch (a.estado) {
    case 'PAGADO':
      return { dato: pagadoEl ? `Pagado el ${diaYMes(pagadoEl)}` : 'Pagado', tono: 'verde' };
    case 'FALTA': {
      const tarde = vaTarde(a, { periodo, vencido });
      if (a.en_acuerdo || (periodo && estaEnAcuerdo(periodo))) {
        return tarde
          ? {
              dato: porFuera
                ? 'Falta una parte que el acuerdo no cubre'
                : 'En un acuerdo, con una cuota vencida',
              tono: 'rojo',
            }
          : { dato: 'Se paga con las cuotas del acuerdo', tono: 'apoyo' };
      }
      const falta = periodo ? faltaDe(periodo) : (a.valor_centavos ?? 0) - a.pagado_centavos;
      const tono = tarde ? 'rojo' : 'apoyo';
      if (a.pagado_centavos > 0 && falta > 0) {
        return {
          dato: `Van ${centavosAPesosTexto(a.pagado_centavos)}. Faltan ${centavosAPesosTexto(falta)}`,
          tono,
        };
      }
      if (a.vence === null) return { dato: 'Falta', tono };
      return tarde
        ? { dato: `Falta. Era hasta el ${diaYMes(a.vence)}`, tono }
        : { dato: `Hasta el ${diaYMes(a.vence)}`, tono };
    }
    case 'NO_LE_TOCA':
      return { dato: 'Ese mes no se cobraba', tono: 'apoyo' };
    default:
      return { dato: 'Por verificar', tono: 'apoyo' };
  }
}
