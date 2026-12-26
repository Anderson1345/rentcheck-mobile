// Una cuenta con mucho: 30 contratos con hasta 36 meses de pagos, 300 avisos y 60 arreglos. Los arriendos se hacen con la API;
// los pagos, avisos y arreglos se copian en la base de este carril (uno por uno tardaría varios minutos).
import { activar, arrendador, existente, lugar, mesHace, type Persona } from '../personas';
import { sql, unidadNueva } from './comun';

export interface Volumen {
  a: Persona;
  /** Quien vive en el primero, con cuenta. */
  i: Persona;
  contratos: string[];
  inmuebles: string[];
  unidades: string[];
}

export async function volumen({ cuantos = 30, meses = 36, avisos = 300, arreglos = 60 } = {}): Promise<Volumen> {
  const a = await arrendador('Marta Ríos');
  const contratos: string[] = [];
  const inmuebles = new Set<string>();
  const unidades: string[] = [];
  let i: Persona | undefined;
  let unidad: string | undefined;
  const { inmueble, unidad: primera } = await lugar(a, { direccion: 'Carrera 7 # 45-10' });
  const edificio = inmueble.id;
  for (let n = 0; n < cuantos; n += 1) {
    // Veinte unidades en un edificio y las demás, cada una en su lugar.
    if (n === 0) unidad = primera.id;
    else unidad = n < 20 ? (await unidadNueva(a, edificio, `Apto ${100 + n}`)).id : undefined;
    const c = await existente(
      a,
      { ...(unidad ? { unidad_id: unidad } : {}), cuentas_desde: mesHace(meses - 1), fecha_inicio: mesHace(meses - 1) },
      `Persona Número${n}`,
    );
    contratos.push(c.id);
    if (n === 0) i = await activar(c.codigo_acceso!.codigo, 'Persona Número0');
    const [u, inm] = sql(`select u.id, u.inmueble_id from "Contrato" c join "Unidad" u on u.id = c.unidad_id where c.id = '${c.id}'`).trim().split('|');
    unidades.push(u);
    inmuebles.add(inm);
  }
  const lista = contratos.map((id) => `'${id}'`).join(',');
  // Todos pagados menos los dos últimos meses en uno de cada tres.
  sql(`
    insert into "Pago" (id, arrendador_id, contrato_id, monto_centavos, fecha_reportada, periodo, concepto, estado, resuelto_en, medio, registrado_por, actualizado_en)
    select gen_random_uuid(), c.arrendador_id, c.id, c.canon_centavos, m::date + 3, m::date, 'CANON', 'APROBADO', m + interval '3 days', 'TRANSFERENCIA', 'ARRENDADOR', now()
    from (select *, row_number() over (order by id) as fila from "Contrato" where id in (${lista})) c,
      generate_series(date '${mesHace(meses - 1)}', date '${mesHace(0)}', interval '1 month') m
    where not (c.fila % 3 = 0 and m > date '${mesHace(2)}');
    insert into "SolicitudMantenimiento" (id, arrendador_id, inquilino_id, unidad_id, contrato_id, descripcion, urgencia, estado, anotada_por, pedida_por, veces_reabierta, creado_en, actualizado_en)
    select gen_random_uuid(), c.arrendador_id, c.inquilino_id, c.unidad_id, c.id, 'Arreglo número ' || n, (array['BAJO','MEDIO','ALTO'])[1 + n % 3]::"UrgenciaMantenimiento", (array['PENDIENTE','EN_PROCESO','RESUELTO'])[1 + n % 3]::"EstadoSolicitudMantenimiento", 'INQUILINO', 'INQUILINO', 0, now() - n * interval '1 day', now()
    from generate_series(1, ${arreglos}) n join (select *, row_number() over (order by id) - 1 as fila from "Contrato" where id in (${lista})) c on c.fila = n % ${cuantos};
    insert into "Alerta" (id, arrendador_id, tipo, mensaje, contrato_id, creado_en, leida, leida_en)
    select gen_random_uuid(), c.arrendador_id, 'CONTRATO_PROXIMO_A_VENCER', 'Aviso número ' || n, c.id, now() - n * interval '3 hours', n <= 60, case when n <= 60 then now() end
    from generate_series(1, ${avisos}) n join (select *, row_number() over (order by id) - 1 as fila from "Contrato" where id in (${lista})) c on c.fila = n % ${cuantos};
    insert into "Alerta" (id, inquilino_id, tipo, mensaje, contrato_id, creado_en)
    select gen_random_uuid(), c.inquilino_id, 'PAGO_APROBADO', 'Aviso número ' || n, c.id, now() - n * interval '3 hours'
    from generate_series(1, ${avisos}) n, "Contrato" c where c.id = '${contratos[0]}';
  `);
  return { a, i: i!, contratos, inmuebles: [...inmuebles], unidades };
}
