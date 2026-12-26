// Lo que espera respuesta de quien vive ahí, en orden: primero lo que le anotaron, después lo que no coincide. Sale de
// la lista de contratos; un servidor viejo no lo manda y no hay nada que mostrar.
import type { ContratoInquilinoResumen } from '../api/inquilino';
import type { NombreDibujo, NombreEscena } from '../componentes/v6/dibujos';
import type { ConceptoPago } from '../api/pagos';
import { conMayuscula, mesDelPeriodo } from '../pagos/presentacion';
import { queCubre } from '../pagos/situacion';
import { textoServicio } from '../servicios/textos';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';

export interface PendienteInquilino {
  clave: string;
  dibujo: NombreDibujo;
  /** Null: el saldo de antes. */
  pagoId: string | null;
  titulo: string;
  detalle: string;
  /** Cómo se dice cuando es lo primero del inicio. */
  escena: { escena: NombreEscena; titulo: string; bajada: string; boton: string };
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
    : queCubre({ concepto: p.concepto && p.concepto !== 'CANON' ? p.concepto : 'SALDO_ANTERIOR', periodo: '' });

export function pendientesDe(
  contrato: Pick<ContratoInquilinoResumen, 'pendientes'>,
  quien: string | null,
): PendienteInquilino[] {
  const { pendientes } = contrato;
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
        escena: {
          escena: p.medio === 'EFECTIVO' ? 'efectivo' : 'pago',
          titulo: `${Quien} anotó que pagaste ${cubre}`,
          bajada: `${valor}${p.medio === 'EFECTIVO' ? ' en efectivo' : ''}. Di si está bien.`,
          boton: 'Responder',
        },
      };
    },
  );
  const desacuerdos = (pendientes?.desacuerdos_abiertos?.elementos ?? []).map(
    (d): PendienteInquilino => ({
      clave: d.desacuerdo_id,
      dibujo: 'balanza',
      pagoId: d.pago_id,
      titulo: d.pago_id ? 'No coinciden en un pago' : 'No coinciden en el saldo de antes',
      detalle: 'Mira las dos versiones',
      escena: {
        escena: 'versiones',
        titulo: d.pago_id ? 'No coinciden en un pago' : 'No coinciden en el saldo de antes',
        bajada: 'Mira las dos versiones y agrega lo que falte',
        boton: 'Aclararlo',
      },
    }),
  );
  return [...anotados, ...desacuerdos];
}
