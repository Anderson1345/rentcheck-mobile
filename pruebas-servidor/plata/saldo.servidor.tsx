// Un arriendo que ya existía: sus cuentas desde el mes que se dijo, y el saldo de antes, que no es de ningún mes.
import { aceptarAcuerdo, listarAcuerdos, previaDeAcuerdo, proponerAcuerdo } from '../../src/api/acuerdos';
import { obtenerMiSaldoAnterior, obtenerSaldoAnterior } from '../../src/api/existente';
import { activar, arrendador, enDias, existente, type Pareja } from '../personas';
import { red } from '../red';
import { abrirPago, cuentaDe, errorDe, escoger, mientras, misPagos, plata } from './ayudas';

let p: Pareja;
let codigo: string;
beforeAll(async () => {
  const a = await arrendador();
  const c = await existente(a, { saldo_anterior_centavos: 80_000_000, dia_pago: Number(enDias(-5).slice(8)) });
  codigo = c.codigo_acceso!.codigo;
  p = { a, i: a, id: c.id, unidadId: c.unidad_id, inmuebleId: '' };
});
/** Los dos leen el mismo saldo. */
const saldo = async () => {
  const suyo = await p.a.pide(() => obtenerSaldoAnterior(p.id));
  expect(await p.i.pide(() => obtenerMiSaldoAnterior(p.id))).toEqual(suyo);
  return suyo;
};

it('antes de que entre quien vive ahí, quien arrienda corrige el saldo y los meses no cambian', async () => {
  const { a, id } = p;
  await a.abrir(`/contrato/${id}/estado-cuenta`, { deCero: true });
  expect(a.dice()).toContain('Saldo de antes | Faltan $800.000');
  await a.tocar('saldo-de-antes');
  await a.seguir();
  expect(a.dice()).toContain('Del saldo de antes faltan | $800.000 | Eran $800.000. Aún no hay abonos.');
  await a.tocar('corregir-saldo');
  await a.seguir();
  await a.escribir('¿Cuánto en total?', '700000');
  await a.tocar('Guardar');
  expect((await a.pide(() => obtenerSaldoAnterior(id))).inicial).toBe(70_000_000);
  p.i = await activar(codigo);
  const cuenta = await cuentaDe(p);
  // Las cuentas van solo desde el mes que se dijo, aunque lleve casi tres años.
  expect(cuenta.periodos.filter((m) => m.en_mora).length).toBeLessThanOrEqual(3);
  expect(cuenta.saldo_anterior).toMatchObject({ inicial: 70_000_000, pendiente: 70_000_000 });
});

it('abona quien vive ahí, no está de acuerdo, y al corregirlo la app dice por qué no se puede', async () => {
  const { a, i, id } = p;
  const meses = (await cuentaDe(p)).periodos;
  await i.abrir('/pagos', { deCero: true });
  await i.tocar('saldo-de-antes');
  await i.seguir();
  await i.tocar('abonar');
  await i.seguir();
  expect(i.dice()).toContain('Abonar al saldo de antes | Faltan $700.000');
  await i.escribir('¿Cuánto abonaste?', '100000');
  await escoger(i, 'Efectivo');
  red.cortarDespues('POST /pagos');
  await i.tocar('enviar-abono');
  await i.tocar('enviar-abono');
  expect(i.dice()).toContain('Falta que Marta confirme | Saldo de antes, $100.000 en efectivo');
  const pagos = await misPagos(p);
  expect(pagos).toHaveLength(1);
  expect(pagos[0]).toMatchObject({ concepto: 'SALDO_ANTERIOR', monto_centavos: 10_000_000, medio: 'EFECTIVO' });
  await abrirPago(a, id, pagos[0].id, { deCero: true });
  await a.tocar('Sí, los recibí');
  await a.tocar('confirmar-aprobar');
  expect(a.dice()).toContain('Camilo ya tiene su recibo del saldo de antes por $100.000.');
  expect(await saldo()).toMatchObject({ inicial: 70_000_000, pagado: 10_000_000, pendiente: 60_000_000 });
  expect((await cuentaDe(p)).periodos).toEqual(meses);

  await i.abrir(`/mi-contrato/${id}/saldo`, { deCero: true });
  await i.tocar('no-es-asi');
  await i.escribir('Cuenta qué pasó (opcional)', 'Eran 500');
  await i.tocar('Enviar');
  await a.abrir('/panel', { deCero: true });
  expect(a.dice()).toContain('Hay dos versiones del saldo de antes');
  await a.tocar('Aclararlo');
  await a.seguir();
  for (const texto of ['«Este es el saldo de antes»', '«Ese saldo no es así»', 'Eran 500', 'Van abonados $100.000', '$100.000 | Pago aprobado, Efectivo']) {
    expect(a.dice()).toContain(texto);
  }
  await a.tocar('aclarar-corregir');
  await a.escribir('Saldo de antes', '50000');
  await a.tocar('confirmar-corregir-saldo');
  expect(errorDe('resolver')).toMatchObject({ codigo: 'SALDO_MENOR_QUE_LO_ABONADO' });
  expect(a.dice()).toContain('El saldo no puede quedar por debajo de lo que ya se abonó.');

  // Mientras tanto entra en un acuerdo: ya no se corrige así, y lleva al acuerdo.
  const acuerdo = await mientras(a, a, async () => {
    const { se_puede_cubrir } = await listarAcuerdos('arrendador', id);
    const cubre = se_puede_cubrir.map((d) => ({ concepto: d.concepto, ...(d.periodo ? { periodo: d.periodo.slice(0, 10) } : {}) }));
    const pedido = { cubre, iguales: { cantidad: 2, primera: enDias(10) } };
    const { huella } = await previaDeAcuerdo('arrendador', id, pedido);
    return proponerAcuerdo('arrendador', id, { ...pedido, huella });
  });
  await mientras(a, i, () => aceptarAcuerdo('inquilino', id, acuerdo.id));
  await a.escribir('Saldo de antes', '500000');
  await a.tocar('confirmar-corregir-saldo');
  expect(errorDe('resolver')).toMatchObject({ codigo: 'ACUERDO_VIGENTE' });
  await a.tocar('ir-a-lo-del-error');
  await a.seguir();
  expect(a.dice()).toContain(`A Camilo le faltan | ${plata(acuerdo.total_centavos)}`);
  expect(a.dice()).toContain('el saldo de antes. Sin intereses.');
  await i.abrir(`/mi-contrato/${id}/saldo`, { deCero: true });
  expect(i.dice()).toContain('$600.000 | Eran $700.000. Van abonados $100.000. Se paga con las cuotas del acuerdo.');
  expect(i.hayBoton('Ya aboné')).toBe(false);
  // Quien vive ahí cede: el tema se cierra y el saldo queda igual.
  await i.tocar('aclarar-ceder');
  await i.tocar('confirmar-aprobar');
  expect(await saldo()).toMatchObject({ en_desacuerdo: false, pendiente: 60_000_000 });
});
