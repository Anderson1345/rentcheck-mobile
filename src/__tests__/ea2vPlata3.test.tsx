// EA2-V, tercera parte: los envíos de la plata que sí llegan al servidor pero pierden la respuesta. La pantalla vuelve a
// leer y dice cómo quedó, en vez de pedir que se repita. Cada prueba falló antes de su arreglo.
import AcuerdoInquilino from '../../app/(inquilino)/mi-contrato/[id]/acuerdo';
import AnularPazInquilino from '../../app/(inquilino)/mi-contrato/[id]/anular-paz';
import PagoRecibo from '../../app/(inquilino)/mi-contrato/[id]/pago-recibo';
import MiParte from '../../app/(inquilino)/mi-contrato/[id]/parte';
import CobroInquilino from '../../app/(inquilino)/solicitud/[id]/cobro';
import AnularPaz from '../../app/(arrendador)/contrato/[id]/anular-paz';
import ProponerAcuerdo from '../../app/(arrendador)/contrato/[id]/proponer-acuerdo';
import Servicio from '../../app/(arrendador)/contrato/[id]/servicio';
import ProponerQuienPaga from '../../app/(arrendador)/mantenimiento/[id]/proponer';
import SuParte from '../../app/(arrendador)/recibo-compartido/[id]/parte';
import Repartir from '../../app/(arrendador)/recibo-compartido/[id]/repartir';
import { ErrorTimeout } from '../api/cliente';
import type { AcuerdosDelContrato } from '../api/acuerdos';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { acuerdoEa2, arregloEa2, arregloInquilinoEa2, cobroEa2, deudaEa2, fallo, previaEa2 } from '../pruebas/datosEa2';
import { facturaCompartida, miParteEjemplo, parteEjemplo, previaEjemplo, repartoEjemplo } from '../pruebas/datosReparto';
import { alDiaEjemplo, contratoDeServicios, facturaEjemplo, servicioEjemplo } from '../pruebas/datosServicios';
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
jest.mock('../componentes/v6/vibrar', () => ({
  vibrarExito: jest.fn(),
  vibrarAdvertencia: jest.fn(),
}));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, espera } = caminos({
  '/mi-contrato/[id]/acuerdo': ['inquilino', AcuerdoInquilino],
  '/mi-contrato/[id]/pago-recibo': ['inquilino', PagoRecibo],
  '/mi-contrato/[id]/parte': ['inquilino', MiParte],
  '/mi-contrato/[id]/anular-paz': ['inquilino', AnularPazInquilino],
  '/solicitud/[id]/cobro': ['inquilino', CobroInquilino],
  '/contrato/[id]/anular-paz': ['arrendador', AnularPaz],
  '/contrato/[id]/proponer-acuerdo': ['arrendador', ProponerAcuerdo],
  '/contrato/[id]/servicio': ['arrendador', Servicio],
  '/mantenimiento/[id]/proponer': ['arrendador', ProponerQuienPaga],
  '/recibo-compartido/[id]/parte': ['arrendador', SuParte],
  '/recibo-compartido/[id]/repartir': ['arrendador', Repartir],
});

/** El servidor lo hizo (desde ahora `lee` responde `queda`) y la respuesta se perdió. */
function sePierde(envio: string, lee: string, queda: unknown) {
  servidor.cuando(envio, () => {
    servidor.cuando(lee, queda);
    return Promise.reject(new ErrorTimeout());
  });
}
const REPITE = 'No sabemos si quedó guardado';

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [r, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(r, respuesta);
  servidor
    .cuando('GET /contratos', [])
    .cuando('GET /contratos/c1', contratoDeServicios.arrendador)
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /auth/capacidades', { ia: { activa: false } });
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('un recibo', () => {
  const conLuz = (estado: 'FALTA' | 'POR_CONFIRMAR' | 'PAGADO') =>
    alDiaEjemplo({ servicios: [servicioEjemplo({ estado, facturas: [facturaEjemplo({ estado, pagada_en: estado === 'FALTA' ? null : '2026-10-01' })] })] });

  it('anotar que se pagó: no termina pidiendo un comprobante que no hace falta', async () => {
    const LEE = 'GET /inquilino/contratos/c1/al-dia?mes=2026-10';
    servidor.cuando(LEE, conLuz('FALTA'));
    sePierde('POST /inquilino/contratos/c1/facturas-servicio/f1/pago', LEE, conLuz('POR_CONFIRMAR'));
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/pago-recibo', params: { id: 'c1', servicio: 'LUZ', mes: '2026-10', facturaId: 'f1' } });
    await tocar(raiz, 'guardar-pago-recibo');
    await espera();
    expect(textos(raiz)).toContain('Falta que Rodrigo confirme');
    expect(textos(raiz)).not.toContain('Agrega el comprobante');
    expect(textos(raiz)).not.toContain(REPITE);
  });

  it('confirmarlo: dice que ya se pagó, sin un error de sobra', async () => {
    const LEE = 'GET /contratos/c1/al-dia?mes=2026-10';
    servidor.cuando(LEE, conLuz('POR_CONFIRMAR'));
    sePierde('POST /facturas-servicio/f1/pago', LEE, conLuz('PAGADO'));
    const raiz = await abrir({ pathname: '/contrato/[id]/servicio', params: { id: 'c1', servicio: 'LUZ', mes: '2026-10' } });
    await tocar(raiz, 'confirmar-f1');
    await espera();
    expect(textos(raiz)).toContain('Ya se le pagó a la empresa');
    expect(textos(raiz)).not.toContain(REPITE);
  });

  it('si de verdad no quedó, se sigue diciendo', async () => {
    servidor
      .cuando('GET /contratos/c1/al-dia?mes=2026-10', conLuz('POR_CONFIRMAR'))
      .cuando('POST /facturas-servicio/f1/pago', () => Promise.reject(new ErrorTimeout()));
    const raiz = await abrir({ pathname: '/contrato/[id]/servicio', params: { id: 'c1', servicio: 'LUZ', mes: '2026-10' } });
    await tocar(raiz, 'confirmar-f1');
    await espera();
    expect(textos(raiz)).toContain(REPITE);
  });
});

describe('un recibo que se reparte', () => {
  it('ya di mi parte', async () => {
    const LEE = 'GET /inquilino/contratos/c1/partes';
    const mia = (extra = {}) => [miParteEjemplo({ factura: facturaCompartida({ id: 'r1' }), ...extra })];
    servidor.cuando(LEE, mia());
    sePierde('POST /inquilino/contratos/c1/partes/p1/dada', LEE, mia({ estado: 'DICE_QUE_DIO', dicha_en: '2026-10-01T15:00:00.000Z' }));
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/parte', params: { id: 'c1', facturaId: 'r1' } });
    await tocar(raiz, 'ya-di-mi-parte');
    await espera();
    expect(textos(raiz)).toContain('Falta que lo confirme');
    expect(textos(raiz)).not.toContain(REPITE);
  });

  it('ya me la dio', async () => {
    const LEE = 'GET /facturas-servicio/r1/reparto';
    servidor.cuando(LEE, repartoEjemplo());
    sePierde('POST /partes-factura/p1/recibida', LEE, repartoEjemplo({ partes: [parteEjemplo({ estado: 'RECIBIDA', recibida_en: '2026-10-01T15:00:00.000Z' })] }));
    const raiz = await abrir({ pathname: '/recibo-compartido/[id]/parte', params: { id: 'r1', contratoId: 'c1' } });
    await tocar(raiz, 'ya-me-la-dio');
    await espera();
    expect(textos(raiz)).toContain('Ya te lo dio');
    expect(textos(raiz)).not.toContain(REPITE);
  });

  it('enviar el cambio de un reparto', async () => {
    const LEE = 'GET /facturas-servicio/r1/reparto';
    servidor
      .cuando(LEE, repartoEjemplo({ version: 1 }))
      .cuando('POST /facturas-servicio/r1/reparto/vista-previa', previaEjemplo({ cambia: true }));
    sePierde('POST /facturas-servicio/r1/reparto', LEE, repartoEjemplo({ version: 2 }));
    const raiz = await abrir({ pathname: '/recibo-compartido/[id]/repartir', params: { id: 'r1', inmuebleId: 'i1', mes: '2026-10' } });
    await espera();
    await tocar(raiz, 'enviar-reparto');
    await espera();
    expect(servidor.hechas('POST /facturas-servicio/r1/reparto')).toHaveLength(1);
    expect(textos(raiz)).not.toContain(REPITE);
  });
});

describe('un acuerdo', () => {
  const lista = (extra: Partial<AcuerdosDelContrato> = {}) => ({ se_puede_cubrir: [deudaEa2('2026-08'), deudaEa2('2026-09')], acuerdos: [], ...extra });

  it('proponerlo: la propuesta que sí llegó no se manda otra vez', async () => {
    const LEE = 'GET /contratos/c1/acuerdos';
    servidor.cuando(LEE, lista()).cuando('POST /contratos/c1/acuerdos/vista-previa', previaEa2({ iguales: { cantidad: 3, primera: '2026-11-01' } }));
    sePierde('POST /contratos/c1/acuerdos', LEE, lista({ acuerdos: [acuerdoEa2()] }));
    const raiz = await abrir({ pathname: '/contrato/[id]/proponer-acuerdo', params: { id: 'c1' } });
    await espera();
    await tocar(raiz, 'proponer');
    await espera();
    expect(textos(raiz)).toContain('recibe tu propuesta');
    expect(textos(raiz)).not.toContain(REPITE);
  });

  it('una propuesta de la otra persona que llega en ese momento no se toma por la propia', async () => {
    const LEE = 'GET /contratos/c1/acuerdos';
    servidor.cuando(LEE, lista()).cuando('POST /contratos/c1/acuerdos/vista-previa', previaEa2({ iguales: { cantidad: 3, primera: '2026-11-01' } }));
    sePierde('POST /contratos/c1/acuerdos', LEE, lista({ acuerdos: [acuerdoEa2({ propuesto_por: 'INQUILINO' })] }));
    const raiz = await abrir({ pathname: '/contrato/[id]/proponer-acuerdo', params: { id: 'c1' } });
    await espera();
    await tocar(raiz, 'proponer');
    await espera();
    expect(textos(raiz)).not.toContain('recibe tu propuesta');
  });

  it('pedir terminarlo: la hoja se cierra y se ve que falta la respuesta', async () => {
    const LEE = 'GET /inquilino/contratos/c1/acuerdos';
    const vigente = (extra = {}) => lista({ acuerdos: [acuerdoEa2({ estado: 'VIGENTE', aceptado_en: '2026-10-01T16:00:00.000Z', ...extra })] });
    servidor.cuando(LEE, vigente()).cuando('GET /inquilino/contratos/c1/acuerdos/a1/documento', fallo('NO', undefined, 404));
    sePierde('POST /inquilino/contratos/c1/acuerdos/a1/terminar', LEE, vigente({ terminar_pedido_por: 'INQUILINO' }));
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/acuerdo', params: { id: 'c1' } });
    await tocar(raiz, 'terminar-acuerdo');
    expect(textos(raiz)).toContain('¿Terminar el acuerdo?');
    await tocar(raiz, 'confirmar-terminar');
    await espera();
    expect(textos(raiz)).toContain('Falta que Rodrigo responda');
    expect(textos(raiz)).not.toContain('¿Terminar el acuerdo?');
  });
});

it('un paz y salvo que ya se pidió anular dice que falta la respuesta, no otra vez las preguntas', async () => {
  const doc = {
    id: 'ps1', etiqueta: 'PS-000045', fecha_corte: '2026-09-30', emitido_en: '2026-09-30T15:00:00.000Z', url_firmada: 'https://b.test/ps.pdf',
    hash_sha256: 'abc', codigo_verificacion: 'PS45', url_verificacion: 'https://b.test/v/PS45', anulado: false, alcance: 'CANONES', grupos: null, anulacion: null,
  };
  const LEE = 'GET /contratos/c1/paz-y-salvo';
  servidor.cuando(LEE, [doc]);
  sePierde('POST /contratos/c1/paz-y-salvo/ps1/pedir-anulacion', LEE, [
    { ...doc, anulacion: { estado: 'PEDIDA', motivo: 'DATO_EQUIVOCADO', mensaje: null, pedida_en: '2026-10-01T15:00:00.000Z', cerrada_en: null } },
  ]);
  const raiz = await abrir({ pathname: '/contrato/[id]/anular-paz', params: { id: 'c1', documentoId: 'ps1' } });
  await tocar(raiz, 'motivo-DATO_EQUIVOCADO');
  await tocar(raiz, 'pedir-anulacion');
  await espera();
  expect(textos(raiz)).toContain('Falta que Julián responda');
  expect(textos(raiz)).not.toContain('¿Por qué lo quieres anular?');
});

describe('proponer quién paga un arreglo', () => {
  it('sin costo no habla de $0: lleva a decir cuánto costó', async () => {
    servidor.cuando('GET /solicitudes-mantenimiento/s1', arregloEa2({ costo_centavos: null }));
    const raiz = await abrir({ pathname: '/mantenimiento/[id]/proponer', params: { id: 's1' } });
    expect(textos(raiz)).toContain('Falta decir cuánto costó');
    expect(textos(raiz)).not.toContain('$0');
    await pulsar(raiz, 'Decir cuánto costó');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/mantenimiento/[id]/datos', params: { id: 's1' } });
  });

  it('si quitan el costo mientras se propone, también', async () => {
    servidor
      .cuando('GET /solicitudes-mantenimiento/s1', arregloEa2({ estado: 'RESUELTO', costo_centavos: 18_000_000 }))
      .cuando('POST /solicitudes-mantenimiento/s1/cobros', () => {
        servidor.cuando('GET /solicitudes-mantenimiento/s1', arregloEa2({ estado: 'RESUELTO', costo_centavos: null }));
        return Promise.reject(fallo('ARREGLO_SIN_COSTO'));
      });
    const raiz = await abrir({ pathname: '/mantenimiento/[id]/proponer', params: { id: 's1' } });
    await escribirEn(raiz, '¿Por qué se lo propones?', 'Fue un golpe');
    await pulsar(raiz, 'Proponérselo a Julián');
    await espera();
    expect(textos(raiz)).toContain('Falta decir cuánto costó');
  });
});

describe('decir que no, con el servidor lento: el que va es ese botón, no «Aceptar»', () => {
  const nunca = () => new Promise(() => undefined);
  const van = (raiz: Awaited<ReturnType<typeof abrir>>, testID: string) =>
    raiz.root.findAll((n) => n.props.testID === testID && n.props.cargando === true).length > 0;

  it('un acuerdo', async () => {
    servidor
      .cuando('GET /inquilino/contratos/c1/acuerdos', { se_puede_cubrir: [], acuerdos: [acuerdoEa2()] })
      .cuando('POST /inquilino/contratos/c1/acuerdos/vista-previa', previaEa2({ iguales: { cantidad: 3, primera: '2026-10-20' } }))
      .cuando('POST /inquilino/contratos/c1/acuerdos/a1/no-aceptar', nunca);
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/acuerdo', params: { id: 'c1' } });
    await tocar(raiz, 'casilla-entiendo');
    await tocar(raiz, 'no-acepto');
    expect(van(raiz, 'no-acepto')).toBe(true);
    expect(van(raiz, 'boton-decision')).toBe(false);
    expect(textos(raiz)).toContain('Enviando…');
  });

  it('la parte de un recibo', async () => {
    servidor
      .cuando('GET /facturas-servicio/r1/reparto', repartoEjemplo({ partes: [parteEjemplo({ estado: 'DICE_QUE_DIO', dicha_en: '2026-10-01T15:00:00.000Z' })] }))
      .cuando('POST /partes-factura/p1/no-recibida', nunca);
    const raiz = await abrir({ pathname: '/recibo-compartido/[id]/parte', params: { id: 'r1', contratoId: 'c1' } });
    await tocar(raiz, 'no-me-llego');
    expect(van(raiz, 'no-me-llego')).toBe(true);
    expect(van(raiz, 'si-me-la-dio')).toBe(false);
  });

  it('la parte de un arreglo', async () => {
    servidor
      .cuando('GET /inquilino/solicitudes/s1', arregloInquilinoEa2({ estado: 'RESUELTO', cobros: [cobroEa2()] }))
      .cuando('POST /inquilino/solicitudes/s1/cobros/k1/respuesta', nunca);
    const raiz = await abrir({ pathname: '/solicitud/[id]/cobro', params: { id: 's1', cobroId: 'k1' } });
    await tocar(raiz, 'no-acepto');
    expect(van(raiz, 'no-acepto')).toBe(true);
    expect(van(raiz, 'boton-decision')).toBe(false);
  });

  it('anular un paz y salvo: antes ninguno decía nada', async () => {
    servidor
      .cuando('GET /inquilino/contratos/c1/paz-y-salvo', [
        {
          id: 'ps1', etiqueta: 'PS-000045', fecha_corte: '2026-09-30', emitido_en: '2026-09-30T15:00:00.000Z', url_firmada: null, hash_sha256: 'abc',
          codigo_verificacion: 'PS45', url_verificacion: 'https://b.test/v/PS45', anulado: false, alcance: 'CANONES', grupos: null,
          anulacion: { estado: 'PEDIDA', motivo: 'DATO_EQUIVOCADO', mensaje: null, pedida_en: '2026-10-01T15:00:00.000Z', cerrada_en: null },
        },
      ])
      .cuando('POST /inquilino/contratos/c1/paz-y-salvo/ps1/responder-anulacion', nunca);
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/anular-paz', params: { id: 'c1', documentoId: 'ps1' } });
    await tocar(raiz, 'casilla-entiendo');
    await tocar(raiz, 'acepto-anular');
    expect(van(raiz, 'acepto-anular')).toBe(true);
    expect(van(raiz, 'no-acepto')).toBe(false);
    expect(textos(raiz)).toContain('Enviando…');
  });
});
