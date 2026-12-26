// Lo que espera respuesta de quien vive ahí, en orden: primero lo que le anotaron, después lo que no coincide. Sale de
// la lista de contratos; un servidor viejo no lo manda y no hay nada que mostrar.
import type { Href } from 'expo-router';

import type { ResumenActa } from '../api/entrega';
import type { ContratoInquilinoDetalle, ContratoInquilinoResumen } from '../api/inquilino';
import type { MiArriendoResumen } from '../api/miArriendo';
import { rutaAcuerdo } from '../componentes/v6/acuerdos/rutas';
import type { NombreDibujo, NombreEscena } from '../componentes/v6/dibujos';
import { rutaPropia } from '../componentes/v6/propio/rutas';
import { rutaArriendo } from '../componentes/v6/servicios/ConArriendo';
import { nombreDeActa } from '../entrega/textos';
import { rutaPagarAparte } from '../pagos/errorConDestino';
import type { TemaV6 } from '../tema';
import type { ConceptoPago } from '../api/pagos';
import { conMayuscula, mesDelPeriodo } from '../pagos/presentacion';
import { queCubre } from '../pagos/situacion';
import { textoServicio } from '../servicios/textos';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';

export interface PendienteInquilino {
  clave: string;
  dibujo: NombreDibujo;
  /** Null: no es un solo pago (el saldo de antes, varios a la vez). */
  pagoId: string | null;
  titulo: string;
  detalle: string;
  /** A dónde se responde. */
  ruta: Href;
  /** Cómo se dice cuando es lo primero del inicio. */
  escena: { escena: NombreEscena; titulo: string; bajada: string; boton: string; tema?: TemaV6 };
  /** Una franja roja: ya se venció. */
  vencido?: boolean;
}

export interface ParteDelInicio {
  facturaId: string;
  dibujo: NombreDibujo;
  titulo: string;
  detalle: string;
}

/** Su parte de los recibos que se reparten. Va después del arriendo del mes: no lo desplaza. */
export const partesPorDar = (
  contrato: Pick<ContratoInquilinoResumen, 'pendientes'>,
): ParteDelInicio[] =>
  (contrato.pendientes?.partes_por_dar?.elementos ?? []).map((p) => ({
    facturaId: p.factura_id,
    dibujo: textoServicio(p.servicio).dibujo,
    titulo: `Tu parte ${textoServicio(p.servicio).de}, ${mesDelPeriodo(`${p.mes}-01`)}`,
    detalle: `Faltan ${centavosAPesosTexto(p.falta_centavos)}${
      p.vence ? `. El recibo se paga hasta el ${formatearFechaLarga(p.vence)}` : ''
    }`,
  }));

/** Un servidor de antes no manda el concepto: sin mes, era el saldo de antes. */
const queCubreElPendiente = (p: { mes: string | null; concepto?: ConceptoPago }): string =>
  p.mes
    ? mesDelPeriodo(`${p.mes}-01`)
    : queCubre({
        concepto: p.concepto && p.concepto !== 'CANON' ? p.concepto : 'SALDO_ANTERIOR',
        periodo: '',
      });

export function pendientesDe(
  contrato: Pick<ContratoInquilinoResumen, 'id' | 'pendientes'>,
  quien: string | null,
  /** Lo que lleva por su cuenta: una invitación tomada también espera su respuesta. */
  propios: readonly MiArriendoResumen[] = [],
  /** Las versiones de la entrega, si ya se saben: solo la última se puede responder. */
  actas?: readonly ResumenActa[],
  /** Del contrato. El servidor no la cuenta entre los pendientes, pero también espera respuesta. */
  terminacion?: ContratoInquilinoDetalle['terminacion_anticipada'],
): PendienteInquilino[] {
  const { pendientes } = contrato;
  const h = (pathname: string, params: Record<string, string> = {}) =>
    ({ pathname, params }) as unknown as Href;
  const abrirPago = (id: string) => h('/enviado/[id]', { id, contratoId: contrato.id });
  const Quien = quien ?? 'Tu arrendador';
  const anotados = (pendientes?.pagos_anotados_sin_responder?.elementos ?? []).map(
    (p): PendienteInquilino => {
      const cubre = queCubreElPendiente(p);
      const valor = centavosAPesosTexto(p.monto_centavos);
      return {
        clave: p.pago_id,
        dibujo: 'billetes',
        pagoId: p.pago_id,
        titulo: `${conMayuscula(cubre)}: te anotaron ${valor}`,
        detalle: 'Di si está bien',
        ruta: abrirPago(p.pago_id),
        escena: {
          escena: p.medio === 'EFECTIVO' ? 'efectivo' : 'pago',
          titulo: `${Quien} anotó que pagaste ${cubre}`,
          bajada: `${valor}${p.medio === 'EFECTIVO' ? ' en efectivo' : ''}. Di si está bien.`,
          boton: 'Responder',
        },
      };
    },
  );
  // El servidor manda hasta cinco, con cuántos son de verdad.
  const cuantosAnotados = Math.max(anotados.length, pendientes?.pagos_anotados_sin_responder?.cantidad ?? 0);
  const desacuerdos = (pendientes?.desacuerdos_abiertos?.elementos ?? []).map(
    (d): PendienteInquilino => ({
      clave: d.desacuerdo_id,
      dibujo: 'balanza',
      pagoId: d.pago_id,
      titulo: d.pago_id ? 'No coinciden en un pago' : 'No coinciden en el saldo de antes',
      detalle: 'Mira las dos versiones',
      ruta: d.pago_id ? abrirPago(d.pago_id) : h('/mi-contrato/[id]/saldo', { id: contrato.id }),
      escena: {
        escena: 'versiones',
        titulo: d.pago_id ? 'No coinciden en un pago' : 'No coinciden en el saldo de antes',
        bajada: 'Mira las dos versiones y agrega lo que falte',
        boton: 'Aclararlo',
      },
    }),
  );
  const deuna = (
    datos: Pick<PendienteInquilino, 'clave' | 'dibujo' | 'titulo' | 'detalle' | 'ruta'>,
    escena: PendienteInquilino['escena'],
  ): PendienteInquilino => ({ ...datos, pagoId: null, escena });
  const arriendo = { rol: 'inquilino', contratoId: contrato.id } as const;

  return [
    ...(cuantosAnotados > 1 ? [variosAnotados(cuantosAnotados)] : anotados),
    ...desacuerdos,
    ...cuotas(),
    ...(pendientes?.acuerdos_por_responder?.elementos ?? []).map((a) => {
      const titulo =
        a.que === 'TERMINAR'
          ? `${Quien} quiere terminar el acuerdo`
          : `${Quien} te propuso un acuerdo de pago`;
      const detalle = 'Mira si te sirve';
      return deuna(
        {
          clave: a.acuerdo_id,
          dibujo: 'calendario',
          titulo,
          detalle,
          ruta: rutaAcuerdo(arriendo, a.acuerdo_id),
        },
        { escena: 'decidir', titulo, bajada: detalle, boton: 'Responder' },
      );
    }),
    ...(pendientes?.anulaciones_por_responder?.elementos ?? []).map((a) => {
      const titulo = `${Quien} pide anular un paz y salvo`;
      const detalle = 'Solo se anula si dices que sí';
      return deuna(
        {
          clave: a.anulacion_id,
          dibujo: 'medalla',
          titulo,
          detalle,
          ruta: rutaArriendo(arriendo, 'anular-paz', { documentoId: a.documento_id }),
        },
        { escena: 'decidir', titulo, bajada: detalle, boton: 'Mirarlo' },
      );
    }),
    ...entregas().map((e) => {
      const titulo = `${Quien} te mandó las fotos de la ${nombreDeActa(e.momento).toLowerCase()}`;
      const detalle = 'Mira las fotos y di si estás de acuerdo';
      return deuna(
        {
          clave: e.acta_id,
          dibujo: 'llave',
          titulo,
          detalle,
          ruta: rutaArriendo(arriendo, 'acta', { actaId: e.acta_id }),
        },
        { escena: 'salida', titulo, bajada: detalle, boton: 'Mirarlas' },
      );
    }),
    ...(pendientes?.cobros_por_responder?.elementos ?? []).map((c) => {
      const titulo =
        c.que === 'QUITAR_DESCUENTO'
          ? `${Quien} pide quitar un descuento`
          : c.sentido === 'SE_LE_DESCUENTA'
            ? `${Quien} te ofrece un descuento`
            : `${Quien} te propone pagar un arreglo`;
      const detalle = `${centavosAPesosTexto(c.valor_centavos)}. Di si estás de acuerdo`;
      return deuna(
        {
          clave: c.cobro_id,
          dibujo: 'monedas',
          titulo,
          detalle,
          ruta: h('/solicitud/[id]/cobro', { id: c.solicitud_id, cobroId: c.cobro_id }),
        },
        { escena: 'arreglo', titulo, bajada: detalle, boton: 'Responder' },
      );
    }),
    ...pideTerminar(),
    ...arreglos(),
    ...propios
      .filter((a) => a.estado === 'ACTIVO' && a.invitacion?.estado === 'TOMADA')
      .map((a) => {
        const titulo = 'Alguien tomó tu invitación';
        const detalle = 'Di si es quien te arrienda';
        return deuna(
          {
            clave: a.invitacion?.id ?? a.id,
            dibujo: 'sobre',
            titulo,
            detalle,
            ruta: rutaPropia(a.id, 'quien-arrienda'),
          },
          { escena: 'decidir', titulo, bajada: detalle, boton: 'Mirarlo' },
        );
      }),
  ];

  /** El servidor sigue contando las versiones viejas que nadie respondió, aunque ya haya otra. */
  function entregas() {
    const todas = pendientes?.entregas_por_responder?.elementos ?? [];
    return todas.filter((e) =>
      actas
        ? actas.some((a) => a.id === e.acta_id && a.es_la_ultima)
        : !todas.some((x) => x.momento === e.momento && x.version > e.version),
    );
  }

  /** La más vieja es la que se paga primero: con varias, una sola franja que lleva a esa. */
  function cuotas(): PendienteInquilino[] {
    const vencidas = pendientes?.cuotas_vencidas?.elementos ?? [];
    if (vencidas.length === 0) return [];
    const primera = vencidas.reduce((a, b) => (b.numero < a.numero ? b : a));
    const falta = centavosAPesosTexto(primera.falta_centavos);
    const n = Math.max(vencidas.length, pendientes?.cuotas_vencidas?.cantidad ?? 0);
    const titulo =
      n === 1 ? `La cuota ${primera.numero} está vencida` : `Tienes ${n} cuotas vencidas`;
    const detalle =
      n === 1
        ? `Faltan ${falta}. Era hasta el ${formatearFechaLarga(primera.vence)}`
        : `Empieza por la ${primera.numero}. Faltan ${falta}`;
    return [
      {
        ...deuna(
          {
            clave: 'cuotas-vencidas',
            dibujo: 'calendario_x',
            titulo,
            detalle,
            ruta: rutaPagarAparte('inquilino', contrato.id, { cuotaId: primera.cuota_id }),
          },
          { tema: 'rojoSuave', escena: 'pagar', titulo, bajada: detalle, boton: 'Pagar la cuota' },
        ),
        vencido: true,
      },
    ];
  }

  function pideTerminar(): PendienteInquilino[] {
    if (terminacion?.estado !== 'SOLICITADA' || terminacion.solicitada_por !== 'ARRENDADOR') return [];
    const titulo = `${Quien} quiere terminar el contrato antes`;
    const detalle = terminacion.fecha_efectiva
      ? `Sería el ${formatearFechaLarga(terminacion.fecha_efectiva)}. Tú decides si aceptas`
      : 'Tú decides si aceptas';
    return [
      deuna(
        {
          clave: 'terminacion',
          dibujo: 'caja',
          titulo,
          detalle,
          ruta: h('/mi-contrato/[id]/terminacion', { id: contrato.id }),
        },
        { escena: 'salida', titulo, bajada: detalle, boton: 'Responder' },
      ),
    ];
  }

  function arreglos(): PendienteInquilino[] {
    const resueltos = pendientes?.arreglos_por_responder?.elementos ?? [];
    return resueltos.map((a) => {
      const titulo = '¿Quedó bien el arreglo?';
      const detalle = `${Quien} dice que ya se hizo`;
      return deuna(
        {
          clave: a.solicitud_id,
          dibujo: 'herramientas',
          titulo,
          detalle,
          ruta: h('/solicitud/[id]', { id: a.solicitud_id }),
        },
        { escena: 'arreglo', titulo, bajada: detalle, boton: 'Responder' },
      );
    });
  }

  /** Con varios se responde de una vez, en su lista. */
  function variosAnotados(n: number): PendienteInquilino {
    const titulo = `${Quien} anotó ${n} pagos tuyos`;
    return {
      clave: 'pagos-anotados',
      dibujo: 'billetes',
      pagoId: null,
      titulo,
      detalle: 'Di si están bien',
      ruta: h('/mi-contrato/[id]/pagos-anotados', { id: contrato.id }),
      escena: { escena: 'pago', titulo, bajada: 'Di si están bien.', boton: 'Mirarlos' },
    };
  }
}
