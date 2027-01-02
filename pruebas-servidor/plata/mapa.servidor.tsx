// Un paseo por todas las rutas de la plata, con datos de verdad en cada una: que ninguna se caiga ni diga cosas raras, y
// cuánto pide cada una al llegar desde dentro de la app. Deja las cuentas y el escenario para el navegador.
import { anotar, propias } from '../personas/comun';
import { rutasDe } from '../navegador';
import { guardarEscenario, type Persona } from '../personas';
import { carpeta } from '../direccion';
import { type Llena, llena } from './llena';

// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('node:fs') as { writeFileSync(r: string, c: string): void };
declare const process: { stdout: { write(t: string): void }; env: Record<string, string | undefined> };

/** Las mismas que el paseo de personas y papeles deja por fuera (personas/mapa.servidor.tsx). */
const DE_PLATA =
  /pago|ingresos|cobrar|estado-cuenta|saldo|acuerdo|cobro|otros-cobros|servicio|recibo|cierre|al-dia|\/mes\/|paz|hoja-empresa|compartido|regla|repartir|quien-paga|proponer|descuento|parte|abonar|reclamar|como-pagar|enviado|precio/;

let ll: Llena;
beforeAll(async () => {
  ll = await llena();
}, 300_000);

type Quien = 'arrendador' | 'inquilino';
/** Con qué se abre cada ruta: una o varias maneras. `caso` no lo lee la app: distingue las imágenes. */
function maneras(rol: Quien): Record<string, string[]> {
  const { c, pagos, arreglos, cobros, facturas, inmuebleId, unidadId, mes, mesViejo, acuerdoId, cuotaId, reclamoId, pazId } = ll;
  if (rol === 'arrendador') {
    const suyo = `/contrato/${c.uno}`;
    const unidad = `/inmueble/${inmuebleId}/unidad/${unidadId}`;
    const recibo = (x: string, params = '') => `/recibo-compartido/${facturas.agua}${x}?inmuebleId=${inmuebleId}&mes=${mes}${params}`;
    return {
      '/pagos-arrendador': ['/pagos-arrendador'],
      '/cobrar': [`/cobrar?contratoId=${c.uno}`, `/cobrar?contratoId=${c.dos}&caso=sinacuerdo`],
      '/ingresos': ['/ingresos'],
      '/me-pago': ['/me-pago', `/me-pago?contratoId=${c.uno}`, `/me-pago?contratoId=${c.uno}&cuotaId=${cuotaId}`, `/me-pago?contratoId=${c.uno}&cobroId=${cobros.aceptado}`],
      '/pagos-no-aprobados': ['/pagos-no-aprobados'],
      '/pago/[id]': Object.entries(pagos).map(([caso, id]) => `/pago/${id}?caso=${caso}`),
      '/pago/[id]/anular': [`/pago/${pagos.aprobado}/anular`],
      '/pago/[id]/recibo': [`/pago/${pagos.aprobado}/recibo`, `/pago/${pagos.anulado}/recibo?caso=anulado`],
      '/contrato/[id]/acuerdo': [`${suyo}/acuerdo`, `${suyo}/acuerdo?acuerdoId=${acuerdoId}`],
      '/contrato/[id]/proponer-acuerdo': [`${suyo}/proponer-acuerdo`, `/contrato/${c.dos}/proponer-acuerdo?caso=sinacuerdo`],
      '/contrato/[id]/al-dia': [`${suyo}/al-dia`],
      '/contrato/[id]/anular-paz': [`/contrato/${c.tres}/anular-paz?documentoId=${pazId}`],
      '/contrato/[id]/anular-recibo': [`${suyo}/anular-recibo?servicio=LUZ&mes=${mes}&facturaId=${facturas.luz}`],
      '/contrato/[id]/cierre': [`${suyo}/cierre?mes=${mesViejo}`],
      '/contrato/[id]/estado-cuenta': [`${suyo}/estado-cuenta`, `/contrato/${c.tres}/estado-cuenta?caso=aldia`],
      '/contrato/[id]/hoja-empresa': [`${suyo}/hoja-empresa`],
      '/contrato/[id]/mes/[periodo]': [`${suyo}/mes/${mes}?caso=este`, `${suyo}/mes/${mesViejo}?caso=viejo`],
      '/contrato/[id]/otros-cobros': [`${suyo}/otros-cobros`],
      '/contrato/[id]/pago-recibo': [`${suyo}/pago-recibo?servicio=GAS&mes=${mes}&facturaId=${facturas.gas}`],
      '/contrato/[id]/paz-completo': [`/contrato/${c.tres}/paz-completo`, `${suyo}/paz-completo?caso=debe`],
      '/contrato/[id]/paz-y-salvo': [`/contrato/${c.tres}/paz-y-salvo`, `${suyo}/paz-y-salvo?caso=debe`],
      '/contrato/[id]/saldo': [`${suyo}/saldo`],
      '/contrato/[id]/servicio': ['LUZ', 'GAS', 'AGUA', 'ADMINISTRACION'].map((s) => `${suyo}/servicio?servicio=${s}&mes=${mes}`),
      '/contrato/[id]/subir-recibo': [`${suyo}/subir-recibo?servicio=LUZ&mes=${mes}`],
      '/inmueble/[id]/compartido': [`/inmueble/${inmuebleId}/compartido?servicio=AGUA&mes=${mes}`],
      '/inmueble/[id]/compartidos': [`/inmueble/${inmuebleId}/compartidos`],
      '/inmueble/[id]/regla': [`/inmueble/${inmuebleId}/regla?servicio=AGUA`],
      '/inmueble/[id]/repartir': [`/inmueble/${inmuebleId}/repartir?servicio=AGUA&mes=${mes}`],
      '/inmueble/[id]/unidad/[unidadId]/precio': [`${unidad}/precio`],
      '/inmueble/[id]/unidad/[unidadId]/quien-paga': [`${unidad}/quien-paga?servicio=LUZ`],
      '/inmueble/[id]/unidad/[unidadId]/servicios': [`${unidad}/servicios`],
      '/mantenimiento/[id]/cobro': (['aceptado', 'descuento', 'propuesto'] as const).map((x) => `/mantenimiento/${arreglos[x]}/cobro?cobroId=${cobros[x]}&caso=${x}`),
      '/mantenimiento/[id]/proponer': [`/mantenimiento/${arreglos.conCosto}/proponer`, `/mantenimiento/${arreglos.sinCobro}/proponer?caso=sincosto`],
      '/recibo-compartido/[id]': [recibo(''), `/recibo-compartido/${facturas.sinRepartir}?inmuebleId=${inmuebleId}&mes=${mes}&caso=sinrepartir`],
      '/recibo-compartido/[id]/anular': [recibo('/anular')],
      '/recibo-compartido/[id]/pago': [recibo('/pago')],
      '/recibo-compartido/[id]/parte': [recibo('/parte', `&contratoId=${c.uno}`), recibo('/parte', `&contratoId=${c.dos}&caso=reclamo`)],
      '/recibo-compartido/[id]/reclamo': [recibo('/reclamo', `&reclamoId=${reclamoId}`)],
      '/recibo-compartido/[id]/repartir': [recibo('/repartir'), `/recibo-compartido/${facturas.sinRepartir}/repartir?inmuebleId=${inmuebleId}&mes=${mes}&caso=sinrepartir`],
    };
  }
  const mio = `/mi-contrato/${c.uno}`;
  return {
    '/pagos': ['/pagos'],
    '/como-pagar': [`/como-pagar?contratoId=${c.uno}`, `/como-pagar?contratoId=${c.uno}&periodo=${mesViejo}-01`],
    '/reportar-pago': [`/reportar-pago?contratoId=${c.uno}`, `/reportar-pago?contratoId=${c.uno}&medio=EFECTIVO`],
    '/enviado/[id]': Object.entries(pagos).map(([caso, id]) => `/enviado/${id}?contratoId=${c.uno}&caso=${caso}`),
    '/enviados': [`/enviados?contratoId=${c.uno}`],
    '/mi-contrato/[id]/abonar': [`${mio}/abonar`, `${mio}/abonar?cuotaId=${cuotaId}`, `${mio}/abonar?cobroId=${cobros.aceptado}`],
    '/mi-contrato/[id]/acuerdo': [`${mio}/acuerdo`],
    '/mi-contrato/[id]/proponer-acuerdo': [`${mio}/proponer-acuerdo`],
    '/mi-contrato/[id]/al-dia': [`${mio}/al-dia`],
    '/mi-contrato/[id]/anular-recibo': [`${mio}/anular-recibo?servicio=GAS&mes=${mes}&facturaId=${facturas.gas}`],
    '/mi-contrato/[id]/cierre': [`${mio}/cierre?mes=${mesViejo}`],
    '/mi-contrato/[id]/estado-cuenta': [`${mio}/estado-cuenta`],
    '/mi-contrato/[id]/mes/[periodo]': [`${mio}/mes/${mes}?caso=este`, `${mio}/mes/${mesViejo}?caso=viejo`],
    '/mi-contrato/[id]/otros-cobros': [`${mio}/otros-cobros`],
    '/mi-contrato/[id]/pago-recibo': [`${mio}/pago-recibo?servicio=GAS&mes=${mes}&facturaId=${facturas.gas}`],
    '/mi-contrato/[id]/pagos-anotados': [`${mio}/pagos-anotados`],
    '/mi-contrato/[id]/parte': [`${mio}/parte?facturaId=${facturas.agua}`],
    '/mi-contrato/[id]/partes': [`${mio}/partes`],
    '/mi-contrato/[id]/reclamar': [`${mio}/reclamar?facturaId=${facturas.agua}`],
    '/mi-contrato/[id]/recibo': [`${mio}/recibo?pagoId=${pagos.aprobado}`, `${mio}/recibo?pagoId=${pagos.anulado}&caso=anulado`],
    '/mi-contrato/[id]/recibos': [`${mio}/recibos`],
    '/mi-contrato/[id]/saldo': [`${mio}/saldo`],
    '/mi-contrato/[id]/servicio': ['LUZ', 'GAS', 'AGUA', 'ADMINISTRACION'].map((s) => `${mio}/servicio?servicio=${s}&mes=${mes}`),
    '/mi-contrato/[id]/subir-recibo': [`${mio}/subir-recibo?servicio=LUZ&mes=${mes}`],
    '/solicitud/[id]/cobro': (['aceptado', 'descuento', 'propuesto'] as const).map((x) => `/solicitud/${arreglos[x]}/cobro?cobroId=${cobros[x]}&caso=${x}`),
    '/solicitud/[id]/descuento': [`/solicitud/${arreglos.sinCobro}/descuento`],
  };
}
/** Las de otra persona: su cuenta es la que las tiene. */
const DE_OTRO: Record<string, (l: Llena) => [keyof Pick<Llena, 'dos' | 'tres'>, string[]]> = {
  '/mi-contrato/[id]/paz-y-salvo': (l) => ['tres', [`/mi-contrato/${l.c.tres}/paz-y-salvo`]],
  '/mi-contrato/[id]/anular-paz': (l) => ['tres', [`/mi-contrato/${l.c.tres}/anular-paz?documentoId=${l.pazId}`]],
};
const DEL_RECLAMO = (l: Llena) => [
  `/mi-contrato/${l.c.dos}/parte?facturaId=${l.facturas.agua}&caso=reclamo`,
  `/mi-contrato/${l.c.dos}/reclamar?facturaId=${l.facturas.agua}&caso=yareclamo`,
];

/** Pide los servicios de cada unidad porque el servidor no los da juntos: crece con las unidades (anotado en EA2V-a.md). */
const MUCHAS: Record<string, boolean> = { '/inmueble/·/regla': true };
const cuantas: [string, string[]][] = [];
async function pasear(quien: Persona, direcciones: string[], inicio: string) {
  const malas: string[] = [];
  for (const href of direcciones) {
    const corta = href.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '·');
    try {
      // Como quien llega desde el Inicio: con lo del Inicio en memoria y nada más.
      await quien.abrir(inicio, { deCero: true });
      await quien.abrir(href);
      // Una dirección de antes lleva a la de ahora: se mira esa.
      if (quien.salto?.como === 'redirect') {
        const pidioAntes = propias(quien);
        await quien.seguir();
        if (quien.salto) malas.push(`${corta} se va a ${JSON.stringify(quien.salto.a)} y de ahí a otra`);
        expect(pidioAntes.length).toBeLessThanOrEqual(1);
      }
      const pidio = propias(quien);
      cuantas.push([`${quien.tipo} ${corta}`, pidio.map((l) => l.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '·'))]);
      anotar(quien, href);
      if (new Set(pidio).size !== pidio.length) malas.push(`${corta} repite ${pidio.join(', ')}`);
      if (pidio.length > 4 && !MUCHAS[corta.split('?')[0]]) malas.push(`${corta} pide ${pidio.length}: ${pidio.join(', ')}`);
      if (/inesperado|undefined|NaN|Infinity|object Object|Invalid/.test(quien.dice())) malas.push(`${corta} dice ${quien.dice()}`);
      if (/No encontra|ya no está |No pudimos/.test(quien.dice())) malas.push(`${corta} no encontró lo suyo: ${quien.dice()}`);
      const fallida = quien.peticiones.find((x) => (x.estado ?? 500) >= 500);
      if (fallida) malas.push(`${corta}: ${fallida.metodo} ${fallida.ruta} respondió ${fallida.estado}`);
    } catch (e) {
      malas.push(`${corta}: ${String(e).slice(0, 300)}`);
    }
  }
  return malas;
}
/** Todas las rutas de la plata de ese rol tienen con qué abrirse: una nueva sin datos hace fallar la prueba. */
function rutas(rol: Quien): string[] {
  const suyas = maneras(rol);
  const faltan = rutasDe(rol).filter((r) => DE_PLATA.test(r) && !suyas[r] && !DE_OTRO[r] && !/^\/(mi-arriendo|interesado)/.test(r));
  expect(faltan).toEqual([]);
  return Object.values(suyas).flat();
}

it('las de quien arrienda', async () => {
  expect(await pasear(ll.a, rutas('arrendador'), '/panel')).toEqual([]);
}, 600_000);
it('las de quien vive ahí', async () => {
  expect(await pasear(ll.i, rutas('inquilino'), '/mi-panel')).toEqual([]);
  expect(await pasear(ll.dos, DEL_RECLAMO(ll), '/mi-panel')).toEqual([]);
  expect(await pasear(ll.tres, Object.values(DE_OTRO).flatMap((f) => f(ll)[1]), '/mi-panel')).toEqual([]);
}, 600_000);

it('deja el escenario', () => {
  guardarEscenario('plata', {
    arrendador: { de: ll.a, rutas: ['/panel', ...rutas('arrendador')] },
    inquilino: { de: ll.i, rutas: ['/mi-panel', ...rutas('inquilino')] },
    dos: { de: ll.dos, rutas: ['/mi-panel', ...DEL_RECLAMO(ll)] },
    tres: { de: ll.tres, rutas: ['/mi-panel', ...Object.values(DE_OTRO).flatMap((f) => f(ll)[1])] },
  });
});
afterAll(() => {
  // Para copiar: cuántas pide cada pantalla. PETICIONES=<archivo> lo deja en otra parte.
  const donde = process.env.PETICIONES ?? `${carpeta()}/plata-peticiones.md`;
  fs.writeFileSync(donde, `| Pantalla | Pide |\n|---|---|\n${cuantas.map(([r, x]) => `| ${r} | ${x.length}: ${x.join(', ')} |`).join('\n')}\n`);
  process.stdout.write(`${cuantas.length} direcciones. Más de cuatro: ${cuantas.filter(([, x]) => x.length > 4).length}. Todo en ${donde}\n`);
});
