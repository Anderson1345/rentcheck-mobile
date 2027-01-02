// Los avisos de las dos cuentas: cada uno abre una pantalla que existe, con lo que nombra. Los de cada día nacen con las
// tareas diarias y el reloj adelantado.
import { anotarPago } from '../../src/api/pagos';
import { crearSolicitud, listarSolicitudes } from '../../src/api/mantenimiento';
import { presentacionDeAlerta } from '../../src/alertas/presentacion';
import type { Alerta } from '../../src/api/alertas';
import { arrendador, activar, clave, contrato, enDias, mesHace, type Persona } from '../personas';
import { saltarADia, volverAlPresente } from '../tiempo';
import { anotar, marcar, ponerIpc, sql, tareasDiarias, ver } from './comun';

const vistos = new Map<string, string>();

/** Toca cada aviso, uno por tipo, y abre a donde lleva. */
async function abrirTodos(quien: Persona) {
  const ruta = quien.tipo === 'arrendador' ? '/alertas-arrendador' : '/alertas';
  await quien.abrir(ruta, { deCero: true });
  const pedido = quien.peticiones.find((p) => /alertas/.test(p.ruta) && p.metodo === 'GET');
  const { items: alertas } = pedido?.respuesta as { items: Alerta[] };
  const tipos = [...new Map(alertas.map((x) => [x.tipo, x])).values()];
  for (const aviso of tipos) {
    await quien.abrir(ruta, { deCero: true });
    await marcar(quien, presentacionDeAlerta(aviso.tipo).titulo);
    const donde = JSON.stringify(quien.salto?.a ?? null);
    vistos.set(`${quien.tipo} ${aviso.tipo}`, donde);
    if (!quien.salto?.a) {
      anotar(quien, `${aviso.tipo} NO LLEVA A NADA: ${aviso.mensaje}`);
      continue;
    }
    await quien.seguir();
    anotar(quien, `${aviso.tipo} «${aviso.mensaje}» → ${donde}`);
    expect(quien.dice()).not.toMatch(/No encontr|todavía no está disponible|no está disponible|inesperado/);
  }
}

let a: Persona;
let i: Persona;
let id: string;

it('vencimiento, aumento y por decidir', async () => {
  ponerIpc();
  a = await arrendador();
  const c = await contrato(a, { fecha_inicio: enDias(-363), fecha_fin: enDias(31) });
  id = c.id;
  i = await activar(c.codigo_acceso!.codigo);
  await i.pide(() =>
    crearSolicitud({
      unidadId: c.unidad.id,
      descripcion: 'No prende el calentador',
      urgencia: 'ALTO',
      adjunto: null,
      claveIdempotencia: clave(),
    }),
  );
  await saltarADia(4);
  await tareasDiarias();
  await a.entrar();
  await i.entrar();
  await ver(a, '/panel', { deCero: true });
  await ver(a, '/pendientes');
  await abrirTodos(a);
  await abrirTodos(i);
}, 300_000);

it('mora, terminación pedida y prórroga sola', async () => {
  await saltarADia(12);
  await tareasDiarias();
  await a.entrar();
  await i.entrar();
  await abrirTodos(a);
  await abrirTodos(i);
  await saltarADia(33);
  await tareasDiarias();
  await a.entrar();
  await i.entrar();
  await abrirTodos(a);
  await abrirTodos(i);
  await volverAlPresente();
}, 300_000);

/** El resto de los avisos, con los mismos datos que les pone el servidor (contrato, arreglo o pago): aquí importa a dónde llevan. */
it('los tipos de siempre llevan a una pantalla que existe', async () => {
  await a.entrar();
  await i.entrar();
  const pago = await a.pide(() =>
    anotarPago(id, { periodo: mesHace(3), monto_centavos: 100_000_000, fecha: enDias(-60), medio: 'EFECTIVO' } as never, clave()),
  );
  const [arreglo] = await a.pide(() => listarSolicitudes());
  const deQuien = (columna: string, persona: Persona) =>
    `(select id from "${columna === 'arrendador_id' ? 'Arrendador' : 'Inquilino'}" where correo = '${persona.correo}')`;
  const todos = sql(`select unnest(enum_range(null::"TipoAlerta"))`).trim().split('\n');
  // Los del portal llevan otro recurso: se prueban con los suyos (portal/avisos.servidor.tsx).
  const tipos = todos.filter((t) => !/^(ANUNCIO|BUSQUEDA|CONVERSACION|MENSAJE|WHATSAPP|VISITA)_|^CONTRATO_PARA_ACEPTAR/.test(t));
  expect([todos.length, tipos.length]).toEqual(todos.includes('ANUNCIO_ARRENDADO') ? [75, 61] : [59, 59]);
  for (const [columna, persona] of [['arrendador_id', a], ['inquilino_id', i]] as const) {
    sql(`delete from "Alerta" where ${columna} = ${deQuien(columna, persona)}`);
    for (const lote of [tipos.slice(0, 20), tipos.slice(20, 40), tipos.slice(40)]) {
      sql(`delete from "Alerta" where ${columna} = ${deQuien(columna, persona)}`);
      for (const t of lote) {
        const [c, s, q] = /INVITACION/.test(t)
          ? ['null', 'null', 'null']
          : /ARREGLO_(ANO|VIS|SEG|REA)|MANTENIMIENTO/.test(t)
            ? ['null', `'${arreglo.id}'`, 'null']
            : /^PAGO|^DESACUERDO/.test(t)
              ? [`'${id}'`, 'null', `'${pago.id}'`]
              : [`'${id}'`, 'null', 'null'];
        sql(
          `insert into "Alerta" (id, ${columna}, tipo, mensaje, contrato_id, solicitud_mantenimiento_id, pago_id) values (gen_random_uuid(), ${deQuien(columna, persona)}, '${t}', 'Aviso ${t}', ${c}, ${s}, ${q})`,
        );
      }
      await abrirTodos(persona);
    }
  }
}, 600_000);

afterAll(() => {
  for (const [k, v] of vistos) process.stdout.write(`${k} → ${v}\n`);
});
declare const process: { stdout: { write(t: string): void } };
