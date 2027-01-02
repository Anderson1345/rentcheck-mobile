// Lo que necesitan los recorridos de quien busca: un barrio propio de cada corrida (la base se conserva), varios anuncios en
// él, un lugar con historia y el teléfono de alguien sin cuenta.
import type { Persona } from '../personas';
import { arrendador, enDias } from '../personas';
import { sql } from '../personas/comun';
import { type Publicado, publicado } from '../portal';
import { Telefono } from '../telefono';

/** Solo letras: así lo acepta el servidor como nombre de barrio. */
export const barrioNuevo = (): string =>
  `Villa ${Array.from({ length: 8 }, () => 'abcdefghilmnoprstu'[Math.floor(Math.random() * 18)]).join('').replace(/^./, (l) => l.toUpperCase())}`;

/** Un teléfono sin sesión. */
export const nadie = () => new Telefono();

const MILLON = 100_000_000;
/** Tantos anuncios en el mismo barrio, cada uno $10.000 más caro que el anterior. */
export async function variosEn(barrio: string, cuantos: number, a?: Persona): Promise<Publicado[]> {
  const de = a ?? (await arrendador('Rodrigo Ospina'));
  const lista: Publicado[] = [];
  for (let n = 0; n < cuantos; n += 1) {
    lista.push(await publicado(de, { barrio, canon: MILLON + n * 1_000_000, fotos: ['sala.jpg'], titulo: `Lugar número ${n + 1}` }));
  }
  return lista;
}

/**
 * Le pone historia al lugar: un arriendo que terminó hace 40 días y tres arreglos resueltos. Directo en la base: por la API
 * habría que esperar un año.
 */
export function conHistoria({ unidadId }: Pick<Publicado, 'unidadId'>): void {
  sql(`
    with quien as (
      insert into "Inquilino" (id, nombre) values (gen_random_uuid(), 'Persona Inventada') returning id
    ), c as (
      insert into "Contrato" (id, arrendador_id, unidad_id, inquilino_id, inquilino_nombre, inquilino_telefono, tipo_plantilla, canon_centavos, dia_pago, forma_pago, datos_recaudo, fecha_inicio, fecha_fin, estado)
      select gen_random_uuid(), i.arrendador_id, u.id, quien.id, 'Persona Inventada', '3100000000', 'VIVIENDA_URBANA_LEY_820', 100000000, 5, 'Transferencia', 'Cuenta', date '${enDias(-405)}', date '${enDias(-40)}', 'VENCIDO'
      from quien, "Unidad" u join "Inmueble" i on i.id = u.inmueble_id where u.id = '${unidadId}'
      returning id, arrendador_id, unidad_id, inquilino_id
    )
    insert into "SolicitudMantenimiento" (id, arrendador_id, unidad_id, inquilino_id, contrato_id, descripcion, urgencia, estado, creado_en, resuelta_en, actualizado_en)
    select gen_random_uuid(), c.arrendador_id, c.unidad_id, c.inquilino_id, c.id, x.que, 'MEDIO', 'RESUELTO', x.desde, x.desde + x.dias * interval '1 day', now()
    from c, (values ('El calentador no prende', now() - interval '100 days', 4), ('Gotea el lavaplatos', now() - interval '200 days', 2), ('Se fue la luz', now() - interval '300 days', 0)) x(que, desde, dias);
  `);
}
