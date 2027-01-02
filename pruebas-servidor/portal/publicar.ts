// Ayudas de las pruebas de publicar: direcciones, el anuncio tal como lo tiene el servidor y dejarlo en revisión.
import { type AnuncioPropio, listarAnuncios } from '../../src/api/anuncios';
import { reportarAnuncio } from '../../src/api/portal';
import { inquilino, type Persona } from '../personas';
import { sql } from '../personas/comun';
import type { Publicable, Publicado } from '../portal';

type Donde = Pick<Publicable, 'inmuebleId' | 'unidadId'>;
export const enUnidad = (u: Donde, pantalla = '', params: Record<string, string> = {}) => ({
  pathname: `/inmueble/[id]/unidad/[unidadId]${pantalla ? `/${pantalla}` : ''}`,
  params: { id: u.inmuebleId, unidadId: u.unidadId, ...params },
});
export const enAnuncio = (id: string, pantalla = '') => ({
  pathname: `/mi-anuncio/[id]${pantalla ? `/${pantalla}` : ''}`,
  params: { id },
});

/** Los de esa unidad, como los tiene el servidor. */
export const anunciosDe = async (a: Persona, unidadId: string): Promise<AnuncioPropio[]> =>
  (await a.pide(listarAnuncios)).filter((x) => x.unidad_id === unidadId);
export const elAnuncio = async (a: Persona, id: string): Promise<AnuncioPropio> =>
  (await a.pide(listarAnuncios)).find((x) => x.id === id) as AnuncioPropio;

/** Tres personas con el correo comprobado lo reportan: el servidor lo esconde y lo pone en revisión. */
export async function dejarEnRevision(p: Publicado) {
  for (let n = 0; n < 3; n += 1) {
    const quien = await inquilino(`Reporta ${n}`);
    sql(`update "Inquilino" set correo_verificado_en = now() where correo = '${quien.correo}'`);
    await quien.pide(() => reportarAnuncio(p.codigo, { motivo: 'NO_EXISTE' }));
  }
}

/** Lo que pidió la pantalla al abrir, sin lo del marco (perfil y capacidades). */
export const loQuePidio = (a: Persona): string[] =>
  a.peticiones
    .map((x) => `${x.metodo} ${x.ruta}`)
    .filter((l) => !/\/(arrendadores\/perfil|auth\/capacidades)$/.test(l));
