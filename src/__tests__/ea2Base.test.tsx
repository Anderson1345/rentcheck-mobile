// EA2 B0: un pago de un arreglo o de una cuota nunca sale como el arriendo de un mes, y lo que se debe lo dice el servidor.
import { act } from 'react-test-renderer';

import MesArrendador from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import EstadoCuentaArrendador from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import MePago from '../../app/(arrendador)/me-pago';
import PagoArrendador from '../../app/(arrendador)/pago/[id]';
import ReciboArrendador from '../../app/(arrendador)/pago/[id]/recibo';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import ComoPagar from '../../app/(inquilino)/como-pagar';
import Abonar from '../../app/(inquilino)/mi-contrato/[id]/abonar';
import MesInquilino from '../../app/(inquilino)/mi-contrato/[id]/mes/[periodo]';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { acuerdoVigenteEa2, cuentaEa2, fallo, mesEa2, otroCobroEa2 } from '../pruebas/datosEa2';
import { pagoEjemplo } from '../pruebas/datosPagos';
import { alDiaEjemplo, contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, pulsar } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';

jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(30_000);

const { abrir, seguir, tocar, textos, cerrar, nodo } = caminos({
  '/me-pago': ['arrendador', MePago],
  '/pago/[id]': ['arrendador', PagoArrendador],
  '/pago/[id]/recibo': ['arrendador', ReciboArrendador],
  '/contrato/[id]/estado-cuenta': ['arrendador', EstadoCuentaArrendador],
  '/contrato/[id]/mes/[periodo]': ['arrendador', MesArrendador],
  '/pagos': ['inquilino', MisPagos],
  '/como-pagar': ['inquilino', ComoPagar],
  '/mi-contrato/[id]/abonar': ['inquilino', Abonar],
  '/mi-contrato/[id]/mes/[periodo]': ['inquilino', MesInquilino],
});

const cuenta = (extra: Parameters<typeof cuentaEa2>[0]) =>
  servidor
    .cuando('GET /contratos/c1/estado-cuenta', cuentaEa2(extra))
    .cuando('GET /inquilino/contratos/c1/estado-cuenta', cuentaEa2(extra));

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
  servidor
    .cuando('GET /contratos/c1', contratoDeServicios.arrendador)
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /pagos?contratoId=c1&estado=PENDIENTE', [])
    .cuando('GET /pagos?contratoId=c1&estado=APROBADO', [])
    .cuando('GET /contratos/c1/recibos', []);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

// El servidor guarda lo que no es de un mes con el mes anterior al inicio de la cuenta. Aun si coincidiera con un mes que
// se ve, no es su arriendo.
const deUnArreglo = { concepto: 'ARREGLO' as const, cobro_arreglo_id: 'k1', periodo: '2026-10-01T00:00:00.000Z', periodo_cuenta: null };
const deUnaCuota = { concepto: 'CUOTA_ACUERDO' as const, cuota_id: 'q2', periodo: '2026-10-01T00:00:00.000Z', periodo_cuenta: null };

describe.each([
  ['un arreglo', deUnArreglo],
  ['una cuota', deUnaCuota],
])('un pago de %s', (_nombre, que) => {
  it('no aparece como el arriendo del mes, en ninguno de los dos roles', async () => {
    const pago = pagoEjemplo('p7', { ...que, estado: 'PENDIENTE', medio: 'TRANSFERENCIA' });
    cuenta({});
    servidor
      .cuando('GET /pagos?contratoId=c1&estado=PENDIENTE', [pago])
      .cuando('GET /pagos/mios?contratoId=c1', [pago])
      .cuando('GET /contratos/c1/al-dia?mes=2026-10', alDiaEjemplo({ arriendo: { ...alDiaEjemplo().arriendo, estado: 'FALTA', pagado_centavos: 0 } }))
      .cuando('GET /inquilino/contratos/c1/al-dia?mes=2026-10', alDiaEjemplo({ arriendo: { ...alDiaEjemplo().arriendo, estado: 'FALTA', pagado_centavos: 0 } }));
    const deQuienArrienda = await abrir({ pathname: '/contrato/[id]/mes/[periodo]', params: { id: 'c1', periodo: '2026-10' } });
    expect(nodo(deQuienArrienda, 'revisar-pago', 'onPress')).toBeUndefined();
    expect(textos(deQuienArrienda)).not.toContain('Por revisar');
    const deQuienVive = await abrir({ pathname: '/mi-contrato/[id]/mes/[periodo]', params: { id: 'c1', periodo: '2026-10' } });
    expect(nodo(deQuienVive, 'pagar-arriendo', 'onPress')).toBeDefined();
    expect(textos(deQuienVive)).not.toContain('En revisión');
  });

  it('al revisarlo y en su recibo se dice qué es, sin mes', async () => {
    servidor.cuando('GET /pagos/p7', pagoEjemplo('p7', { ...que, medio: 'TRANSFERENCIA' }));
    const revisar = await abrir({ pathname: '/pago/[id]', params: { id: 'p7' } });
    expect(textos(revisar)).not.toMatch(/octubre\b(?! de 2026)|queda pagado|falta de este mes/);
    servidor
      .cuando('GET /pagos/p7', pagoEjemplo('p7', { ...que, estado: 'APROBADO', situacion: 'CONFIRMADO' }))
      .cuando('GET /pagos/p7/recibo', new Error('sin recibo'));
    const recibo = await abrir({ pathname: '/pago/[id]/recibo', params: { id: 'p7' } });
    expect(textos(recibo)).not.toContain('Arriendo de');
    expect(textos(recibo)).toMatch(/de un arreglo|cuota del acuerdo/i);
  });
});

describe('anotar un pago aparte', () => {
  it('la cuota que toca: sale puesta, se manda con su concepto y nunca con un mes', async () => {
    cuenta({ acuerdo_vigente: acuerdoVigenteEa2() });
    servidor.cuando(
      'POST /contratos/c1/pagos',
      pagoEjemplo('p8', { ...deUnaCuota, estado: 'APROBADO', situacion: 'CONFIRMADO', monto_centavos: 55_000_000 }),
    );
    const raiz = await abrir({ pathname: '/me-pago', params: { contratoId: 'c1', cuotaId: 'q2' } });
    expect(textos(raiz)).toContain('Cuota 2 del acuerdo');
    await tocar(raiz, 'medio-EFECTIVO');
    await pulsar(raiz, 'Anotar el pago');
    const [enviado] = servidor.hechas('POST /contratos/c1/pagos');
    expect(enviado.cuerpo).toMatchObject({ concepto: 'CUOTA_ACUERDO', cuota_id: 'q2', monto_centavos: 55_000_000 });
    expect(enviado.cuerpo).not.toHaveProperty('periodo');
    expect(textos(raiz)).toContain('El pago quedó anotado');
    expect(textos(raiz)).not.toContain('octubre');
  });

  it('una cuota que ya no está por pagar lo dice', async () => {
    cuenta({ acuerdo_vigente: acuerdoVigenteEa2() });
    const raiz = await abrir({ pathname: '/me-pago', params: { contratoId: 'c1', cuotaId: 'q1' } });
    expect(textos(raiz)).toContain('Eso ya no está por pagar');
  });

  it('un mes en acuerdo no se ofrece; si el servidor dice que se paga con la cuota, lleva a ella', async () => {
    cuenta({
      periodos: [mesEa2('2026-09', 'VENCIDO', { en_acuerdo: true, en_mora: false }), mesEa2('2026-10', 'PENDIENTE')],
    });
    servidor.cuando('POST /contratos/c1/pagos', fallo('MES_EN_ACUERDO', { cuota_id: 'q2' }));
    const raiz = await abrir({ pathname: '/me-pago', params: { contratoId: 'c1' } });
    expect(textos(raiz)).not.toContain('septiembre');
    await tocar(raiz, 'medio-EFECTIVO');
    await pulsar(raiz, 'Anotar el pago');
    await tocar(raiz, 'ir-a-lo-del-error');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/me-pago', params: { contratoId: 'c1', cuotaId: 'q2' } });
  });
});

describe('quien vive ahí paga aparte', () => {
  it('la parte de un arreglo: lo que falta sale puesto y no se puede mandar de más', async () => {
    cuenta({ otros_cobros: [otroCobroEa2()] });
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/abonar', params: { id: 'c1', cobroId: 'k1' } });
    expect(textos(raiz)).toContain('Arreglo: Humedad en la habitación. Faltan $90.000');
    await tocar(raiz, 'medio-EFECTIVO');
    await escribirEn(raiz, '¿Cuánto abonaste?', '100000');
    await tocar(raiz, 'enviar-abono');
    expect(textos(raiz)).toContain('Es más de lo que falta.');
    expect(servidor.hechas('POST /pagos')).toHaveLength(0);
    servidor.cuando('POST /pagos', pagoEjemplo('p9', { ...deUnArreglo, monto_centavos: 5_000_000 }));
    await escribirEn(raiz, '¿Cuánto abonaste?', '50000');
    await act(async () => {
      const boton = nodo(raiz, 'enviar-abono', 'onPress');
      boton.props.onPress();
      boton.props.onPress();
    });
    const enviados = servidor.hechas('POST /pagos');
    expect(enviados).toHaveLength(1);
    expect(enviados[0].cuerpo).toMatchObject({ concepto: 'ARREGLO', cobro_arreglo_id: 'k1', monto_centavos: '5000000' });
    expect(enviados[0].cuerpo).not.toHaveProperty('periodo');
  });
});

it('con descuento, lo que toca pagar es lo que dice el servidor y no el canon', async () => {
  cuenta({
    periodos: [mesEa2('2026-10', 'PENDIENTE', { descuentoCentavos: 30_000_000, aPagarCentavos: 100_000_000 })],
  });
  const raiz = await abrir({ pathname: '/como-pagar', params: { contratoId: 'c1', periodo: '2026-10-01' } });
  expect(textos(raiz)).toContain('$1.000.000');
  expect(textos(raiz)).not.toContain('$1.300.000');
});

it('un mes en acuerdo sale con su palabra, sin decir que debe', async () => {
  cuenta({
    periodos: [mesEa2('2026-09', 'VENCIDO', { en_acuerdo: true, en_mora: false }), mesEa2('2026-10', 'PENDIENTE')],
    acuerdo_vigente: acuerdoVigenteEa2(),
  });
  const suyo = await abrir({ pathname: '/contrato/[id]/estado-cuenta', params: { id: 'c1' } });
  expect(textos(suyo)).toContain('En acuerdo, va al día');
  expect(textos(suyo)).not.toMatch(/Debe (?!\|)/);
  const mio = await abrir('/pagos');
  expect(textos(mio)).toContain('En acuerdo, vas al día');
  expect(textos(mio)).not.toMatch(/Debes/);
  await tocar(mio, 'mes-2026-09');
  servidor.cuando('GET /inquilino/contratos/c1/meses/2026-09/cierre', fallo('MES_SIN_TERMINAR'));
  servidor.cuando('GET /inquilino/contratos/c1/al-dia?mes=2026-09', alDiaEjemplo({ mes: '2026-09', arriendo: { ...alDiaEjemplo().arriendo, estado: 'FALTA', vence: '2026-09-05', pagado_centavos: 0, en_acuerdo: true } }));
  const mes = await seguir();
  expect(textos(mes)).toContain('Se paga con las cuotas del acuerdo');
  expect(nodo(mes, 'pagar-arriendo', 'onPress')).toBeUndefined();
});
