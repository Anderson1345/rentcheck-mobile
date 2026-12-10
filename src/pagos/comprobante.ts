// Abrir el comprobante de un pago como archivo (PDF o tipo desconocido). La URL firmada caduca y es
// sensible: quien llama la acaba de pedir al servidor, aquí solo se descarga y se comparte; nunca se
// guarda ni se registra. Lo usan ComprobantePago (v2) y la mesa de Revisar comprobante (v5).

import { descargarYCompartir } from '../utilidades/documentos';

export type TipoArchivoComprobante = 'IMAGEN' | 'PDF' | null;

export const MENSAJE_COMPROBANTE_NO_SE_PUDO = 'No pudimos abrir el comprobante. Inténtalo de nuevo.';

/** Descarga el comprobante con la URL fresca y abre la hoja de compartir del sistema. */
export function compartirComprobante(
  pagoId: string,
  urlFresca: string,
  tipo: TipoArchivoComprobante,
): Promise<void> {
  const esPdf = tipo === 'PDF';
  return descargarYCompartir(
    urlFresca,
    `comprobante-${pagoId}${esPdf ? '.pdf' : ''}`,
    esPdf
      ? { titulo: 'Compartir comprobante', mimeType: 'application/pdf' }
      : { titulo: 'Compartir comprobante', mimeType: '*/*', uti: 'public.data' },
  );
}
