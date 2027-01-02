// Las claves de las consultas del portal, en un solo lugar: quien cambia algo sabe qué más se vuelve a pedir.
import type { RolDeConversacion } from '../api/conversaciones';
import type { Filtros, OrdenBusqueda } from '../api/portal';

export const clavesPortal = {
  todos: ['portal'] as const,
  /** Lo que ve cualquiera. `quien`: el id de quien mira, o null; con la sesión de quien busca el anuncio trae `contigo`. */
  lista: (filtros: Filtros, orden: OrdenBusqueda) => ['portal', 'publico', 'lista', filtros, orden] as const,
  zonas: (ciudad: string | null) => ['portal', 'publico', 'zonas', ciudad] as const,
  anuncio: (codigo: string, quien: string | null) => ['portal', 'publico', 'anuncio', codigo, quien] as const,
  historia: (codigo: string) => ['portal', 'publico', 'historia', codigo] as const,
  comparar: (a: string, b: string) => ['portal', 'publico', 'comparar', a, b] as const,
  /** Lo de la cuenta de quien busca. */
  mio: ['portal', 'mio'] as const,
  guardados: ['portal', 'mio', 'guardados'] as const,
  busquedas: ['portal', 'mio', 'busquedas'] as const,
};

/** Los anuncios de quien arrienda. */
export const clavesAnuncios = {
  todos: ['anuncios'] as const,
  lista: ['anuncios', 'lista'] as const,
  deUnidad: (unidadId: string) => ['anuncios', 'unidad', unidadId] as const,
  vistaPrevia: (unidadId: string) => ['anuncios', 'vista-previa', unidadId] as const,
  demanda: (id: string) => ['anuncios', 'demanda', id] as const,
};

/** Las conversaciones y los bloqueos de cada rol. */
export const clavesConversaciones = {
  todos: ['conversaciones'] as const,
  listas: (rol: RolDeConversacion) => ['conversaciones', rol, 'lista'] as const,
  lista: (rol: RolDeConversacion, anuncioId: string | null = null) =>
    ['conversaciones', rol, 'lista', anuncioId] as const,
  una: (rol: RolDeConversacion, id: string) => ['conversaciones', rol, 'una', id] as const,
  contratoLleno: (id: string) => ['conversaciones', 'arrendador', 'contrato-lleno', id] as const,
  contratoPorAceptar: (id: string) => ['conversaciones', 'inquilino', 'contrato', id] as const,
  bloqueos: (rol: RolDeConversacion) => ['conversaciones', rol, 'bloqueos'] as const,
};
