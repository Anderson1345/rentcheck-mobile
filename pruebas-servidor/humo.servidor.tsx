// El arnés mismo: que las dos personas entren, que las pantallas de la app abran con datos del servidor y que la red falle
// cuando se le pide.
import { listarContratos, obtenerEstadoCuenta } from '../src/api/contratos';
import { obtenerEstadoCuentaInquilino } from '../src/api/inquilino';
import { reportarPago } from '../src/api/pagos';
import { archivo } from './archivos';
import { rutasDe } from './navegador';
import { clave, enDias, guardarEscenario, mesHace, otraUnidad, type Pareja, pareja } from './personas';
import { red } from './red';
import { saltarADia, volverAlPresente } from './tiempo';

let p: Pareja;
beforeAll(async () => {
  p = await pareja();
});

it('las dos cuentas ven el mismo contrato y la misma cuenta', async () => {
  expect((await p.a.pide(listarContratos)).map((c) => c.id)).toEqual([p.id]);
  const deA = await p.a.pide(() => obtenerEstadoCuenta(p.id));
  const deI = await p.i.pide(() => obtenerEstadoCuentaInquilino(p.id));
  // La referencia de cada mes es solo de quien paga.
  const sinReferencia = deI.periodos.map(({ referencia, ...mes }: { referencia?: string }) => {
    expect(referencia).toMatch(/^REF-/);
    return mes;
  });
  expect({ ...deI, periodos: sinReferencia }).toEqual(deA);
});

it('los dos inicios abren con los layouts de verdad', async () => {
  await p.a.abrir('/panel', { deCero: true });
  expect(p.a.dice()).toContain('Camilo');
  await p.i.abrir('/mi-panel', { deCero: true });
  expect(p.i.dice()).toContain('Debes 3 meses');
  expect(p.i.peticiones.length).toBeGreaterThan(0);
});

it('un pago cuya respuesta se pierde se repite con la misma clave y queda uno solo', async () => {
  p.i.usar();
  const datos = {
    contratoId: p.id,
    periodo: mesHace(1),
    montoCentavos: 100_000_000,
    fechaReportada: enDias(0),
    comprobante: archivo('comprobante.jpg'),
    claveIdempotencia: clave(),
  };
  red.cortarDespues('POST /pagos');
  await expect(reportarPago(datos)).rejects.toThrow('No hay conexión');
  const pago = await reportarPago(datos);
  expect(pago.monto_centavos).toBe(100_000_000);
  expect(red.peticiones.filter((x) => x.metodo === 'POST' && x.ruta === '/pagos').map((x) => x.estado)).toEqual([201, 201]);
});

it('el reloj del servidor y el de la app se adelantan juntos', async () => {
  const antes = await p.a.pide(() => obtenerEstadoCuenta(p.id));
  await saltarADia(31);
  await p.a.entrar();
  const despues = await p.a.pide(() => obtenerEstadoCuenta(p.id));
  expect(despues.periodos.length).toBe(antes.periodos.length + 1);
  await volverAlPresente();
  await p.a.entrar();
});

it('crea otra unidad en el mismo inmueble', async () => {
  expect((await otraUnidad(p.a, p.inmuebleId, 'Apto 202')).nombre).toBe('Apto 202');
});

it('conoce todas las pantallas de app/', () => {
  expect(rutasDe('arrendador')).toContain('/contrato/[id]/mes/[periodo]');
  expect(rutasDe('inquilino')).toContain('/mi-arriendo/[id]');
});

it('deja un escenario para mirarlo en el navegador', () => {
  guardarEscenario('humo', {
    arrendador: { de: p.a, rutas: ['/panel', '/pagos-arrendador', `/contrato/${p.id}`, `/contrato/${p.id}/estado-cuenta`] },
    inquilino: { de: p.i, rutas: ['/mi-panel', '/pagos', `/mi-contrato/${p.id}`] },
    anonimo: { rutas: ['/', '/login-arrendador'] },
  });
});
