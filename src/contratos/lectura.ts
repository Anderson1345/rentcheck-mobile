// Lectura de contratos: filtros, búsqueda y textos de la lista (R2-B), etiquetas de documentos y vigencia
// del código. Los estados (del contrato y de pago) los da el servidor; aquí solo se agrupan y se nombran.

import type {
  ContratoResumen,
  TipoDocumentoContrato,
} from '../api/contratos';

/** Los grupos con los que puede llegar un enlace a la lista (`?filtro=`). */
export type FiltroContratos =
  'ACTIVOS' | 'EN_MORA' | 'SIN_VINCULAR' | 'PROGRAMADOS' | 'FINALIZADOS';

type EstadoLista = ContratoResumen['estado'];

/** Contratos que ya terminaron: no generan más períodos (los PROGRAMADO no están aquí). */
const CERRADOS: readonly EstadoLista[] = ['VENCIDO', 'TERMINADO_ANTICIPADAMENTE', 'CANCELADO'];

export const esCerrado = (c: Pick<ContratoResumen, 'estado'>) => CERRADOS.includes(c.estado);
/** PROXIMO_A_VENCER es un estado heredado del enum: se trata como ACTIVO. */
export const esActivo = (c: Pick<ContratoResumen, 'estado'>) =>
  c.estado === 'ACTIVO' || c.estado === 'PROXIMO_A_VENCER';

/** Se filtra en la app; el orden es el del servidor (más reciente primero). */
export function filtrarContratos(
  contratos: ContratoResumen[],
  filtro: FiltroContratos,
): ContratoResumen[] {
  switch (filtro) {
    case 'ACTIVOS':
      return contratos.filter((c) => esActivo(c) && c.vinculado);
    case 'SIN_VINCULAR':
      return contratos.filter((c) => esActivo(c) && !c.vinculado);
    case 'PROGRAMADOS':
      return contratos.filter((c) => c.estado === 'PROGRAMADO');
    case 'EN_MORA':
      return contratos.filter((c) => c.estado_pago === 'EN_MORA');
    case 'FINALIZADOS':
      return contratos.filter(esCerrado);
  }
}

/** Minúsculas y sin tildes, con los espacios colapsados: "José  Peña" → "jose pena". */
function normalizar(texto: string): string {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Busca en el nombre de la unidad y en el del inquilino (filtro local sobre la lista ya cargada). */
export function buscarContratos(contratos: ContratoResumen[], texto: string): ContratoResumen[] {
  const buscado = normalizar(texto);
  if (!buscado) return contratos;
  return contratos.filter(
    (c) =>
      normalizar(c.unidad.nombre).includes(buscado) ||
      normalizar(c.inquilino.nombre).includes(buscado),
  );
}

export const ETIQUETA_DOCUMENTO: Record<TipoDocumentoContrato, string> = {
  CONTRATO_ORIGINAL: 'Contrato original',
  OTROSI_INCREMENTO: 'Otrosí por incremento',
  OTROSI_PRORROGA: 'Otrosí por prórroga',
  CONTRATO_APORTADO: 'Contrato escrito',
};

/** Nombre del PDF en el caché: sin datos personales ni la URL firmada. */
export function nombreArchivoDocumento(contratoId: string, version: number): string {
  return `contrato-${contratoId}-v${version}.pdf`;
}

const IMAGENES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png' };

/**
 * Con qué nombre y tipo se comparte. Todo es PDF, menos el contrato escrito que se subió en fotos: el tipo sale de la
 * extensión de la dirección firmada, que no se guarda.
 */
export function archivoDeDocumento(
  contratoId: string,
  doc: { tipo: TipoDocumentoContrato; version: number },
  url: string,
): { nombre: string; opciones?: { mimeType: string; uti: string } } {
  const extension = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(url)?.[1].toLowerCase() ?? '';
  const mimeType = doc.tipo === 'CONTRATO_APORTADO' ? IMAGENES[extension] : undefined;
  if (!mimeType) return { nombre: nombreArchivoDocumento(contratoId, doc.version) };
  return {
    nombre: `contrato-${contratoId}-v${doc.version}.${extension}`,
    opciones: { mimeType, uti: 'public.image' },
  };
}

/** expira_en es un instante: el código vence cuando ese momento ya pasó. */
export function codigoExpirado(expiraEn: string, ahora: number = Date.now()): boolean {
  return new Date(expiraEn).getTime() <= ahora;
}

// ---- Detalle (R2-B) ----

const DIA_MS = 24 * 60 * 60 * 1000;
/** "AAAA-MM-DD" (o una fecha de día del servidor, medianoche UTC) → número de día. */
const numeroDeDia = (fecha: string) => {
  const [anio, mes, dia] = fecha.slice(0, 10).split('-').map(Number);
  return Date.UTC(anio, mes - 1, dia) / DIA_MS;
};

/**
 * Avance del contrato entre su inicio y su fin, con `hoy` (día de Bogotá, `hoyBogota()`) inyectado:
 * fracción transcurrida (0 a 1) y días que faltan para la fecha de fin (nunca negativos).
 */
export function avanceContrato(
  inicio: string,
  fin: string,
  hoy: string,
): { fraccion: number; diasRestantes: number } {
  const total = Math.max(1, numeroDeDia(fin) - numeroDeDia(inicio));
  const transcurridos = Math.min(total, Math.max(0, numeroDeDia(hoy) - numeroDeDia(inicio)));
  return {
    fraccion: transcurridos / total,
    diasRestantes: Math.max(0, numeroDeDia(fin) - numeroDeDia(hoy)),
  };
}
