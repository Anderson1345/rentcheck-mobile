// Textos del contrato nuevo v5 (RD5-5). Puros: se prueban sin montar nada.

import type { VistaPreviaPrimerCobro } from '../../../api/contratos';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaLarga } from '../../../utilidades/fechas';

/** El primer cobro se explica como regla: la app no calcula su fecha (decisión 2 del LEEME v5). */
export const REGLA_PRIMER_COBRO =
  'Se cobra el arriendo completo, sin dividir por días. El primer cobro es el primer día de pago desde que empieza el contrato.';

/** El primer cobro que calculó el servidor; mientras no se sepa, la regla. */
export const textoPrimerCobro = (cobro: VistaPreviaPrimerCobro | undefined) =>
  cobro
    ? `Primer cobro: ${formatearFechaLarga(cobro.fecha_limite)} · ${centavosAPesosTexto(cobro.monto_centavos)}. Se cobra completo, sin dividir por días.`
    : REGLA_PRIMER_COBRO;

/** Quién hace qué cuando llegue el pago (regla 12): vale para cualquier forma de pago. */
export const notaDePago = (nombre: string) =>
  `Cuando te pague, ${nombre} sube el comprobante en RentCheck y tú lo apruebas.`;

export const AVISO_PLANTILLAS =
  'Las plantillas de RentCheck son modelos. Verifica que el contrato se ajuste a tu caso antes de firmarlo.';

export const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] ?? '';

/** Cómo se escribe la llave del perfil en los datos de recaudo del contrato. */
export const textoDeLlave = (llave: string) => `Llave Bre-B: ${llave}`;

/** El mismo mensaje que comparte la pantalla de código de acceso (CodigoAcceso). */
export function mensajeDeCodigo(nombre: string, codigo: string, expiraEn: string): string {
  return `Hola ${nombre}, te invito a RentCheck para tu contrato de arriendo. Descarga la app y actívalo con el código ${codigo}. Vence el ${formatearFechaLarga(expiraEn)}.`;
}
