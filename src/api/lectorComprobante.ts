// POST /pagos/leer-comprobante (RP20-B): la IA lee la foto del comprobante y el servidor la compara con
// lo escrito en el formulario y con lo esperado del período. Es INFORMATIVO: no guarda nada y el
// reporte sigue siendo POST /pagos.
//
// TODO regenerar con api:tipos tras publicar backend: el backend publicado aún no expone este endpoint,
// así que tipos.gen.ts no lo trae. Estos tipos copian a mano RespuestaLecturaComprobanteDto
// (rentcheck-backend/src/pago/lector-comprobante/dto/lectura-comprobante-respuesta.dto.ts).

import { api, type ArchivoSubida } from './cliente';

export type MedioComprobante =
  | 'NEQUI'
  | 'DAVIPLATA'
  | 'BREB'
  | 'PSE'
  | 'BANCOLOMBIA'
  | 'TRANSFERENCIA_OTRO'
  | 'CONSIGNACION'
  | 'DESCONOCIDO';

export type CoincidenciaLectura = 'IGUAL' | 'DIFIERE' | 'SIN_DATO';
export type SemaforoLectura = 'VERDE' | 'AMARILLO' | 'ROJO' | 'SIN_LECTURA';

export interface LecturaComprobante {
  monto_centavos: number | null;
  /** "AAAA-MM-DD" (America/Bogota). */
  fecha: string | null;
  medio: MedioComprobante | null;
  numero_aprobacion: string | null;
  referencia: string | null;
  /** true si al menos el monto o la fecha vienen con valor. */
  legible: boolean;
}

export interface EsperadoComprobante {
  /** "AAAA-MM-DD", primer día del mes. */
  periodo: string;
  /** Saldo pendiente del período. */
  monto_centavos: number;
  referencia: string;
  fecha: null;
}

export interface ReportadoComprobante {
  monto_centavos: number | null;
  fecha: string | null;
}

export interface ComparacionComprobante {
  monto: CoincidenciaLectura;
  fecha: CoincidenciaLectura;
  referencia: CoincidenciaLectura;
}

export interface RespuestaLecturaComprobante {
  lectura: LecturaComprobante;
  esperado: EsperadoComprobante;
  reportado: ReportadoComprobante | null;
  /** null cuando el semáforo es SIN_LECTURA. */
  comparacion: ComparacionComprobante | null;
  semaforo: SemaforoLectura;
  /** MONTO_/FECHA_/REFERENCIA_ + NO_COINCIDE o SIN_DATO; con SIN_LECTURA, textos libres del servidor. */
  motivos: string[];
  desde_cache: boolean;
}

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
