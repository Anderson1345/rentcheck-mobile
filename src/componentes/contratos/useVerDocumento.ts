import { useRef, useState } from 'react';

import type { DocumentoContrato } from '../../api/contratos';
import { detalleTecnico } from '../../api/errores';
import { archivoDeDocumento } from '../../contratos/lectura';
import { descargarYCompartir } from '../../utilidades/documentos';

export type EstadoDocumento = 'listo' | 'descargando' | 'noDisponible' | 'error';

/**
 * Ver o enviar un documento del contrato. La URL firmada caduca: la lista se vuelve a pedir justo antes de
 * descargar, y no se guarda ni se registra. Uno que se está descargando no se vuelve a pedir.
 */
export function useVerDocumento(
  contratoId: string,
  pedirLista: (contratoId: string) => Promise<DocumentoContrato[]>,
) {
  const [estados, setEstados] = useState<Record<string, EstadoDocumento>>({});
  const [fallos, setFallos] = useState<Record<string, string | null>>({});
  const enVuelo = useRef(new Set<string>());

  const poner = (docId: string, estado: EstadoDocumento) =>
    setEstados((actual) => ({ ...actual, [docId]: estado }));

  async function ver(doc: DocumentoContrato) {
    if (enVuelo.current.has(doc.id)) return;
    enVuelo.current.add(doc.id);
    poner(doc.id, 'descargando');
    setFallos((f) => ({ ...f, [doc.id]: null }));
    try {
      const fresca = (await pedirLista(contratoId)).find((d) => d.id === doc.id);
      if (!fresca?.url_firmada) {
        poner(doc.id, 'noDisponible');
        return;
      }
      const { nombre, opciones } = archivoDeDocumento(contratoId, doc, fresca.url_firmada);
      await (opciones
        ? descargarYCompartir(fresca.url_firmada, nombre, opciones)
        : descargarYCompartir(fresca.url_firmada, nombre));
      poner(doc.id, 'listo');
    } catch (falla) {
      poner(doc.id, 'error');
      setFallos((f) => ({ ...f, [doc.id]: detalleTecnico(falla) }));
    } finally {
      enVuelo.current.delete(doc.id);
    }
  }

  return {
    ver,
    estadoDe: (doc: DocumentoContrato): EstadoDocumento =>
      doc.url_firmada === null ? 'noDisponible' : (estados[doc.id] ?? 'listo'),
    /** El detalle técnico del último fallo (sin la URL). */
    falloDe: (doc: DocumentoContrato) => fallos[doc.id] ?? null,
  };
}
