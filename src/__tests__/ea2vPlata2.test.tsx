// EA2-V, segunda parte: lo que se encontró en la plata al pasear por todas las rutas, con la red mala y con mucho.
// Cada prueba falló antes de su arreglo.
import MesServicio from '../../app/(arrendador)/contrato/[id]/servicio';
import Saldo from '../../app/(arrendador)/contrato/[id]/saldo';
import ReciboArrendador from '../../app/(arrendador)/pago/[id]/recibo';
import ReciboInquilino from '../../app/(inquilino)/mi-contrato/[id]/recibo';
import ProponerArrendador from '../../app/(arrendador)/contrato/[id]/proponer-acuerdo';
import MesArrendador from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import Repartir from '../../app/(arrendador)/recibo-compartido/[id]/repartir';
import ProponerInquilino from '../../app/(inquilino)/mi-contrato/[id]/proponer-acuerdo';
import { ErrorApi } from '../api/cliente';
import { promedioDeCerrados } from '../inicio/ingresos';
import { textoSegunQuien } from '../pagos/errorConDestino';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { cuentaEa2, deudaEa2, fallo, mesEa2 } from '../pruebas/datosEa2';
import { pagoEjemplo } from '../pruebas/datosPagos';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { facturaCompartida, previaEjemplo, repartoEjemplo } from '../pruebas/datosReparto';
import { alDiaEjemplo, contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { campoDe, escribirEn, pulsar } from '../pruebas/pantallas';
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
  '/contrato/[id]/servicio': ['arrendador', MesServicio],
  '/contrato/[id]/saldo': ['arrendador', Saldo],
  '/pago/[id]/recibo': ['arrendador', ReciboArrendador],
  '/mi-contrato/[id]/recibo': ['inquilino', ReciboInquilino],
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

/** Como en el teléfono: la respuesta no llega en el mismo instante. */
const enUnRato = (respuesta: unknown) => () => new Promise((r) => setTimeout(() => r(respuesta), 30));

describe('lo que cambia mientras se mira', () => {
  const recibo = {
    numero: 7,
    etiqueta: 'R-000007',
    emitido_en: '2026-10-01T21:00:00.000Z',
    url_firmada: 'https://x/recibo.pdf',
    hash_sha256: 'a'.repeat(64),
    url_verificacion: 'https://x/v',
  };
  const aprobado = pagoEjemplo('p1', { estado: 'APROBADO', situacion: 'CONFIRMADO' });
  const anulado = pagoEjemplo('p1', { estado: 'ANULADO', situacion: 'ANULADO', anulado_en: '2026-10-02T15:00:00.000Z' });

  it('quien vive ahí baja un recibo que acaban de anular: la pantalla dice que ya no vale', async () => {
    servidor
      .cuando('GET /inquilino/contratos/c1/pagos/p1/recibo', recibo)
      .cuando('GET /inquilino/contratos/c1/recibos', [
        { pago_id: 'p1', periodo: '2026-10-01T00:00:00.000Z', concepto: 'CANON', monto_centavos: 100_000_000, recibo },
      ])
      .cuando('GET /inquilino/contratos/c1/estado-cuenta', cuentaEa2({}))
      .cuando('GET /pagos/mios?contratoId=c1', [aprobado]);
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/recibo', params: { id: 'c1', pagoId: 'p1' } });
    await espera();
    expect(textos(raiz)).toContain('Guárdalo como prueba');
    servidor
      .cuando('GET /inquilino/contratos/c1/pagos/p1/recibo', fallo('PAGO_NO_APROBADO'))
      .cuando('GET /pagos/mios?contratoId=c1', [anulado]);
    await pulsar(raiz, 'Descargar o enviar');
    await espera();
    expect(textos(raiz)).toContain('Este recibo ya no vale');
    expect(textos(raiz)).not.toContain('Guárdalo como prueba');
  });

  it('quien arrienda, lo mismo: y ya no ofrece enviarlo', async () => {
    servidor.cuando('GET /pagos/p1', aprobado).cuando('GET /pagos/p1/recibo', recibo);
    const raiz = await abrir({ pathname: '/pago/[id]/recibo', params: { id: 'p1' } });
    await espera();
    servidor.cuando('GET /pagos/p1', anulado).cuando('GET /pagos/p1/recibo', fallo('PAGO_NO_APROBADO'));
    await pulsar(raiz, 'Enviar o descargar');
    await espera();
    expect(textos(raiz)).toContain('Este recibo ya no vale');
    expect(textos(raiz)).toContain('Descargar el recibo anulado');
    expect(textos(raiz)).not.toContain('Enviar por enlace');
    expect(textos(raiz)).not.toContain('Solo los pagos aprobados tienen recibo.');
  });

  const existente = {
    ...contratoListaEjemplo({ id: 'c1', fecha_inicio: '2023-03-15T00:00:00.000Z' }),
    inquilino: { id: 'q1', nombre: 'Gloria Peña', telefono: '3001234567', cedula: null },
    origen: 'YA_EXISTIA',
    acuerdo: 'ESCRITO',
    cuentas_desde: '2026-11-01T00:00:00.000Z',
  };
  const saldo = (pagado: number) => ({ inicial: 40_000_000, pagado, pendiente: 40_000_000 - pagado, en_desacuerdo: false, desacuerdo: null });

  it('corregir el saldo cuando ya hubo un pago: no se hace y dice por qué', async () => {
    servidor
      .cuando('GET /contratos/c1', existente)
      .cuando('GET /contratos/c1/estado-cuenta', cuentaEa2({}))
      .cuando('GET /contratos/c1/saldo-anterior', saldo(0))
      .cuando('GET /pagos?contratoId=c1', []);
    const raiz = await abrir({ pathname: '/contrato/[id]/saldo', params: { id: 'c1', corregir: '1' } });
    await escribirEn(raiz, '¿Cuánto en total?', '300000');
    servidor
      .cuando('PATCH /contratos/c1/saldo-anterior', fallo('SALDO_NO_EDITABLE'))
      .cuando('GET /contratos/c1/saldo-anterior', saldo(10_000_000))
      .cuando('GET /pagos?contratoId=c1', [pagoEjemplo('p1', { concepto: 'SALDO_ANTERIOR', estado: 'APROBADO', monto_centavos: 10_000_000 })]);
    await pulsar(raiz, 'Guardar');
    await espera();
    expect(textos(raiz)).toContain('Del saldo de antes faltan | $300.000');
    expect(textos(raiz)).toContain('Ya no se puede corregir: hay pagos anotados');
  });

  it('sin saldo de antes, un error al guardar no borra lo escrito', async () => {
    servidor
      .cuando('GET /contratos/c1', existente)
      .cuando('GET /contratos/c1/estado-cuenta', cuentaEa2({}))
      .cuando('GET /contratos/c1/saldo-anterior', fallo('NO_ENCONTRADO', undefined, 404))
      .cuando('GET /pagos?contratoId=c1', [])
      .cuando('PATCH /contratos/c1/saldo-anterior', fallo('SALDO_CUBIERTO_POR_PAZ_Y_SALVO'));
    const raiz = await abrir({ pathname: '/contrato/[id]/saldo', params: { id: 'c1', corregir: '1' } });
    await tocar(raiz, 'debe-SI');
    await escribirEn(raiz, '¿Cuánto en total?', '300000');
    servidor.cuando('GET /contratos/c1/saldo-anterior', enUnRato(fallo('NO_ENCONTRADO', undefined, 404)));
    await pulsar(raiz, 'Guardar');
    await espera(60);
    expect(campoDe(raiz, '¿Cuánto en total?')?.props.value).toBe('300.000');
    expect(textos(raiz)).toContain('Un paz y salvo vigente dice que no debe nada de antes.');
    expect(textos(raiz)).toContain('Pedir que se anule el paz y salvo');
  });

  describe('un recibo que falta repartir', () => {
    const lista = (extra = {}) => [facturaCompartida(extra)];
    const abrirlo = () => abrir({ pathname: '/recibo-compartido/[id]/repartir', params: { id: 'r1', inmuebleId: 'i1', mes: '2026-10' } });
    beforeEach(() => {
      servidor
        .cuando('GET /facturas-servicio/r1/reparto', fallo('NO_ENCONTRADO', undefined, 404))
        .cuando('GET /contratos', [])
        .cuando('GET /inmuebles/i1/reglas-reparto', [])
        .cuando('GET /inmuebles/i1/facturas-servicio?mes=2026-10', lista())
        .cuando('POST /facturas-servicio/r1/reparto/vista-previa', previaEjemplo({ cambia: true }));
    });

    it('si el reparto cambió, lo dice sin volver a empezar', async () => {
      const raiz = await abrirlo();
      await espera();
      servidor
        .cuando('POST /facturas-servicio/r1/reparto', fallo('REPARTO_CAMBIO'))
        .cuando('GET /facturas-servicio/r1/reparto', enUnRato(fallo('NO_ENCONTRADO', undefined, 404)));
      await tocar(raiz, 'enviar-reparto');
      await espera(60);
      expect(textos(raiz)).toContain('El reparto cambió desde que lo viste.');
    });

    it('si se anuló mientras tanto, ya no se ofrece enviarlo', async () => {
      const raiz = await abrirlo();
      await espera();
      servidor
        .cuando('POST /facturas-servicio/r1/reparto', fallo('FACTURA_ANULADA'))
        .cuando('GET /inmuebles/i1/facturas-servicio?mes=2026-10', lista({ anulada_en: '2026-10-02T15:00:00.000Z' }));
      await tocar(raiz, 'enviar-reparto');
      await espera();
      expect(textos(raiz)).toContain('Este recibo está anulado | Ya no se reparte.');
      expect(textos(raiz)).not.toContain('Enviar a los');
    });
  });
});

it('un servicio sin decir quién lo paga lleva a decirlo', async () => {
  servidor.cuando('GET /contratos/c1/al-dia?mes=2026-10', alDiaEjemplo({ servicios: [] }));
  const raiz = await abrir({ pathname: '/contrato/[id]/servicio', params: { id: 'c1', servicio: 'GAS', mes: '2026-10' } });
  expect(textos(raiz)).toContain('Falta decir quién paga el gas');
  await pulsar(raiz, 'Decir quién paga');
  expect(navegacion.push).toHaveBeenLastCalledWith({
    pathname: '/inmueble/[id]/unidad/[unidadId]/quien-paga',
    params: { id: 'i1', unidadId: 'u1', servicio: 'GAS' },
  });
});

it('unas cuotas que no sirven dicen la razón de verdad, no siempre la misma', () => {
  const error = new ErrorApi({ status: 400, codigo: 'CUOTAS_INVALIDAS', mensaje: 'Cada cuota puede ser de hasta 20 millones. Usa más cuotas.', detalles: null });
  expect(textoSegunQuien(error, 'inquilino')).toBe('Cada cuota puede ser de hasta 20 millones. Usa más cuotas.');
  expect(textoSegunQuien(fallo('NO_SE_DEBE'), 'inquilino')).toBeNull();
});

it('sin nada recibido en los meses cerrados no hay promedio de $0', () => {
  const mes = (ingresosCentavos: number, enCurso = false) =>
    ({ ingresosCentavos, enCurso }) as Parameters<typeof promedioDeCerrados>[0][number];
  expect(promedioDeCerrados([mes(0), mes(0), mes(500, true)])).toBeNull();
  expect(promedioDeCerrados([mes(0), mes(300), mes(500, true)])).toBe(150);
});


