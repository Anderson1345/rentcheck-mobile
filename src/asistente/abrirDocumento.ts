import { listarDocumentos } from '../api/contratos';
import { listarDocumentosInquilino } from '../api/inquilino';
import { archivoDeDocumento } from '../contratos/lectura';
import type { RolSesion } from '../sesion/tipos';
import { descargarYCompartir } from '../utilidades/documentos';

export const MENSAJE_DOCUMENTO_NO_DISPONIBLE = 'El documento no está disponible por ahora.';
export const MENSAJE_DOCUMENTO_NO_ABRIO = 'No se pudo abrir el documento. Inténtalo de nuevo.';

/**
 * Abre un documento del contrato con el mismo mecanismo de siempre (useVerDocumento): la URL firmada
 * caduca, así que se pide la lista del contrato justo al tocar y se descarga con esa URL recién pedida;
 * nunca se guarda ni se registra. Devuelve false si el documento ya no aparece o no trae URL.
 * Los errores de red o de descarga se lanzan: la pantalla los traduce.
 */
export async function abrirDocumentoDelContrato(
  rol: RolSesion,
  contratoId: string,
  documentoId: string,
  dependencias: {
    pedirLista?: typeof listarDocumentos;
    descargar?: typeof descargarYCompartir;
  } = {},
): Promise<boolean> {
  const pedirLista =
    dependencias.pedirLista ?? (rol === 'arrendador' ? listarDocumentos : listarDocumentosInquilino);
  const descargar = dependencias.descargar ?? descargarYCompartir;

  const documento = (await pedirLista(contratoId)).find((d) => d.id === documentoId);
  if (!documento?.url_firmada) return false;
  const { nombre, opciones } = archivoDeDocumento(contratoId, documento, documento.url_firmada);
  await (opciones
    ? descargar(documento.url_firmada, nombre, opciones)
    : descargar(documento.url_firmada, nombre));
  return true;
}
