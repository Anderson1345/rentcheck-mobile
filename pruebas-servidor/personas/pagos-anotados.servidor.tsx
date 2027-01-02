// Quien arrienda anota varios pagos que ya le hicieron; quien vive ahí dice que están bien, todos o algunos, o que no.
import { obtenerEstadoCuenta } from '../../src/api/contratos';
import { anotarPago, anularPago, listarMisPagos, responderPago } from '../../src/api/pagos';
import { conMayuscula, mesDelPeriodo } from '../../src/pagos/presentacion';
import { activar, arrendador, clave, enDias, existente, guardarEscenario, mesHace, type Pareja } from '../personas';
import { red } from '../red';
import { anotar, marcar, mientras, ver } from './comun';

let p: Pareja;
beforeAll(async () => {
  const a = await arrendador();
  const c = await existente(a, { cuentas_desde: mesHace(8) });
  const i = await activar(c.codigo_acceso!.codigo);
  p = { a, i, id: c.id, unidadId: '', inmuebleId: '' };
});
const anotarla = (m: number, medio: 'EFECTIVO' | 'TRANSFERENCIA' = 'EFECTIVO') =>
  p.a.pide(() =>
    anotarPago(p.id, { periodo: mesHace(m), monto_centavos: 100_000_000, fecha: enDias(-1), medio } as never, clave()),
  );
/** Un mes de otro año lo dice («Julio de 2026»): aquí importa cuál mes es. */
const sinAno = (texto: string) => texto.replace(/ de 20\d\d,/g, ',');

it('quien arrienda anota varios desde la pantalla', async () => {
  const { a } = p;
  await ver(a, '/me-pago', { deCero: true });
  await ver(a, `/me-pago?contratoId=${p.id}`);
  for (let m = 8; m >= 2; m -= 1) await anotarla(m, m % 2 ? 'EFECTIVO' : 'TRANSFERENCIA');
  await ver(a, '/panel', { deCero: true });
});

it('con siete, el Inicio dice cuántos son de verdad', async () => {
  const { i } = p;
  await ver(i, '/mi-panel', { deCero: true });
  expect(i.dice()).toContain('Marta anotó 7 pagos tuyos');
  await ver(i, `/mi-contrato/${p.id}/pagos-anotados`);
  guardarEscenario('pagos-anotados', { inquilino: { de: i, rutas: ['/mi-panel', `/mi-contrato/${p.id}/pagos-anotados`] } });
});

it('confirma uno solo, con la respuesta perdida, y queda una sola vez', async () => {
  const { i } = p;
  await i.abrir(`/mi-contrato/${p.id}/pagos-anotados`, { deCero: true });
  const suyos = (await i.pide(() => listarMisPagos(p.id))).filter((x) => x.quien_anoto === 'ARRENDADOR');
  expect(suyos).toHaveLength(7);
  for (const x of suyos.slice(1)) await marcar(i, `pago-${x.id}`);
  anotar(i, 'uno solo');
  red.cortarDespues('/responder-varios');
  await i.tocar('estan-bien');
  // Quedó, aunque la respuesta se perdió: la app lo ve en la lista y lo dice.
  expect(i.dice()).toContain('1 pago quedó confirmado');
  await i.abrir(`/mi-contrato/${p.id}/pagos-anotados`, { deCero: true });
  expect(i.dice()).toContain('Están bien todos');
  for (const x of suyos.slice(1)) await marcar(i, `pago-${x.id}`);
  expect(i.dice()).toContain('Marca los que están bien');
  // «No fue así» lleva a ese pago.
  await i.tocar(`no-fue-asi-${suyos[1].id}`);
  await i.seguir();
  anotar(i, 'no fue así');
});

it('dice que uno no fue así', async () => {
  const { i } = p;
  // El que ya confirmó puede llegar en cualquier puesto: los anotó en el mismo instante.
  const [este] = (await i.pide(() => listarMisPagos(p.id))).filter((x) => x.quien_anoto === 'ARRENDADOR' && !x.respuesta_inquilino);
  await i.abrir({ pathname: '/enviado/[id]', params: { id: este.id, contratoId: p.id } });
  await i.tocar('No fue así');
  await i.escribir('Cuenta qué pasó (opcional)', 'Ese mes lo pagué en dos partes');
  await i.tocar('Decir que no fue así');
  anotar(i, 'dijo que no');
  expect((await listarMisPagos(p.id)).find((x) => x.id === este.id)?.situacion).toBe('EN_DESACUERDO');
  await i.pide(async () => undefined);
  await p.a.abrir('/panel', { deCero: true });
  anotar(p.a, 'panel con desacuerdo');
  await p.a.abrir('/pendientes');
  anotar(p.a, 'pendientes');
});

it('confirma todos; el que ya no se puede, se dice cuál', async () => {
  const { a, i } = p;
  await i.abrir(`/mi-contrato/${p.id}/pagos-anotados`, { deCero: true });
  const [uno, dos] = (await listarMisPagos(p.id)).filter((x) => x.quien_anoto === 'ARRENDADOR' && !x.respuesta_inquilino);
  await mientras(i, a, () => anularPago(uno.id, { motivo: 'PAGO_REPETIDO' } as never)).catch((e) => anotar(i, String(e)));
  await responderPago(dos.id, { respuesta: 'CONFIRMO' });
  await i.tocar('estan-bien');
  expect(i.dice()).toContain('3 pagos quedaron confirmados');
  // Los anotó en el mismo instante: el servidor los puede dar en cualquier orden.
  expect(sinAno(i.dice())).toContain(`${conMayuscula(mesDelPeriodo(uno.periodo))}, $1.000.000: Este pago ya no se puede responder. Mira cómo quedó.`);
  expect(sinAno(i.dice())).toContain(`${conMayuscula(mesDelPeriodo(dos.periodo))}, $1.000.000: Este pago ya se respondió.`);
  await ver(i, `/mi-contrato/${p.id}/pagos-anotados`);
  await ver(i, '/mi-panel', { deCero: true });
  await ver(a, '/panel', { deCero: true });
  const deA = await a.pide(() => obtenerEstadoCuenta(p.id));
  expect(deA.periodos.filter((x) => x.estado === 'PAGADO').length).toBeGreaterThan(4);
});
