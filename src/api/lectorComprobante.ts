// POST /pagos/leer-comprobante (RP20-B): la IA lee la foto del comprobante y el servidor la compara con
// lo escrito en el formulario y con lo esperado del período. Es INFORMATIVO: no guarda nada y el
// reporte sigue siendo POST /pagos.

import { api, type ArchivoSubida } from './cliente';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];

export type LecturaComprobante = Esquemas['LecturaComprobanteDto'];
export type EsperadoComprobante = Esquemas['EsperadoComprobanteDto'];
export type ReportadoComprobante = Esquemas['ReportadoComprobanteDto'];
export type ComparacionComprobante = Esquemas['ComparacionComprobanteDto'];
export type RespuestaLecturaComprobante = Esquemas['RespuestaLecturaComprobanteDto'];
export type MedioComprobante = Esquemas['MedioComprobante'];
export type CoincidenciaLectura = Esquemas['CoincidenciaLectura'];
export type SemaforoLectura = Esquemas['SemaforoLectura'];

/** El servidor solo acepta fotos (la visión no lee PDF). */
export const TIPOS_FOTO_LECTURA = ['image/jpeg', 'image/png'] as const;
/** 6 MB: límite del servidor para este endpoint (la foto comprimida pesa ~0,5 MB). */
export const TAMANO_MAXIMO_LECTURA_BYTES = 6 * 1024 * 1024;

export interface DatosLectura {
  contratoId: string;
  comprobante: ArchivoSubida;
  /** "AAAA-MM-DD", primer día del mes. */
  periodo?: string;
  montoCentavos?: number | null;
  /** "AAAA-MM-DD" en Bogotá, no futura. */
  fechaReportada?: string | null;
}

/** Envía la foto (multipart, cargador nativo) con lo que ya haya en el formulario. */
export const leerComprobante = (datos: DatosLectura) => {
  const extras: Record<string, string> = { contratoId: datos.contratoId };
  if (datos.periodo) extras.periodo = datos.periodo;
  if (typeof datos.montoCentavos === 'number' && datos.montoCentavos >= 1) {
    extras.monto_centavos = String(datos.montoCentavos);
  }
  if (datos.fechaReportada) extras.fecha_reportada = datos.fechaReportada;
  return api.subirArchivo<RespuestaLecturaComprobante>(
    '/pagos/leer-comprobante',
    'comprobante',
    datos.comprobante,
    extras,
    {
      tamanoMaximo: TAMANO_MAXIMO_LECTURA_BYTES,
      mensajes: {
        grande: 'La foto es demasiado grande para revisarla con IA (máximo 6 MB).',
        ilegible: 'No pudimos leer la foto. Elígela de nuevo.',
      },
    },
  );
};
