// El paz y salvo: el de cánones y el completo, por qué todavía no se puede, el PDF, y pedir que se anule.
import { Alert } from 'react-native';

import { responderCobro, proponerCobro } from '../../src/api/mantenimiento';
import { anotarPago, aprobarPago, obtenerPago, reportarPago } from '../../src/api/pagos';
import { archivo, compartidos } from '../archivos';
import { clave, enDias, type Persona } from '../personas';
import { red } from '../red';
import { arreglo, cobroDe, type ConMeses, conTresVencidos, cuentaDe, errorDe, escoger, ENTIENDO, mesDe, MILLON, misPagos } from './ayudas';

let p: ConMeses;
let ultimo: string;
beforeAll(async () => {
  p = await conTresVencidos();
});
beforeEach(() => {
  // La confirmación del teléfono: siempre que sí.
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botones) => {
    botones?.find((b) => b.style !== 'cancel')?.onPress?.();
  });
});
const anotar = (cuerpo: Partial<Parameters<typeof anotarPago>[1]>) =>
  p.a.pide(() => anotarPago(p.id, { monto_centavos: MILLON, fecha: enDias(0), medio: 'TRANSFERENCIA', ...cuerpo }, clave()));
const de = (quien: Persona, x: string) => `/${quien === p.a ? 'contrato' : 'mi-contrato'}/${p.id}/${x}`;
const noProcede = (motivo: string) => ({ codigo: 'PAZ_Y_SALVO_NO_PROCEDE', detalles: { motivo } });

it('mientras algo falte no se puede, y la app lleva a eso', async () => {
  const { a, i, id } = p;
  await a.abrir(de(a, 'paz-y-salvo'), { deCero: true });
  expect(a.dice()).toContain('Todavía no se puede | Camilo debe 3 meses');
  await a.abrir(de(a, 'paz-completo'));
  await a.tocar('ir-a-resolver');
  await a.seguir();
  expect(a.dice()).toContain('Pagos de Camilo');
  await anotar({ periodo: p.P[0] });
  await anotar({ periodo: p.P[1] });
  const pago = await i.pide(() =>
    reportarPago({ contratoId: id, periodo: p.P[2], montoCentavos: MILLON, fechaReportada: enDias(0), comprobante: archivo('comprobante.jpg'), claveIdempotencia: clave() }),
  );
  ultimo = pago.id;
  await a.abrir(de(a, 'paz-y-salvo'), { deCero: true });
  await a.tocar('Crear paz y salvo');
  expect(errorDe('paz-y-salvo')).toMatchObject(noProcede('PAGO_EN_REVISION'));
  expect(a.dice()).toContain('Primero revisa el comprobante pendiente. | Ir a revisar pagos');
  await a.pide(() => aprobarPago(ultimo));

  // La parte de un arreglo que aceptó pagar: no es de un mes, y tampoco deja.
  const arregloId = await arreglo(p, 20_000_000);
  await a.pide(() => proponerCobro(arregloId, 10_000_000, 'Se dañó por un golpe'));
  const cobro = await cobroDe(i, arregloId);
  await i.pide(() => responderCobro('inquilino', arregloId, cobro.id, 'ACEPTO'));
  await a.abrir(de(a, 'paz-y-salvo'), { deCero: true });
  expect(a.dice()).not.toContain('está al día');
  await a.tocar('Crear paz y salvo');
  expect(errorDe('paz-y-salvo')).toMatchObject(noProcede('OTROS_COBROS_PENDIENTES'));
  await a.tocar('ir-a-resolver');
  await a.seguir();
  expect(a.dice()).toContain('Faltan $100.000');
  await anotar({ concepto: 'ARREGLO', cobro_arreglo_id: cobro.id, monto_centavos: 10_000_000 });
});

it('al día se crea el de cánones, sin duplicarlo, y baja en PDF para los dos', async () => {
  const { a, i } = p;
  await a.abrir(de(a, 'paz-y-salvo'), { deCero: true });
  expect(a.dice()).toContain('Camilo está al día | Ya puedes darle el paz y salvo');
  red.cortarDespues(/^POST .*paz-y-salvo/);
  await a.tocar('Crear paz y salvo');
  expect(a.dice()).toContain('PS-000001');
  await a.tocar('Crear paz y salvo');
  expect(a.dice()).toContain('Ya creaste el paz y salvo de hoy');
  expect(a.dice()).not.toContain('PS-000002');
  for (const quien of [a, i]) {
    await quien.abrir(de(quien, 'paz-y-salvo'), { deCero: true });
    const antes = compartidos.length;
    await quien.tocar('Enviar');
    expect(compartidos).toHaveLength(antes + 1);
    expect(new TextDecoder().decode(compartidos.at(-1)?.contenido.slice(0, 5))).toBe('%PDF-');
  }
});

it('un pago que cubre no se anula sin anular antes el paz y salvo, y eso lo decide la otra persona', async () => {
  const { a, i } = p;
  const anular = async () => {
    await a.abrir(`/pago/${ultimo}/anular`, { deCero: true });
    await escoger(a, 'Estaba repetido');
    await escoger(a, ENTIENDO);
    await a.tocar('Anular el pago');
  };
  await anular();
  expect(errorDe('/anular')).toMatchObject({ codigo: 'PAGO_CUBIERTO_POR_PAZ_Y_SALVO' });
  await a.tocar('ir-a-lo-del-error');
  await a.seguir();
  await a.tocar('Pedir que se anule');
  await a.seguir();
  await a.tocar('pedir-anulacion');
  expect(a.dice()).toContain('Escoge por qué.');
  await a.tocar('motivo-OTRO');
  await a.escribir('Escribe la razón', 'Ese pago no era');
  await a.tocar('pedir-anulacion');
  expect(errorDe('pedir-anulacion').estado).toBeLessThan(300);

  await i.abrir('/mi-panel', { deCero: true });
  // Hay varios pagos anotados: se dicen de una vez, y el paz y salvo aparte.
  expect(i.dice()).toContain('Marta anotó 3 pagos tuyos');
  expect(i.dice()).toContain('Marta pide anular un paz y salvo');
  await i.tocar('Mirarlos');
  await i.seguir();
  expect(i.dice()).toContain('Un arreglo, $100.000');
  await i.tocar('Están bien todos');
  expect((await misPagos(p)).filter((x) => x.quien_anoto === 'ARRENDADOR').map((x) => x.respuesta_inquilino)).toEqual(['CONFIRMO', 'CONFIRMO', 'CONFIRMO']);
  await i.abrir(de(i, 'paz-y-salvo'));
  await i.tocar('Responder');
  await i.seguir();
  expect(i.dice()).toContain('Marta quiere anular tu paz y salvo');
  expect(i.dice()).toContain('Ese pago no era');
  await i.tocar('no-acepto');
  await a.abrir(de(a, 'paz-y-salvo'), { deCero: true });
  expect(a.dice()).toContain('Pedir que se anule');
  await a.tocar('Pedir que se anule');
  await a.seguir();
  await a.tocar('motivo-OTRO');
  await a.escribir('Escribe la razón', 'De verdad no era');
  await a.tocar('pedir-anulacion');
  await i.abrir(de(i, 'paz-y-salvo'), { deCero: true });
  await i.tocar('Responder');
  await i.seguir();
  await escoger(i, ENTIENDO);
  await i.tocar('Aceptar que se anule');
  for (const quien of [a, i]) {
    await quien.abrir(de(quien, 'paz-y-salvo'), { deCero: true });
    expect(quien.dice()).toMatch(/PS-000001 \| Hasta el [^|]*\. Anulado/);
  }
  await anular();
  expect((await a.pide(() => obtenerPago(ultimo))).estado).toBe('ANULADO');
  expect(mesDe(await cuentaDe(p), p.P[2]).estado).toBe('VENCIDO');
  await anotar({ periodo: p.P[2] });
});

it('el completo dice qué tiene respaldo y qué lo dices tú', async () => {
  const { a, i } = p;
  await a.abrir(de(a, 'paz-completo'), { deCero: true });
  expect(a.dice()).toContain('Con respaldo en RentCheck | Arriendo: de ');
  await a.escribir('¿Cómo recibiste el lugar?', 'Limpio y sin daños');
  await a.tocar('llaves-si');
  await escoger(a, ENTIENDO);
  await a.tocar('Crear paz y salvo');
  expect(a.dice()).toContain('Paz y salvo PS-000002 creado');
  await i.abrir(de(i, 'paz-y-salvo'), { deCero: true });
  expect(i.dice()).toMatch(/PS-000002 \| Hasta el [^|]*\. Completo/);
});
