// EA2-V, segunda parte: lo que se encontró en la plata al pasear por todas las rutas, con la red mala y con mucho.
// Cada prueba falló antes de su arreglo.
import ProponerArrendador from '../../app/(arrendador)/contrato/[id]/proponer-acuerdo';
import MesArrendador from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import Repartir from '../../app/(arrendador)/recibo-compartido/[id]/repartir';
import ProponerInquilino from '../../app/(inquilino)/mi-contrato/[id]/proponer-acuerdo';
import { promedioDeCerrados } from '../inicio/ingresos';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { cuentaEa2, deudaEa2, fallo, mesEa2 } from '../pruebas/datosEa2';
import { pagoEjemplo } from '../pruebas/datosPagos';
import { previaEjemplo, repartoEjemplo } from '../pruebas/datosReparto';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { pulsar } from '../pruebas/pantallas';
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
jest.mock('../componentes/v6/vibrar', () => ({
  vibrarExito: jest.fn(),
  vibrarAdvertencia: jest.fn(),
}));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, espera } = caminos({
  '/contrato/[id]/proponer-acuerdo': ['arrendador', ProponerArrendador],
  '/contrato/[id]/mes/[periodo]': ['arrendador', MesArrendador],
  '/mi-contrato/[id]/proponer-acuerdo': ['inquilino', ProponerInquilino],
  '/recibo-compartido/[id]/repartir': ['arrendador', Repartir],
});

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [r, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(r, respuesta);
  servidor
    .cuando('GET /contratos/c1', contratoDeServicios.arrendador)
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /auth/capacidades', { ia: { activa: false } });
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('proponer un acuerdo con un pago sin responder', () => {
  it.each([
    ['/contrato', '', 'Respóndelo primero.', '/pago/[id]'],
    ['/mi-contrato', '/inquilino', 'Cuando lo respondan, inténtalo otra vez.', '/enviado/[id]'],
  ])('%s: dice qué hacer según quién mira y lleva a ese pago', async (base, mio, frase, destino) => {
    servidor
      .cuando(`GET ${mio}/contratos/c1/acuerdos`, { se_puede_cubrir: [deudaEa2('2026-09')], acuerdos: [] })
      .cuando(`POST ${mio}/contratos/c1/acuerdos/vista-previa`, fallo('PAGO_POR_REVISAR', { pago_id: 'p7' }));
    const raiz = await abrir({ pathname: `${base}/[id]/proponer-acuerdo`, params: { id: 'c1' } });
    await espera();
    expect(textos(raiz)).toContain(`Hay un pago por revisar de algo de esto. ${frase}`);
    expect(textos(raiz)).not.toContain('antes de anotar otro');
    expect(textos(raiz)).toContain('También puedes quitar eso de lo que cubre el acuerdo.');
    await tocar(raiz, 'ir-a-lo-del-error');
    expect(navegacion.push.mock.calls.at(-1)?.[0]).toMatchObject({ pathname: destino, params: { id: 'p7' } });
  });
});

describe('ninguna pantalla pide de más', () => {
  const leidas = () => servidor.llamadas.filter((l) => l.metodo === 'GET').map((l) => `GET ${l.ruta}`);

  it('un mes que ya terminó: sus pagos se piden una vez y de ahí salen los recibos', async () => {
    const cuenta = cuentaEa2({ periodos: [mesEa2('2026-09', 'PARCIAL', { montoAprobadoCentavos: 50_000_000 })] });
    servidor
      .cuando('GET /contratos/c1/estado-cuenta', cuenta)
      .cuando('GET /contratos/c1/meses/2026-09/cierre', fallo('MES_SIN_TERMINAR'))
      .cuando('GET /contratos/c1/al-dia?mes=2026-09', fallo('NO', undefined, 404))
      .cuando('GET /pagos?contratoId=c1', [
        pagoEjemplo('p1', { estado: 'APROBADO', periodo: '2026-09-01T00:00:00.000Z', monto_centavos: 30_000_000 }),
        pagoEjemplo('p2', { estado: 'APROBADO', periodo: '2026-09-01T00:00:00.000Z', monto_centavos: 20_000_000 }),
      ]);
    const raiz = await abrir({ pathname: '/contrato/[id]/mes/[periodo]', params: { id: 'c1', periodo: '2026-09' } });
    await espera();
    expect(textos(raiz)).toContain('Ver el recibo de $300.000');
    expect(textos(raiz)).toContain('Ver el recibo de $200.000');
    expect(leidas().filter((l) => /pagos|recibos/.test(l))).toEqual(['GET /pagos?contratoId=c1']);
  });

  it('un recibo ya repartido: ni la lista del inmueble ni la regla hasta que se va a cambiar algo', async () => {
    servidor
      .cuando('GET /facturas-servicio/r1/reparto', repartoEjemplo())
      .cuando('GET /contratos', [])
      .cuando('GET /inmuebles/i1/reglas-reparto', [])
      .cuando('GET /inmuebles/i1/facturas-servicio?mes=2026-10', [])
      .cuando('POST /facturas-servicio/r1/reparto/vista-previa', previaEjemplo());
    const raiz = await abrir({ pathname: '/recibo-compartido/[id]/repartir', params: { id: 'r1', inmuebleId: 'i1', mes: '2026-10' } });
    await espera();
    expect(leidas().sort()).toEqual(['GET /contratos', 'GET /facturas-servicio/r1/reparto']);
    await pulsar(raiz, 'Cambiar algo solo en este recibo');
    await espera();
    expect(leidas()).toContain('GET /inmuebles/i1/reglas-reparto');
    expect(textos(raiz)).toContain('Solo para este recibo');
  });
});

it('sin nada recibido en los meses cerrados no hay promedio de $0', () => {
  const mes = (ingresosCentavos: number, enCurso = false) =>
    ({ ingresosCentavos, enCurso }) as Parameters<typeof promedioDeCerrados>[0][number];
  expect(promedioDeCerrados([mes(0), mes(0), mes(500, true)])).toBeNull();
  expect(promedioDeCerrados([mes(0), mes(300), mes(500, true)])).toBe(150);
});


