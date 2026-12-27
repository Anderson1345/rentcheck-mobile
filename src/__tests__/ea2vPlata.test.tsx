// EA2-V: lo que se encontró en la plata al probar la app contra el servidor de verdad. Cada prueba falló antes de su arreglo.
import { Alert } from 'react-native';
import type { ReactTestRenderer } from 'react-test-renderer';

import MePago from '../../app/(arrendador)/me-pago';
import Cobrar from '../../app/(arrendador)/cobrar';
import AcuerdoArrendador from '../../app/(arrendador)/contrato/[id]/acuerdo';
import MesArrendador from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import PazYSalvo from '../../app/(arrendador)/contrato/[id]/paz-y-salvo';
import Ingresos from '../../app/(arrendador)/ingresos';
import CobroArrendador from '../../app/(arrendador)/mantenimiento/[id]/cobro';
import ProponerCobro from '../../app/(arrendador)/mantenimiento/[id]/proponer';
import MiPanel from '../../app/(inquilino)/(pestanas)/mi-panel';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import Abonar from '../../app/(inquilino)/mi-contrato/[id]/abonar';
import MesInquilino from '../../app/(inquilino)/mi-contrato/[id]/mes/[periodo]';
import Reclamar from '../../app/(inquilino)/mi-contrato/[id]/reclamar';
import ReportarPago from '../../app/(inquilino)/reportar-pago';
import CobroInquilino from '../../app/(inquilino)/solicitud/[id]/cobro';
import { comoIguales, valorDeCuotas } from '../acuerdos/textos';
import { destinoDeError } from '../pagos/errorConDestino';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import {
  acuerdoEa2,
  acuerdoVigenteEa2,
  arregloEa2,
  arregloInquilinoEa2,
  cobroEa2,
  cuentaEa2,
  cuotaEa2,
  deudaEa2,
  fallo,
  mesEa2,
  otroCobroEa2,
} from '../pruebas/datosEa2';
import { pagoEjemplo } from '../pruebas/datosPagos';
import { morosoEjemplo, panelEjemplo } from '../pruebas/datosPanel';
import { miParteEjemplo } from '../pruebas/datosReparto';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, pulsar, respuestaDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';
import type { EstadoCuenta } from '../api/contratos';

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
const mockFoto = { uri: 'file:///cache/foto.jpg', name: 'foto.jpg', type: 'image/jpeg' };
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: async () => ({ tipo: 'elegida', archivo: mockFoto }),
}));
jest.mock('../utilidades/comprobante', () => ({
  ...jest.requireActual('../utilidades/comprobante'),
  prepararFoto: async () => mockFoto,
}));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, seguir, espera } = caminos({
  '/me-pago': ['arrendador', MePago],
  '/cobrar': ['arrendador', Cobrar],
  '/ingresos': ['arrendador', Ingresos],
  '/contrato/[id]/acuerdo': ['arrendador', AcuerdoArrendador],
  '/contrato/[id]/mes/[periodo]': ['arrendador', MesArrendador],
  '/contrato/[id]/paz-y-salvo': ['arrendador', PazYSalvo],
  '/mi-contrato/[id]/reclamar': ['inquilino', Reclamar],
  '/mantenimiento/[id]/cobro': ['arrendador', CobroArrendador],
  '/mantenimiento/[id]/proponer': ['arrendador', ProponerCobro],
  '/mi-panel': ['inquilino', MiPanel],
  '/pagos': ['inquilino', MisPagos],
  '/reportar-pago': ['inquilino', ReportarPago],
  '/mi-contrato/[id]/abonar': ['inquilino', Abonar],
  '/mi-contrato/[id]/mes/[periodo]': ['inquilino', MesInquilino],
  '/solicitud/[id]/cobro': ['inquilino', CobroInquilino],
});

const SUYA = 'GET /contratos/c1/estado-cuenta';
const MIA = 'GET /inquilino/contratos/c1/estado-cuenta';
const cuentas = (extra: Partial<EstadoCuenta>) => {
  const cuenta = cuentaEa2(extra);
  servidor.cuando(SUYA, cuenta).cuando(MIA, cuenta);
};
const hay = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [r, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(r, respuesta);
  servidor
    .cuando('GET /contratos/c1', contratoDeServicios.arrendador)
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /inquilino/mi-arriendo', [])
    .cuando('GET /auth/capacidades', { ia: { activa: false } })
    .cuando('GET /contratos/c1/acuerdos', { se_puede_cubrir: [], acuerdos: [] })
    .cuando('GET /inquilino/contratos/c1/acuerdos', { se_puede_cubrir: [], acuerdos: [] })
    .cuando('GET /contratos/c1/acuerdos/a1/documento', fallo('NO', undefined, 404))
    .cuando('GET /pagos?contratoId=c1&estado=PENDIENTE', [])
    .cuando('GET /pagos?contratoId=c1', []);
  cuentas({});
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('dejar de descontar: los mismos meses que quita el servidor', () => {
  const descuentos = ['2026-09', '2026-10', '2026-11'].map((mes) => ({
    periodo: `${mes}-01T00:00:00.000Z`,
    valor_centavos: 39_000_000,
    quitado: false,
  }));
  const cobro = (quien: 'ARRENDADOR' | 'INQUILINO') =>
    cobroEa2({
      sentido: 'SE_LE_DESCUENTA',
      propuesto_por: 'INQUILINO',
      estado: 'ACEPTADO',
      valor_centavos: 117_000_000,
      costo_centavos: null,
      descuentos,
      quitar_pedido_por: quien,
    });
  const enCurso = (extra = {}) => mesEa2('2026-10', 'PENDIENTE', { descuentoCentavos: 39_000_000, aPagarCentavos: 91_000_000, ...extra });
  const PENDIENTE = 'GET /pagos?contratoId=c1&estado=PENDIENTE';
  const verlo = async (mes: ReturnType<typeof mesEa2>) => {
    cuentas({
      periodos: [mesEa2('2026-09', 'VENCIDO', { descuentoCentavos: 39_000_000, aPagarCentavos: 91_000_000 }), mes],
      descuentos_por_venir: [{ periodo: '2026-11-01T00:00:00.000Z', valor_centavos: 39_000_000 }],
    });
    servidor.cuando('GET /solicitudes-mantenimiento/s1', arregloEa2({ cobros: [cobro('INQUILINO')] }));
    const raiz = await abrir({ pathname: '/mantenimiento/[id]/cobro', params: { id: 's1', cobroId: 'k1' } });
    await espera();
    const todo = textos(raiz);
    return todo.slice(todo.indexOf('Si aceptas, ya no se descuenta'));
  };

  it('sin ningún pago cambian el mes en curso y los que vienen', async () => {
    const dice = await verlo(enCurso());
    expect(dice).toContain('Octubre | Recibirías $1.300.000 | $390.000 | Noviembre | Recibirías $1.300.000 | $390.000');
    expect(dice).not.toContain('Septiembre');
  });

  it.each([
    ['con un abono', enCurso({ montoAprobadoCentavos: 10_000_000 }), []],
    ['con una transferencia por revisar', enCurso({ estado: 'EN_REVISION' }), []],
    [
      'con un efectivo por confirmar, que la cuenta no dice',
      enCurso(),
      [pagoEjemplo('p1', { contrato_id: 'c1', estado: 'PENDIENTE', medio: 'EFECTIVO', concepto: 'CANON', periodo: '2026-10-01T00:00:00.000Z' })],
    ],
  ])('%s el mes en curso se queda como está', async (_, mes, pendientes) => {
    servidor.cuando(PENDIENTE, pendientes);
    const dice = await verlo(mes);
    expect(dice).toContain('Noviembre | Recibirías $1.300.000');
    expect(dice).not.toContain('Octubre');
  });

  it('quien vive ahí ve los mismos', async () => {
    cuentas({ periodos: [enCurso()], descuentos_por_venir: [{ periodo: '2026-11-01T00:00:00.000Z', valor_centavos: 39_000_000 }] });
    servidor
      .cuando('GET /inquilino/solicitudes/s1', arregloInquilinoEa2({ cobros: [cobro('ARRENDADOR')] }))
      .cuando('GET /pagos/mios?contratoId=c1', [
        pagoEjemplo('p1', { contrato_id: 'c1', estado: 'PENDIENTE', medio: 'EFECTIVO', concepto: 'CANON', periodo: '2026-10-01T00:00:00.000Z' }),
      ]);
    const raiz = await abrir({ pathname: '/solicitud/[id]/cobro', params: { id: 's1', cobroId: 'k1' } });
    await espera();
    const dice = textos(raiz).split('Si aceptas, ya no se descuenta')[1];
    expect(dice).toContain('Noviembre | Pagarías $1.300.000');
    expect(dice).not.toContain('Octubre');
  });

  it('un mes por venir con otro descuento dice lo que de verdad se pagaría', async () => {
    cuentas({ descuentos_por_venir: [{ periodo: '2026-11-01T00:00:00.000Z', valor_centavos: 39_000_000 }] });
    const suyo = cobroEa2({
      sentido: 'SE_LE_DESCUENTA',
      propuesto_por: 'INQUILINO',
      estado: 'ACEPTADO',
      valor_centavos: 20_000_000,
      costo_centavos: null,
      descuentos: [{ periodo: '2026-11-01T00:00:00.000Z', valor_centavos: 20_000_000, quitado: false }],
    });
    servidor.cuando('GET /inquilino/solicitudes/s1', arregloInquilinoEa2({ cobros: [suyo] }));
    const raiz = await abrir({ pathname: '/solicitud/[id]/cobro', params: { id: 's1', cobroId: 'k1' } });
    // $190.000 son del otro arreglo.
    expect(textos(raiz)).toContain('Noviembre | Pagas $910.000 | – $200.000');
  });

  it('si se quitó todo antes de descontar algo, no dice que la propuesta se retiró', async () => {
    const quitado = cobroEa2({
      sentido: 'SE_LE_DESCUENTA',
      propuesto_por: 'INQUILINO',
      estado: 'RETIRADO',
      descuentos: descuentos.map((d) => ({ ...d, quitado: true })),
    });
    servidor.cuando('GET /inquilino/solicitudes/s1', arregloInquilinoEa2({ cobros: [quitado] }));
    const raiz = await abrir({ pathname: '/solicitud/[id]/cobro', params: { id: 's1', cobroId: 'k1' } });
    expect(textos(raiz)).toContain('Ya no se descuenta del arriendo');
    expect(textos(raiz)).not.toContain('La propuesta se retiró');
  });
});

describe('la cuenta cambia mientras se escribe', () => {
  const conFoto = async (ruta: { pathname: string; params: object }) => {
    const raiz = await abrir(ruta);
    await pulsar(raiz, 'Tomar foto');
    await espera();
    return raiz;
  };
  const DEBE = [mesEa2('2026-08', 'VENCIDO'), mesEa2('2026-09', 'VENCIDO'), mesEa2('2026-10', 'PENDIENTE')];

  it('el mes quedó en un acuerdo: enviar el comprobante lleva a la cuota que toca', async () => {
    cuentas({ periodos: DEBE });
    const raiz = await conFoto({ pathname: '/reportar-pago', params: { contratoId: 'c1', periodo: '2026-08-01' } });
    servidor.cuando('POST /pagos', fallo('MES_EN_ACUERDO', { cuota_id: 'q2' }));
    cuentas({ periodos: DEBE.map((m) => ({ ...m, en_acuerdo: m.estado === 'VENCIDO' })), acuerdo_vigente: acuerdoVigenteEa2() });
    await tocar(raiz, 'enviar-comprobante');
    expect(textos(raiz)).toContain('Ir a esa cuota');
    await tocar(raiz, 'ir-a-lo-del-error');
    expect(textos(await seguir())).toContain('Cuota 2 del acuerdo');
  });

  it.each(['TRANSFERENCIA', 'EFECTIVO'])('el mes ya se pagó (%s): sigue siendo ese, no se pasa solo al siguiente', async (medio) => {
    cuentas({ periodos: DEBE });
    const efectivo = medio === 'EFECTIVO';
    const ruta = { pathname: '/reportar-pago', params: { contratoId: 'c1', periodo: '2026-08-01', ...(efectivo ? { medio } : {}) } };
    const raiz = efectivo ? await abrir(ruta) : await conFoto(ruta);
    servidor.cuando('POST /pagos', fallo('PERIODO_YA_PAGADO'));
    cuentas({ periodos: [mesEa2('2026-08', 'PAGADO'), ...DEBE.slice(1)] });
    await tocar(raiz, efectivo ? 'enviar-efectivo' : 'enviar-comprobante');
    await espera();
    expect(respuestaDe(raiz, 'Es el pago de')).toBe('Agosto');
    await tocar(raiz, efectivo ? 'enviar-efectivo' : 'enviar-comprobante');
    expect(servidor.hechas('POST /pagos').map((l) => (l.cuerpo as { periodo: string }).periodo)).toEqual(['2026-08-01', '2026-08-01']);
  });

  it('con el contrato terminado, el último mes enviado termina en «Listo» y no en «no tiene meses»', async () => {
    const [contrato] = RUTAS_DE_EJEMPLO['GET /inquilino/contratos'] as object[];
    servidor.cuando('GET /inquilino/contratos', [{ ...contrato, estado: 'VENCIDO' }]);
    cuentas({ periodos: [mesEa2('2026-09', 'VENCIDO')] });
    const raiz = await conFoto({ pathname: '/reportar-pago', params: { contratoId: 'c1', periodo: '2026-09-01' } });
    servidor.cuando('POST /pagos', pagoEjemplo('p1'));
    cuentas({ periodos: [mesEa2('2026-09', 'EN_REVISION')] });
    await tocar(raiz, 'enviar-comprobante');
    await espera();
    expect(textos(raiz)).toContain('Listo, ya lo enviaste');
  });

  it('se abonó algo de la cuota: dice cuánto falta ahora y conserva lo escrito', async () => {
    cuentas({ acuerdo_vigente: acuerdoVigenteEa2() });
    const raiz = await conFoto({ pathname: '/mi-contrato/[id]/abonar', params: { id: 'c1', cuotaId: 'q2' } });
    servidor.cuando('POST /pagos', fallo('SUPERA_LA_CUOTA', { pendiente_centavos: 45_000_000 }));
    await tocar(raiz, 'enviar-abono');
    expect(textos(raiz)).toContain('Cuota 2 del acuerdo. Faltan $450.000');
    expect(textos(raiz)).toContain('Mientras tanto se abonó algo: ahora faltan $450.000.');
    // Con lo de antes ya no sale otra petición: la app sabe que no cabe.
    await tocar(raiz, 'enviar-abono');
    expect(servidor.hechas('POST /pagos')).toHaveLength(1);
  });

  it('repetir una propuesta que sí había llegado abre la que hay', async () => {
    servidor
      .cuando('GET /solicitudes-mantenimiento/s1', arregloEa2({ estado: 'RESUELTO', costo_centavos: 18_000_000 }))
      .cuando('POST /solicitudes-mantenimiento/s1/cobros', fallo('YA_HAY_UN_COBRO', { cobro_arreglo_id: 'k1' }));
    const raiz = await abrir({ pathname: '/mantenimiento/[id]/proponer', params: { id: 's1' } });
    await escribirEn(raiz, '¿Por qué se lo propones?', 'Fue un golpe');
    await pulsar(raiz, 'Proponérselo a Julián');
    await espera();
    expect(navegacion.replace.mock.lastCall?.[0]).toEqual({ pathname: '/mantenimiento/[id]/cobro', params: { id: 's1', cobroId: 'k1' } });
  });
});

describe('acuerdos', () => {
  const cuotas = (valores: number[]) => valores.map((v, i) => cuotaEa2(i + 1, 'PENDIENTE', `2026-${10 + i}-20`, { valor_centavos: v }));

  it('el servidor pone los pesos que sobran en las primeras: siguen siendo cuotas iguales', () => {
    const tres = cuotas([133_333_400, 133_333_300, 133_333_300]);
    expect(valorDeCuotas(tres)).toEqual({ valor: 133_333_300, salvo: 'La primera, de $1.333.334' });
    expect(comoIguales(tres)).toEqual({ cantidad: 3, primera: '2026-10-20' });
    expect(valorDeCuotas([...cuotas([100, 100]), ...cuotas([0, 0])].map((c, i) => ({ ...c, valor_centavos: i < 2 ? 200 : 100 }))).salvo).toBe('Algunas, de un peso más');
    expect(comoIguales(cuotas([50_000_000, 50_000_000, 10_000_000]))).toBeNull();
  });

  it('un mes que debe algo por fuera no dice «cuota vencida» ni «vas al día»', async () => {
    const vigente = acuerdoVigenteEa2();
    cuentas({
      periodos: [mesEa2('2026-08', 'VENCIDO', { en_acuerdo: true, en_mora: true }), mesEa2('2026-10', 'PENDIENTE')],
      acuerdo_vigente: vigente,
    });
    expect(textos(await abrir('/pagos'))).toContain('Falta algo que el acuerdo no cubre | agosto | Falta una parte');
    expect(textos(await abrir('/mi-panel'))).toContain('Falta algo que el acuerdo no cubre');
    // Se le habla a quien vive ahí: no dice «Debe».
    expect(textos(await abrir({ pathname: '/mi-contrato/[id]/mes/[periodo]', params: { id: 'c1', periodo: '2026-08' } }))).toContain(
      'Falta una parte que el acuerdo no cubre',
    );
    servidor.cuando('GET /contratos/c1/acuerdos', {
      se_puede_cubrir: [deudaEa2('2026-08', { en_acuerdo: true })],
      acuerdos: [acuerdoEa2({ estado: 'VIGENTE', aceptado_en: '2026-10-01T16:00:00.000Z', cuota_que_toca: 'q1' })],
    });
    const raiz = await abrir({ pathname: '/contrato/[id]/acuerdo', params: { id: 'c1' } });
    expect(textos(raiz)).toContain('Agosto: faltan $475.000 que el acuerdo no cubre');
  });

  it('con una cuota vencida, Inicio cuenta solo los meses que se pagan directo', async () => {
    cuentas({
      periodos: [
        mesEa2('2026-06', 'VENCIDO', { en_acuerdo: true, en_mora: true }),
        mesEa2('2026-07', 'VENCIDO', { en_acuerdo: true, en_mora: true }),
        mesEa2('2026-08', 'VENCIDO'),
        mesEa2('2026-09', 'VENCIDO'),
      ],
      acuerdo_vigente: acuerdoVigenteEa2({ con_cuota_vencida: true }),
    });
    servidor.cuando('GET /inquilino/contratos/c1/panel', {
      ...(RUTAS_DE_EJEMPLO['GET /inquilino/contratos/c1/panel'] as object),
      periodos_vencidos: { cantidad: 4, total_pendiente_centavos: 520_000_000, periodos: [] },
    });
    const dice = textos(await abrir('/mi-panel'));
    expect(dice).toContain('Debes 2 meses | Aparte de las cuotas del acuerdo.');
    expect(dice).not.toContain('Debes 4 meses');
  });

  it('Cobrar habla de la cuota, y dice qué más debe', async () => {
    const vigente = acuerdoEa2({ estado: 'VIGENTE', con_cuota_vencida: true, cuota_que_toca: 'q1', aceptado_en: '2026-09-01T16:00:00.000Z' });
    servidor
      .cuando('GET /contratos/c1/avisos-cobro', { ultimos: [] })
      .cuando('GET /contratos/c1/acuerdos', { se_puede_cubrir: [], acuerdos: [vigente] })
      .cuando(
        'GET /arrendadores/panel',
        panelEjemplo({
          calculado_para: '2026-10-02',
          mora: { contratos: 1, periodos: 3, total_centavos: 390_000_000 },
          morosos: [
            morosoEjemplo({
              contrato_id: 'c1',
              periodos_detalle: ['2026-07', '2026-08', '2026-09'].map((mes) => ({ periodo: `${mes}-01`, estado: 'VENCIDO' as const, saldo_centavos: 130_000_000 })),
            }),
          ],
        }),
      );
    const raiz = await abrir({ pathname: '/cobrar', params: { contratoId: 'c1' } });
    expect(textos(raiz)).toContain('debe la cuota 1');
    // Agosto y septiembre van en el acuerdo.
    expect(textos(raiz)).toContain('También debe julio | ');
  });

  it.each(['/contrato', '/mi-contrato'])('un mes pagado con cuotas no dice que falta su recibo (%s)', async (base) => {
    cuentas({ periodos: [mesEa2('2026-09', 'PAGADO'), mesEa2('2026-10', 'PENDIENTE')] });
    const recibos = [{ pago_id: 'p1', periodo: '2026-07-01T00:00:00.000Z', concepto: 'CUOTA_ACUERDO', monto_centavos: 130_000_000, recibo: null }];
    const pagado = pagoEjemplo('p1', { estado: 'APROBADO', concepto: 'CUOTA_ACUERDO', periodo: '2026-07-01T00:00:00.000Z' });
    servidor.cuando('GET /pagos?contratoId=c1', [pagado]).cuando('GET /inquilino/contratos/c1/recibos', recibos);
    const mio = base === '/mi-contrato' ? '/inquilino' : '';
    servidor
      .cuando(`GET ${mio}/contratos/c1/meses/2026-09/cierre`, fallo('MES_SIN_TERMINAR'))
      .cuando(`GET ${mio}/contratos/c1/al-dia?mes=2026-09`, fallo('NO', undefined, 404));
    const raiz = await abrir({ pathname: `${base}/[id]/mes/[periodo]`, params: { id: 'c1', periodo: '2026-09' } });
    expect(textos(raiz)).toContain('Se pagó con las cuotas de un acuerdo');
    expect(textos(raiz)).not.toContain('Todavía no encontramos el recibo');
  });
});

describe('volver a enviar y saber a dónde ir', () => {
  const PAZ = 'GET /contratos/c1/paz-y-salvo';

  it('un reclamo que sí había llegado no dice que «hay que responderlo»: vuelve a su parte', async () => {
    servidor
      .cuando('GET /inquilino/contratos/c1/partes', [miParteEjemplo()])
      .cuando(`POST /inquilino/contratos/c1/partes/${miParteEjemplo().id}/reclamo`, fallo('PARTE_EN_RECLAMO'));
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/reclamar', params: { id: 'c1', facturaId: miParteEjemplo().factura.id } });
    await tocar(raiz, 'motivo-VALOR_NO_COINCIDE');
    await tocar(raiz, 'enviar-reclamo');
    expect(textos(raiz)).not.toContain('Primero hay que responderlo');
    expect(navegacion.back).toHaveBeenCalled();
  });

  it('el resumen del mes cambió al aceptarlo: se dice aunque el botón pase de sitio', async () => {
    const CIERRE = 'GET /contratos/c1/meses/2026-09/cierre';
    const cierre = (falta: boolean, huella: string) => ({
      mes: '2026-09',
      arriendo: { estado: falta ? 'FALTA' : 'PAGADO', valor_centavos: 130_000_000, pagado_centavos: falta ? 0 : 130_000_000, vence: '2026-09-05T00:00:00.000Z', dicho_por: null, con_comprobante: false },
      servicios: [],
      pagos: [],
      arreglos: [],
      desacuerdos: [],
      huella,
      aviso: null,
      conformes: { arrendador: { estado: 'SIN_RESPONDER' }, inquilino: { estado: 'SIN_RESPONDER' } },
    });
    cuentas({ periodos: [mesEa2('2026-09', 'VENCIDO'), mesEa2('2026-10', 'PENDIENTE')] });
    servidor.cuando(CIERRE, cierre(true, 'h1')).cuando('POST /contratos/c1/meses/2026-09/cierre/conforme', fallo('CIERRE_CAMBIO'));
    const raiz = await abrir({ pathname: '/contrato/[id]/mes/[periodo]', params: { id: 'c1', periodo: '2026-09' } });
    expect(hay(raiz, 'cobrar-arriendo')).toBe(true);
    cuentas({ periodos: [mesEa2('2026-09', 'PAGADO'), mesEa2('2026-10', 'PENDIENTE')] });
    servidor.cuando(CIERRE, cierre(false, 'h2'));
    await tocar(raiz, 'de-acuerdo');
    await espera();
    expect(hay(raiz, 'cobrar-arriendo')).toBe(false);
    expect(textos(raiz)).toContain('El resumen cambió desde que lo viste.');
  });

  it('lo que se debe aparte tampoco deja crear el paz y salvo: no dice «está al día» y lleva a verlo', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botones) => botones?.at(-1)?.onPress?.());
    cuentas({ periodos: [mesEa2('2026-09', 'PAGADO')], otros_cobros: [otroCobroEa2()] });
    servidor.cuando(PAZ, []).cuando('POST /contratos/c1/paz-y-salvo', fallo('PAZ_Y_SALVO_NO_PROCEDE', { motivo: 'OTROS_COBROS_PENDIENTES' }));
    const raiz = await abrir({ pathname: '/contrato/[id]/paz-y-salvo', params: { id: 'c1' } });
    expect(textos(raiz)).not.toContain('está al día');
    await pulsar(raiz, 'Crear paz y salvo');
    await espera();
    await tocar(raiz, 'ir-a-resolver');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/contrato/[id]/otros-cobros', params: { id: 'c1' } });
  });

  it.each([
    ['PAGO_CUBIERTO_POR_PAZ_Y_SALVO', undefined, '/contrato/[id]/paz-y-salvo'],
    ['SIN_CUOTA_POR_PAGAR', undefined, '/contrato/[id]/acuerdo'],
    ['ACUERDO_VIGENTE', { acuerdo_id: 'a9' }, '/contrato/[id]/acuerdo'],
  ])('%s lleva a donde se arregla', (codigo, detalles, pathname) => {
    expect(destinoDeError(fallo(codigo, detalles), 'arrendador', 'c1')?.ruta).toEqual({
      pathname,
      params: { id: 'c1', ...(detalles ? { acuerdoId: detalles.acuerdo_id } : {}) },
    });
  });
});

describe('textos', () => {
  it('un arreglo sin título no dice «Arreglo: Un arreglo»', async () => {
    cuentas({ otros_cobros: [otroCobroEa2({ titulo: null })] });
    const raiz = await abrir({ pathname: '/me-pago', params: { contratoId: 'c1', cobroId: 'k1' } });
    expect(respuestaDe(raiz, 'Es el pago de')).toBe('Un arreglo');
    expect(textos(await abrir('/pagos'))).not.toContain('Arreglo: Un arreglo');
  });

  it('en Ingresos, lo del mes es de su arriendo: no dice que no se ha recibido nada', async () => {
    const raiz = await abrir('/ingresos');
    expect(hay(raiz, 'recaudo-mes')).toBe(true);
    expect(textos(raiz)).toContain('Del arriendo de octubre has recibido');
    expect(textos(raiz)).not.toContain('En octubre has recibido');
  });
});
