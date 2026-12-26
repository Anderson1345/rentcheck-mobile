// EA2 B5: un acuerdo de pago, desde proponerlo hasta terminarlo, y cobrar la cuota y no el total.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Cobrar from '../../app/(arrendador)/cobrar';
import AcuerdoArrendador from '../../app/(arrendador)/contrato/[id]/acuerdo';
import CuentaArrendador from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import OtrosArrendador from '../../app/(arrendador)/contrato/[id]/otros-cobros';
import ProponerArrendador from '../../app/(arrendador)/contrato/[id]/proponer-acuerdo';
import AcuerdoInquilino from '../../app/(inquilino)/mi-contrato/[id]/acuerdo';
import ProponerInquilino from '../../app/(inquilino)/mi-contrato/[id]/proponer-acuerdo';
import { cuotaDeAcuerdo } from '../acuerdos/textos';
import { mensajeRecordatorio } from '../cobro/whatsapp';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import {
  acuerdoEa2,
  acuerdoVigenteEa2,
  cuentaEa2,
  cuotaEa2,
  deudaEa2,
  fallo,
  previaEa2,
} from '../pruebas/datosEa2';
import { morosoEjemplo, panelEjemplo } from '../pruebas/datosPanel';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, hayBoton, pulsar, respuestaDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { type Llamada, servidor } from '../pruebas/servidor';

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

const { abrir, tocar, textos, cerrar, nodo, espera } = caminos({
  '/cobrar': ['arrendador', Cobrar],
  '/contrato/[id]/acuerdo': ['arrendador', AcuerdoArrendador],
  '/contrato/[id]/estado-cuenta': ['arrendador', CuentaArrendador],
  '/contrato/[id]/otros-cobros': ['arrendador', OtrosArrendador],
  '/contrato/[id]/proponer-acuerdo': ['arrendador', ProponerArrendador],
  '/mi-contrato/[id]/acuerdo': ['inquilino', AcuerdoInquilino],
  '/mi-contrato/[id]/proponer-acuerdo': ['inquilino', ProponerInquilino],
});

const SUYOS = '/contratos/c1/acuerdos';
const MIOS = '/inquilino/contratos/c1/acuerdos';
const suyo = (pantalla: string, params: Record<string, string> = {}) => ({
  pathname: `/contrato/[id]/${pantalla}`,
  params: { id: 'c1', ...params },
});
const mio = (pantalla: string, params: Record<string, string> = {}) => ({
  pathname: `/mi-contrato/[id]/${pantalla}`,
  params: { id: 'c1', ...params },
});
const cuerpos = (ruta: string) => servidor.hechas(ruta).map((l) => l.cuerpo);
const dosToques = (raiz: ReactTestRenderer, testID: string) =>
  act(async () => {
    const boton = nodo(raiz, testID, 'onPress');
    boton.props.onPress();
    boton.props.onPress();
  });
const marcar = (raiz: ReactTestRenderer, testID: string) =>
  act(async () =>
    raiz.root
      .findAll((n) => n.props.testID === testID && n.props.onCambiar)[0]
      .props.onCambiar(true),
  );
/** Se deja de escribir y llega la vista previa. */
const quieto = async () => {
  await espera(450);
  await espera();
};
const DEBE = [deudaEa2('2026-08'), deudaEa2('2026-09')];
const vigente = (extra = {}) =>
  acuerdoEa2({
    estado: 'VIGENTE',
    aceptado_en: '2026-10-01T16:00:00.000Z',
    pagado_centavos: 55_000_000,
    pendiente_centavos: 110_000_000,
    cuotas: [
      cuotaEa2(1, 'PAGADO', '2026-09-20'),
      cuotaEa2(2, 'PENDIENTE', '2026-10-05'),
      cuotaEa2(3, 'PENDIENTE', '2026-11-20'),
    ],
    cuota_que_toca: 'q2',
    ...extra,
  });

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO))
    servidor.cuando(ruta, respuesta);
  const previa = (l: Llamada) => previaEa2(l.cuerpo as Parameters<typeof previaEa2>[0]);
  servidor
    .cuando('GET /contratos/c1', contratoDeServicios.arrendador)
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /contratos/c1/estado-cuenta', cuentaEa2())
    .cuando(`GET ${SUYOS}`, { se_puede_cubrir: DEBE, acuerdos: [] })
    .cuando(`GET ${MIOS}`, { se_puede_cubrir: DEBE, acuerdos: [] })
    .cuando(`POST ${SUYOS}/vista-previa`, previa)
    .cuando(`POST ${MIOS}/vista-previa`, previa)
    .cuando(`POST ${SUYOS}`, acuerdoEa2())
    .cuando(`POST ${MIOS}`, acuerdoEa2({ propuesto_por: 'INQUILINO' }));
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('proponer', () => {
  it('muestra lo que dice el servidor y manda la huella de lo que se vio, una sola vez', async () => {
    const raiz = await abrir(suyo('proponer-acuerdo'));
    await quieto();
    await tocar(raiz, 'cuotas-4');
    await quieto();
    const texto = textos(raiz);
    expect(texto).toContain('Julián pagaría 4 cuotas de');
    expect(texto).toContain('$650.000');
    expect(texto).toContain('Son $2.600.000 en total, sin intereses');
    expect(texto).toContain('Cada mes pagaría $1.950.000');
    expect(respuestaDe(raiz, 'La primera se paga el')).toBe('2 de noviembre de 2026');
    await dosToques(raiz, 'proponer');
    expect(cuerpos(`POST ${SUYOS}`)).toEqual([
      {
        cubre: [
          { concepto: 'CANON', periodo: '2026-08-01' },
          { concepto: 'CANON', periodo: '2026-09-01' },
        ],
        iguales: { cantidad: 4, primera: '2026-11-02' },
        huella: 'h1',
      },
    ]);
    expect(textos(raiz)).toContain('Nada cambia hasta que la acepte');
  });

  it('se escoge qué cubre; sin nada no se propone', async () => {
    const raiz = await abrir(mio('proponer-acuerdo'));
    await quieto();
    const quitar = (id: string) =>
      act(async () =>
        raiz.root
          .findAll((n) => n.props.testID === id && n.props.onCambiar)[0]
          .props.onCambiar(false),
      );
    await quitar('cubre-MES-2026-08-01');
    await quieto();
    expect(servidor.hechas(`POST ${MIOS}/vista-previa`).at(-1)?.cuerpo).toMatchObject({
      cubre: [{ concepto: 'CANON', periodo: '2026-09-01' }],
    });
    await quitar('cubre-MES-2026-09-01');
    await tocar(raiz, 'proponer');
    expect(textos(raiz)).toContain('Escoge al menos una cosa.');
    expect(cuerpos(`POST ${MIOS}`)).toEqual([]);
  });

  it('a mano: dice cuánto falta y solo se propone cuando suma lo que se debe', async () => {
    const raiz = await abrir(mio('proponer-acuerdo'));
    await quieto();
    await tocar(raiz, 'a-mano');
    await escribirEn(raiz, 'Cuota 1', '1.000.000');
    expect(textos(raiz)).toMatch(/Sobran|Faltan/);
    await tocar(raiz, 'proponer');
    expect(cuerpos(`POST ${MIOS}`)).toEqual([]);
    await escribirEn(raiz, 'Cuota 2', '1.000.000');
    await escribirEn(raiz, 'Cuota 3', '600.000');
    await quieto();
    expect(textos(raiz)).toContain('Suman $2.600.000, lo que se debe.');
    await tocar(raiz, 'proponer');
    expect(cuerpos(`POST ${MIOS}`)).toMatchObject([
      {
        cuotas: [
          { valor_centavos: 100_000_000 },
          { valor_centavos: 100_000_000 },
          { valor_centavos: 60_000_000 },
        ],
        huella: 'h1',
      },
    ]);
  });

  it('si la cuenta cambió, trae la nueva y hay que mirarla antes de proponer otra vez', async () => {
    const raiz = await abrir(suyo('proponer-acuerdo'));
    await quieto();
    servidor
      .cuando(`POST ${SUYOS}`, fallo('DEUDA_CAMBIO'))
      .cuando(`GET ${SUYOS}`, { se_puede_cubrir: [DEBE[1]], acuerdos: [] })
      .cuando(`POST ${SUYOS}/vista-previa`, (l: Llamada) =>
        previaEa2(l.cuerpo as Parameters<typeof previaEa2>[0], 130_000_000, 'h2'),
      );
    await tocar(raiz, 'proponer');
    await quieto();
    expect(textos(raiz)).toContain('La cuenta cambió');
    expect(textos(raiz)).toContain('Son $1.300.000 en total');
    servidor.cuando(`POST ${SUYOS}`, acuerdoEa2());
    await tocar(raiz, 'proponer');
    expect(cuerpos(`POST ${SUYOS}`).at(-1)).toMatchObject({
      cubre: [{ periodo: '2026-09-01' }],
      huella: 'h2',
    });
  });

  it('sin cuenta en RentCheck, lleva a darle su código', async () => {
    servidor.cuando(`POST ${SUYOS}`, fallo('INQUILINO_SIN_CUENTA'));
    const raiz = await abrir(suyo('proponer-acuerdo'));
    await quieto();
    await tocar(raiz, 'proponer');
    await tocar(raiz, 'ir-a-lo-del-error');
    expect(navegacion.push).toHaveBeenLastCalledWith(suyo('acceso'));
  });
});

describe('responder', () => {
  beforeEach(() =>
    servidor
      .cuando(`GET ${MIOS}`, { se_puede_cubrir: DEBE, acuerdos: [acuerdoEa2()] })
      .cuando(`GET ${SUYOS}`, { se_puede_cubrir: DEBE, acuerdos: [acuerdoEa2()] }),
  );

  it('quien lo propuso solo lo retira o lo cambia', async () => {
    servidor.cuando(`POST ${SUYOS}/a1/retirar`, acuerdoEa2({ estado: 'RETIRADO' }));
    const raiz = await abrir(suyo('acuerdo'));
    expect(textos(raiz)).toContain('Falta que Julián responda');
    expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();
    await dosToques(raiz, 'acuerdo-propuesto-retirar');
    expect(servidor.hechas(`POST ${SUYOS}/a1/retirar`)).toHaveLength(1);
  });

  it('la otra persona ve cuánto, de qué y cada mes; acepta con la casilla', async () => {
    servidor.cuando(`POST ${MIOS}/a1/aceptar`, acuerdoEa2({ estado: 'VIGENTE' }));
    const raiz = await abrir(mio('acuerdo'));
    await espera();
    const texto = textos(raiz);
    expect(texto).toContain('Rodrigo te propone cuotas de');
    expect(texto).toContain('$550.000');
    expect(texto).toContain('3 cuotas, desde el 20 de octubre');
    expect(texto).toContain('De agosto y septiembre. Sin intereses.');
    expect(texto).toContain('Cada mes pagarías $1.850.000');
    expect(nodo(raiz, 'boton-decision', 'onPress').props.deshabilitado).toBe(true);
    await marcar(raiz, 'casilla-entiendo');
    await dosToques(raiz, 'boton-decision');
    expect(cuerpos(`POST ${MIOS}/a1/aceptar`)).toEqual([{ entiendo: true }]);
  });

  it('«Pedir otro plazo» abre la misma pantalla, ya llena', async () => {
    let raiz = await abrir(mio('acuerdo'));
    await tocar(raiz, 'otro-plazo');
    expect(navegacion.push).toHaveBeenCalledWith(mio('proponer-acuerdo', { desde: 'a1' }));
    raiz = await abrir(mio('proponer-acuerdo', { desde: 'a1' }));
    await quieto();
    expect(respuestaDe(raiz, 'La primera se paga el')).toBe('20 de octubre de 2026');
    expect(servidor.hechas(`POST ${MIOS}/vista-previa`).at(-1)?.cuerpo).toMatchObject({
      iguales: { cantidad: 3, primera: '2026-10-20' },
    });
  });

  it('si la cuenta cambió ya no se acepta: lleva a proponer con la de hoy', async () => {
    servidor.cuando(`POST ${MIOS}/a1/aceptar`, fallo('DEUDA_CAMBIO'));
    const raiz = await abrir(mio('acuerdo'));
    await marcar(raiz, 'casilla-entiendo');
    await tocar(raiz, 'boton-decision');
    expect(textos(raiz)).toContain('La cuenta cambió desde que lo propusieron');
    expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();
    await tocar(raiz, 'proponer-de-nuevo');
    expect(navegacion.push).toHaveBeenCalledWith(mio('proponer-acuerdo', { desde: 'a1' }));
  });
});

describe('cómo va', () => {
  it('dice cuánto falta y la cuota que toca se paga con su id, nunca como un mes', async () => {
    servidor
      .cuando(`GET ${MIOS}`, { se_puede_cubrir: [], acuerdos: [vigente()] })
      .cuando(`GET ${MIOS}/a1/documento`, {
        id: 'd1',
        etiqueta: 'AP-1',
        emitido_en: '2026-10-01T16:00:00.000Z',
        url_firmada: 'https://b.test/ap.pdf?token=T',
        hash_sha256: 'abc',
        codigo_verificacion: 'AP-7K2M',
        url_verificacion: 'https://b.test/v/AP-7K2M',
      });
    const raiz = await abrir(mio('acuerdo'));
    await espera();
    const texto = textos(raiz);
    expect(texto).toContain('Te faltan');
    expect(texto).toContain('$1.100.000');
    expect(texto).toContain('Pagaste 1 de 3 cuotas');
    expect(texto).toContain('Vence en 3 días');
    expect(texto).toContain('Código AP-7K2M');
    await tocar(raiz, 'pagar-cuota');
    expect(navegacion.push).toHaveBeenCalledWith(mio('abonar', { cuotaId: 'q2' }));
  });

  it('terminarlo: con una cuota vencida quien arrienda lo hace de una vez; si no, lo pide y responde el otro', async () => {
    const vencida = vigente({ con_cuota_vencida: true });
    servidor
      .cuando(`GET ${SUYOS}`, { se_puede_cubrir: [], acuerdos: [vencida] })
      .cuando(`GET ${SUYOS}/a1/documento`, fallo('NO', undefined, 404))
      .cuando(`GET ${MIOS}/a1/documento`, fallo('NO', undefined, 404))
      .cuando(`POST ${SUYOS}/a1/terminar`, vencida);
    let raiz = await abrir(suyo('acuerdo'));
    expect(textos(raiz)).toContain('Hay una cuota vencida');
    await tocar(raiz, 'terminar-acuerdo');
    expect(textos(raiz)).toContain('se termina de una vez');
    await dosToques(raiz, 'confirmar-terminar');
    expect(servidor.hechas(`POST ${SUYOS}/a1/terminar`)).toHaveLength(1);

    const pedido = vigente({ terminar_pedido_por: 'ARRENDADOR' });
    servidor.cuando(`GET ${SUYOS}`, { se_puede_cubrir: [], acuerdos: [pedido] });
    raiz = await abrir(suyo('acuerdo'));
    expect(textos(raiz)).toContain('Falta que Julián responda');
    expect(nodo(raiz, 'terminar-acuerdo', 'onPress')).toBeUndefined();
    expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();

    servidor
      .cuando(`GET ${MIOS}`, { se_puede_cubrir: [], acuerdos: [pedido] })
      .cuando(`POST ${MIOS}/a1/terminar/respuesta`, vigente());
    raiz = await abrir(mio('acuerdo'));
    expect(textos(raiz)).toContain('Rodrigo quiere terminar el acuerdo');
    expect(textos(raiz)).toContain('Lo que falta vuelve a deberse en sus meses');
    await dosToques(raiz, 'seguir-con-el-acuerdo');
    expect(cuerpos(`POST ${MIOS}/a1/terminar/respuesta`)).toEqual([{ respuesta: 'NO_ACEPTO' }]);
  });

  it('la cuenta lleva al acuerdo, y uno que ya cerró se ve sin nada por pagar', async () => {
    servidor
      .cuando(
        'GET /contratos/c1/estado-cuenta',
        cuentaEa2({ acuerdo_vigente: acuerdoVigenteEa2() }),
      )
      .cuando(`GET ${SUYOS}`, {
        se_puede_cubrir: [],
        acuerdos: [
          vigente(),
          acuerdoEa2({ id: 'a0', estado: 'REEMPLAZADO', cerrado_en: '2026-09-30T15:00:00.000Z' }),
        ],
      });
    let raiz = await abrir(suyo('estado-cuenta'));
    expect(textos(raiz)).toContain('Acuerdo de pago | En acuerdo, va al día');
    await tocar(raiz, 'acuerdo-vigente');
    expect(navegacion.push).toHaveBeenLastCalledWith(suyo('acuerdo', { acuerdoId: 'a1' }));
    raiz = await abrir(suyo('otros-cobros'));
    await tocar(raiz, 'acuerdo-a0');
    expect(navegacion.push).toHaveBeenLastCalledWith(suyo('acuerdo', { acuerdoId: 'a0' }));
    expect(hayBoton(raiz, 'Proponerle pagar en cuotas')).toBe(false);
    raiz = await abrir(suyo('acuerdo', { acuerdoId: 'a0' }));
    expect(textos(raiz)).toContain('Lo cambió otro acuerdo');
    expect(nodo(raiz, 'pagar-cuota', 'onPress')).toBeUndefined();
  });
});

describe('cobrar', () => {
  const VENCIDA = {
    cuota_id: 'q2',
    numero: 2,
    falta_centavos: 55_000_000,
    vence: '2026-09-28T00:00:00.000Z',
  };
  const conPanel = (cuotas: object[]) => {
    const panel = panelEjemplo({ morosos: [morosoEjemplo({ contrato_id: 'c1' })] });
    return {
      ...panel,
      pendientes: {
        ...panel.pendientes,
        cuotas_vencidas: { cantidad: cuotas.length, elementos: cuotas },
      },
    };
  };

  it('con una cuota vencida se habla de la cuota, no del total', async () => {
    servidor.cuando(
      'GET /arrendadores/panel',
      conPanel([
        {
          ...VENCIDA,
          contrato_id: 'c1',
          acuerdo_id: 'a1',
          unidad: 'Apto 202',
          inmueble: 'Calle 45',
        },
      ]),
    );
    const raiz = await abrir({ pathname: '/cobrar', params: { contratoId: 'c1' } });
    const texto = textos(raiz);
    expect(texto).toContain('debe la cuota 2, $550.000');
    expect(texto).toContain(
      'la cuota 2 de nuestro acuerdo de pago ($550.000) venció el 28 de septiembre de 2026',
    );
    expect(texto).not.toContain('por un total de');
    await tocar(raiz, 'ya-me-pago');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/me-pago',
      params: { contratoId: 'c1', cuotaId: 'q2' },
    });
  });

  it('sin acuerdo ofrece proponerlo, si el servidor deja cubrir lo que debe', async () => {
    servidor.cuando('GET /arrendadores/panel', conPanel([]));
    let raiz = await abrir({ pathname: '/cobrar', params: { contratoId: 'c1' } });
    await tocar(raiz, 'proponer-acuerdo');
    expect(navegacion.push).toHaveBeenLastCalledWith(suyo('proponer-acuerdo'));
    servidor.cuando(`GET ${SUYOS}`, { se_puede_cubrir: [], acuerdos: [] });
    raiz = await abrir({ pathname: '/cobrar', params: { contratoId: 'c1' } });
    expect(nodo(raiz, 'proponer-acuerdo', 'onPress')).toBeUndefined();
  });

  it('la cuota sale del acuerdo vigente con una vencida; el mensaje sin acuerdo no cambia', () => {
    expect(
      cuotaDeAcuerdo({ se_puede_cubrir: [], acuerdos: [vigente({ con_cuota_vencida: true })] }),
    ).toMatchObject({ cuota_id: 'q2', numero: 2, falta_centavos: 55_000_000 });
    expect(cuotaDeAcuerdo({ se_puede_cubrir: [], acuerdos: [vigente()] })).toBeNull();
    expect(
      mensajeRecordatorio({
        nombreInquilino: 'Ana',
        lugar: 'Apto 1',
        cantidad: 2,
        totalPendienteCentavos: 260_000_000,
        periodoMasAntiguo: '2026-08-01',
        fechaLimiteMasAntiguo: '2026-08-05',
        cuota: null,
      }),
    ).toContain('por un total de $2.600.000');
  });
});

it('con muchas cuotas se ven la que toca y las que siguen; las demás se abren aparte', async () => {
  const cuotas = Array.from({ length: 24 }, (_, i) =>
    cuotaEa2(
      i + 1,
      i < 5 ? 'PAGADO' : 'PENDIENTE',
      `${2026 + Math.floor((i + 4) / 12)}-${String(((i + 4) % 12) + 1).padStart(2, '0')}-20`,
    ),
  );
  servidor
    .cuando(`GET ${SUYOS}`, {
      se_puede_cubrir: [],
      acuerdos: [vigente({ cuotas, cuota_que_toca: 'q6' })],
    })
    .cuando(`GET ${SUYOS}/a1/documento`, fallo('NO', undefined, 404));
  const raiz = await abrir(suyo('acuerdo'));
  expect(textos(raiz)).toContain('Pagó 5 de 24 cuotas');
  expect(nodo(raiz, 'cuota-6', 'onPress')).toBeDefined();
  expect(raiz.root.findAll((n) => n.props.testID === 'cuota-20')).toHaveLength(0);
  await pulsar(raiz, 'Ver las otras 21');
  expect(raiz.root.findAll((n) => n.props.testID === 'cuota-20').length).toBeGreaterThan(0);
});
