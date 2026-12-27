// Un paseo por todas las rutas de personas y papeles, con datos: que ninguna se caiga ni quede sin nada, y cuánto pide cada
// una al llegar desde dentro de la app (con lo de antes en memoria). Deja el escenario para el navegador.
import { crearSolicitud } from '../../src/api/mantenimiento';
import { crearMiArriendo, anotarPagoPropio } from '../../src/api/miArriendo';
import { subirFotoInventario } from '../../src/api/inventario';
import { enviarActa, guardarActa, listarActas } from '../../src/api/entrega';
import { archivo } from '../archivos';
import { rutasDe } from '../navegador';
import { clave, enDias, guardarEscenario, inquilino, mesHace, pareja, type Pareja, type Persona } from '../personas';
import { anotar, propias, unidadNueva } from './comun';

/** Las de la plata, los servicios y los recibos compartidos son del otro recorrido. */
const DE_PLATA =
  /pago|ingresos|cobrar|estado-cuenta|saldo|acuerdo|cobro|otros-cobros|servicio|recibo|cierre|al-dia|\/mes\/|paz|hoja-empresa|compartido|regla|repartir|quien-paga|proponer|descuento|parte|abonar|reclamar|como-pagar|enviado|precio/;

let p: Pareja;
let solo: Persona;
const ids: Record<string, string> = {};
beforeAll(async () => {
  p = await pareja({ fecha_inicio: enDias(-100), fecha_fin: enDias(40) });
  await unidadNueva(p.a, p.inmuebleId, 'Apto 2');
  const s = await p.i.pide(() =>
    crearSolicitud({ unidadId: p.unidadId, descripcion: 'Gotea la llave', urgencia: 'MEDIO', adjunto: { ...archivo('cocina.jpg'), tipo: 'FOTO' } as never, claveIdempotencia: clave() }),
  );
  ids.solicitud = s.id;
  await p.a.pide(async () => {
    await subirFotoInventario(p.id, archivo('sala.jpg'), 'ENTREGA', 'Sala');
    await guardarActa(p.id, 'ENTREGA', { juegos_de_llaves: 2, lectura_agua: '10', lectura_luz: null, lectura_gas: null, observacion: null });
    await enviarActa(p.id, 'ENTREGA');
    ids.acta = (await listarActas('arrendador', p.id))[0].id;
  });
  solo = await inquilino('Laura Gil');
  const m = await solo.pide(() =>
    crearMiArriendo({ lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1, desde: mesHace(5).slice(0, 7) }, clave()),
  );
  ids.propio = m.id;
  await solo.pide(() =>
    anotarPagoPropio(m.id, { mes: mesHace(1).slice(0, 7), valor_centavos: 60_000_000, fecha: mesHace(1), medio: 'EFECTIVO' }, null, clave()),
  );
});

const llenar = (ruta: string) => {
  const id = /^\/(inmueble)/.test(ruta) ? p.inmuebleId : /^\/(mantenimiento|solicitud)\//.test(ruta) ? ids.solicitud : /^\/mi-arriendo/.test(ruta) ? ids.propio : p.id;
  const lleno = ruta.replace('[id]', id).replace('[unidadId]', p.unidadId).replace('[momento]', 'mes');
  if (/\/acta$/.test(ruta)) return `${lleno}?actaId=${ids.acta}`;
  if (/entrega$/.test(ruta)) return `${lleno}?momento=ENTREGA`;
  if (/mi-arriendo\/\[id\]\/(mes|pago)$/.test(ruta)) return `${lleno}?mes=${mesHace(1).slice(0, 7)}`;
  return lleno;
};
const mias = (rol: 'arrendador' | 'inquilino' | 'anonimo') => rutasDe(rol).filter((r) => !DE_PLATA.test(r) && !/galeria|diagnostico|codigo/.test(r));
const cuantas: [string, string[]][] = [];

async function pasear(quien: Persona, rutas: string[], inicio: string) {
  const caidas: string[] = [];
  await quien.abrir(inicio, { deCero: true });
  for (const ruta of rutas) {
    try {
      // Como quien llega desde el Inicio: con lo del Inicio en memoria y nada más.
      await quien.abrir(inicio, { deCero: true });
      await quien.abrir(llenar(ruta));
      const pidio = propias(quien);
      cuantas.push([`${quien.tipo} ${ruta}`, pidio]);
      anotar(quien, ruta);
      if (new Set(pidio).size !== pidio.length) caidas.push(`${ruta} repite ${pidio.join(', ')}`);
      if (/inesperado|undefined|NaN|object Object/.test(quien.dice())) caidas.push(`${ruta} dice ${quien.dice()}`);
    } catch (e) {
      caidas.push(`${ruta}: ${String(e).slice(0, 300)}`);
    }
  }
  return caidas;
}

it('las de quien arrienda', async () => {
  expect(await pasear(p.a, mias('arrendador'), '/panel')).toEqual([]);
}, 600_000);
it('las de quien vive ahí', async () => {
  const todas = mias('inquilino');
  expect(await pasear(p.i, todas.filter((r) => !/mi-arriendo\//.test(r)), '/mi-panel')).toEqual([]);
  expect(await pasear(solo, ['/mi-panel', '/solicitudes', '/mas', '/mis-contratos', ...todas.filter((r) => /mi-arriendo\//.test(r))], '/mi-panel')).toEqual([]);
}, 600_000);

it('deja el escenario', async () => {
  guardarEscenario('mapa', {
    arrendador: { de: p.a, rutas: mias('arrendador').map(llenar) },
    inquilino: { de: p.i, rutas: mias('inquilino').filter((r) => !/mi-arriendo\//.test(r)).map(llenar) },
    solo: { de: solo, rutas: mias('inquilino').filter((r) => /mi-arriendo\//.test(r)).map(llenar) },
    anonimo: { rutas: mias('anonimo') },
  });
});
afterAll(() => {
  if (process.env.PETICIONES) require('node:fs').writeFileSync(process.env.PETICIONES, cuantas.map(([r, x]) => `| ${r} | ${x.length}: ${x.join(', ')} |`).join('\n'));
  const muchas = cuantas.filter(([, x]) => x.length > 4);
  process.stdout.write(`${cuantas.length} rutas. Más de cuatro: ${muchas.length}\n${muchas.map(([r, x]) => `${r} ${x.length}: ${x.join(', ')}`).join('\n')}\n`);
});
declare const process: { stdout: { write(t: string): void }; env: Record<string, string | undefined> };
declare const require: (m: string) => { writeFileSync(r: string, c: string): void };
