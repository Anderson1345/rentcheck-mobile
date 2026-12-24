// Lo que comparten los recibos y el paz y salvo de los dos roles (N1-A): descargar y compartir, comprobar que es
// auténtico y la huella corta. La URL firmada caduca: cada descarga vuelve a pedir el recurso justo antes y nunca se
// guarda, ni se registra.

import * as Linking from 'expo-linking';
import { useRef, useState } from 'react';

import { mensajeDeError } from '../../api/errores';
import { descargarYCompartir, ErrorDescarga } from '../../utilidades/documentos';

export const MENSAJE_SIN_ARCHIVO =
  'Archivo no disponible por ahora. Intenta de nuevo en unos minutos.';
const MENSAJE_DESCARGA_FALLIDA = 'No pudimos descargar el documento. Inténtalo de nuevo.';
const MENSAJE_ENLACE_FALLIDO = 'No pudimos abrir el enlace de verificación.';

/** Los primeros 12 caracteres de la huella SHA-256: lo que se ve; la huella completa se copia. */
export const huellaCorta = (huella: string) => `${huella.slice(0, 12)}…`;

/** Abre el enlace público de verificación (el del código QR) en el navegador. */
export async function abrirVerificacion(url: string): Promise<string | null> {
  try {
    await Linking.openURL(url);
    return null;
  } catch {
    return MENSAJE_ENLACE_FALLIDO;
  }
}

/**
 * Descargar y compartir un documento emitido. `pedir` vuelve a pedir el recurso justo antes (la URL
 * firmada es temporal): una descarga a la vez; sin URL, un mensaje claro; cualquier fallo es el mismo
 * mensaje (el error nativo puede traer la URL en su texto y no se muestra).
 */
export function useDescarga() {
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const enVuelo = useRef(false);

  async function descargar<T extends { url_firmada: string | null }>(
    pedir: () => Promise<T>,
    nombreArchivo: (fresco: T) => string,
    titulo: 'Compartir recibo' | 'Compartir paz y salvo',
  ): Promise<void> {
    if (enVuelo.current) return;
    enVuelo.current = true;
    setOcupado(true);
    setMensaje(null);
    try {
      const fresco = await pedir();
      if (!fresco.url_firmada) {
        setMensaje(MENSAJE_SIN_ARCHIVO);
        return;
      }
      await descargarYCompartir(fresco.url_firmada, nombreArchivo(fresco), { titulo });
    } catch (falla) {
      setMensaje(falla instanceof ErrorDescarga ? MENSAJE_DESCARGA_FALLIDA : mensajeDeError(falla));
    } finally {
      enVuelo.current = false;
      setOcupado(false);
    }
  }

  return { ocupado, mensaje, descargar };
}

/** `recibo-R-000123.pdf` */
export const nombreArchivoRecibo = (etiqueta: string) => `recibo-${etiqueta}.pdf`;
