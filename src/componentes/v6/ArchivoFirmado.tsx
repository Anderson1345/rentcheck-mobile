// Una foto o un PDF que guarda el servidor (la factura de un arreglo, una carta, un acta). La URL firmada es sensible y
// caduca: ANTES de abrirlo se vuelve a pedir, solo vive en memoria y ningún error la repite.
import { useRef, useState } from 'react';

import type { TipoArchivoComprobante } from '../../pagos/comprobante';
import { descargarYCompartir } from '../../utilidades/documentos';
import { Aviso } from '../Aviso';
import { VisorImagen } from '../VisorImagen';

export interface ArchivoFresco {
  url: string | null | undefined;
  tipo: TipoArchivoComprobante;
}

interface Props {
  /** Vuelve a pedir el recurso y entrega su archivo con la URL FRESCA (null si ya no existe). */
  obtenerFresco: () => Promise<ArchivoFresco | null>;
  /** Qué es: «Factura del arreglo». */
  descripcion: string;
  /** Con qué nombre se comparte el PDF, sin datos de nadie. */
  nombre: string;
}

const MENSAJE_NO_SE_PUDO = 'No pudimos abrir el archivo. Inténtalo de nuevo.';
const NO_DISPONIBLE = 'Ese archivo ya no está disponible.';

/**
 * Quien lo usa pone lo que se toca y, al lado, `vista`: la foto en grande o por qué no abrió. El PDF se abre con la hoja
 * del teléfono.
 */
export function useArchivoFirmado({ obtenerFresco, descripcion, nombre }: Props) {
  const [foto, setFoto] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Un toque a la vez: pedirlo y descargarlo tardan.
  const enCurso = useRef(false);

  async function abrir() {
    if (enCurso.current) return;
    enCurso.current = true;
    setTrabajando(true);
    setError(null);
    try {
      const fresco = await obtenerFresco();
      if (!fresco?.url) setError(NO_DISPONIBLE);
      else if (fresco.tipo === 'IMAGEN') setFoto(fresco.url);
      else {
        const esPdf = fresco.tipo === 'PDF';
        await descargarYCompartir(
          fresco.url,
          `${nombre}${esPdf ? '.pdf' : ''}`,
          esPdf
            ? { titulo: descripcion, mimeType: 'application/pdf' }
            : { titulo: descripcion, mimeType: '*/*', uti: 'public.data' },
        );
      }
    } catch {
      // El error nativo puede traer la URL en su texto: siempre el mismo mensaje.
      setError(MENSAJE_NO_SE_PUDO);
    } finally {
      enCurso.current = false;
      setTrabajando(false);
    }
  }

  const vista = (
    <>
      {error ? <Aviso mensaje={error} /> : null}
      <VisorImagen
        visible={foto !== null}
        uri={foto}
        descripcion={descripcion}
        cachePolicy="memory"
        onCerrar={() => setFoto(null)}
        onError={() => {
          setFoto(null);
          setError(MENSAJE_NO_SE_PUDO);
        }}
      />
    </>
  );
  return { abrir: () => void abrir(), trabajando, vista };
}
