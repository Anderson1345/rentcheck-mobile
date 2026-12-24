import type { Href } from 'expo-router';

import type { AccionAsistente } from '../api/asistente';
import type { RolSesion } from '../sesion/tipos';

// Botones del asistente. Los arma el SERVIDOR; la app solo los ejecuta con las pantallas y los endpoints
// que ya existen. Aquí se decide, por rol, a qué lleva cada `destino.objeto`. Función pura: no consulta
// nada. Un destino que no existe para ese rol, que no trae el id que necesita o que esta versión no
// conoce NO falla: el botón simplemente no se muestra.

export const MAXIMO_ACCIONES = 5;

/** Abre una pantalla de la app. */
export interface AccionDeRuta {
  tipo: 'ruta';
  href: Href;
}

/**
 * Abre un documento del contrato con el mecanismo de siempre (descargarYCompartir): la URL firmada se
 * pide al tocar, a la lista del contrato, y nunca se guarda.
 */
export interface AccionDeDocumento {
  tipo: 'documento';
  contratoId: string;
  documentoId: string;
}

export type DestinoEjecutable = AccionDeRuta | AccionDeDocumento;

/** Lo que pinta la pantalla: la etiqueta del servidor, una clave única y qué hacer al tocar. */
export type AccionPreparada = DestinoEjecutable & { clave: string; etiqueta: string };

type Destino = AccionAsistente['destino'];

/** Id usable: texto no vacío. Cualquier otra cosa (ausente, vacío, de otro tipo) cuenta como faltante. */
function idDe(valor: unknown): string | null {
  return typeof valor === 'string' && valor.trim() !== '' ? valor : null;
}

const ETIQUETA_POR_DEFECTO: Record<string, string> = {
  CONTRATO: 'Abrir contrato',
  ESTADO_CUENTA: 'Ver estado de cuenta',
  PAGO: 'Ver pago',
  RECIBO: 'Ver recibo',
  PAZ_Y_SALVO: 'Ver paz y salvo',
  DOCUMENTO_CONTRATO: 'Abrir documento',
};

const ruta = (href: Href): AccionDeRuta => ({ tipo: 'ruta', href });

/**
 * A dónde lleva el destino de una acción para un rol, o null si no se puede abrir.
 *
 * Rutas existentes de cada rol (los dos grupos no pueden compartir URL):
 *  - arrendador: /contrato/[id], /contrato/[id]/estado-cuenta, /pago/[id] (aquí vive también el recibo
 *    del pago), /contrato/[id]/documentos, /contrato/[id]/paz-y-salvo;
 *  - inquilino: /mi-contrato/[id], /mi-contrato/[id]/paz-y-salvo y los enlaces viejos
 *    /mi-contrato/[id]/estado-cuenta y /mi-contrato/[id]/recibos, que llevan a Mis pagos o al recibo. El
 *    inquilino NO tiene detalle de un pago (B-65): PAGO no existe para él.
 */
export function destinoDeAccion(accion: AccionAsistente, rol: RolSesion): DestinoEjecutable | null {
  const destino = (accion?.destino ?? {}) as Partial<Destino>;
  const contratoId = idDe(destino.contratoId);
  const pagoId = idDe(destino.pagoId);
  const documentoId = idDe(destino.documentoId);
  const arrendador = rol === 'arrendador';

  switch (destino.objeto) {
    case 'CONTRATO':
      if (!contratoId) return null;
      return ruta(
        arrendador
          ? { pathname: '/contrato/[id]', params: { id: contratoId } }
          : { pathname: '/mi-contrato/[id]', params: { id: contratoId } },
      );

    case 'ESTADO_CUENTA':
      if (!contratoId) return null;
      return ruta(
        arrendador
          ? { pathname: '/contrato/[id]/estado-cuenta', params: { id: contratoId } }
          : { pathname: '/mi-contrato/[id]/estado-cuenta', params: { id: contratoId } },
      );

    case 'PAGO':
      if (!arrendador || !pagoId) return null;
      return ruta({ pathname: '/pago/[id]', params: { id: pagoId } });

    case 'RECIBO':
      if (arrendador) {
        return pagoId ? ruta({ pathname: '/pago/[id]', params: { id: pagoId } }) : null;
      }
      if (!contratoId) return null;
      return ruta({
        pathname: '/mi-contrato/[id]/recibos',
        params: pagoId ? { id: contratoId, pagoId } : { id: contratoId },
      });

    case 'PAZ_Y_SALVO':
      if (!contratoId) return null;
      return ruta(
        arrendador
          ? { pathname: '/contrato/[id]/paz-y-salvo', params: { id: contratoId } }
          : ({
              pathname: '/mi-contrato/[id]/paz-y-salvo',
              params: { id: contratoId },
            } as unknown as Href),
      );

    case 'DOCUMENTO_CONTRATO':
      if (!contratoId || !documentoId) return null;
      return { tipo: 'documento', contratoId, documentoId };

    default:
      // Un objeto nuevo del servidor: sin botón hasta que la app lo conozca.
      return null;
  }
}

/** Identifica un destino: dos caminos a la misma pantalla tienen la misma clave. */
export function claveDe(destino: DestinoEjecutable): string {
  return destino.tipo === 'documento'
    ? `documento|${destino.contratoId}|${destino.documentoId}`
    : `ruta|${JSON.stringify(destino.href)}`;
}

/**
 * Los botones que se pintan: en el orden del servidor, sin los que no se pueden abrir en este rol, sin
 * duplicados (el mismo destino cuenta una vez, aunque cambie la etiqueta o el objeto) y como máximo 5.
 * `yaVisibles`: claves de destinos que ya abre una fila de una tarjeta; no se repiten como botón.
 */
export function prepararAcciones(
  acciones: readonly AccionAsistente[] | undefined,
  rol: RolSesion,
  yaVisibles: Iterable<string> = [],
): AccionPreparada[] {
  if (!Array.isArray(acciones)) return [];
  const vistas = new Set<string>(yaVisibles);
  const salida: AccionPreparada[] = [];

  for (const accion of acciones) {
    const destino = destinoDeAccion(accion, rol);
    if (!destino) continue;
    const clave = claveDe(destino);
    if (vistas.has(clave)) continue;
    vistas.add(clave);

    const etiqueta =
      typeof accion.etiqueta === 'string' && accion.etiqueta.trim() !== ''
        ? accion.etiqueta.trim()
        : (ETIQUETA_POR_DEFECTO[accion.destino.objeto] ?? 'Abrir');
    salida.push({ ...destino, clave, etiqueta });
    if (salida.length === MAXIMO_ACCIONES) break;
  }
  return salida;
}
