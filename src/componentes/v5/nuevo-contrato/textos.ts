// Textos del contrato nuevo v5 (RD5-5). Puros: se prueban sin montar nada.

import { formatearFechaLarga } from '../../../utilidades/fechas';

/** El primer cobro se explica como regla: la app no calcula su fecha (decisión 2 del LEEME v5). */
export const REGLA_PRIMER_COBRO =
  'Se cobra el arriendo completo, sin dividir por días. El primer cobro es el primer día de pago desde que empieza el contrato.';

export const NOTA_EFECTIVO =
  'Cuando te pague, tú registras el pago y el recibo le llega al inquilino.';

export const AVISO_PLANTILLAS =
  'Las plantillas de RentCheck son modelos. Verifica que el contrato se ajuste a tu caso antes de firmarlo.';

export const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0] ?? '';

/** Cómo se escribe la llave del perfil en los datos de recaudo del contrato. */
export const textoDeLlave = (llave: string) => `Llave Bre-B: ${llave}`;

/** El mismo mensaje que comparte la pantalla de código de acceso (CodigoAcceso). */
export function mensajeDeCodigo(nombre: string, codigo: string, expiraEn: string): string {
  return `Hola ${nombre}, te invito a RentCheck para tu contrato de arriendo. Descarga la app y actívalo con el código ${codigo}. Vence el ${formatearFechaLarga(expiraEn)}.`;
}
