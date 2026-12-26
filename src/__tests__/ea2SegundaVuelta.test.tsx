// EA2 B10: lo que se encontró al leer todo otra vez. Cada prueba falló antes de su arreglo.
import type { ReactTestRenderer } from 'react-test-renderer';
import { act } from 'react-test-renderer';

import Cobrar from '../../app/(arrendador)/cobrar';
import AcuerdoArrendador from '../../app/(arrendador)/contrato/[id]/acuerdo';
import CuentaArrendador from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import ProponerArrendador from '../../app/(arrendador)/contrato/[id]/proponer-acuerdo';
import SaldoArrendador from '../../app/(arrendador)/contrato/[id]/saldo';
import MiPanel from '../../app/(inquilino)/(pestanas)/mi-panel';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import ProponerInquilino from '../../app/(inquilino)/mi-contrato/[id]/proponer-acuerdo';
import SaldoInquilino from '../../app/(inquilino)/mi-contrato/[id]/saldo';
import * as SecureStore from 'expo-secure-store';

import { ACCIONES } from '../busqueda/acciones';
import { borrarAlCerrarSesion } from '../cuenta/borrarLoGuardado';
import { CLAVE_NOTAS_ENTREGA } from '../entrega/notas';
import { colaDeTareas } from '../inicio/cola';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import {
  acuerdoEa2,
  acuerdoVigenteEa2,
  cuentaEa2,
  cuotaEa2,
  deudaEa2,
  fallo,
  mesEa2,
  previaEa2,
} from '../pruebas/datosEa2';
import { morosoEjemplo, panelEjemplo } from '../pruebas/datosPanel';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { hayBoton } from '../pruebas/pantallas';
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
  '/contrato/[id]/proponer-acuerdo': ['arrendador', ProponerArrendador],
  '/contrato/[id]/saldo': ['arrendador', SaldoArrendador],
  '/mi-panel': ['inquilino', MiPanel],
  '/pagos': ['inquilino', MisPagos],
  '/mi-contrato/[id]/proponer-acuerdo': ['inquilino', ProponerInquilino],
  '/mi-contrato/[id]/saldo': ['inquilino', SaldoInquilino],
});

const SUYOS = '/contratos/c1/acuerdos';
const MIOS = '/inquilino/contratos/c1/acuerdos';
const ruta = (grupo: 'contrato' | 'mi-contrato', pantalla: string, params = {}) => ({
  pathname: `/${grupo}/[id]/${pantalla}`,
  params: { id: 'c1', ...params },
});
const hay = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;
const quieto = async () => {
  await espera(450);
  await espera();
};
const DEBE = [deudaEa2('2026-08'), deudaEa2('2026-09')];
const vigente = (extra = {}) =>
  acuerdoEa2({
    estado: 'VIGENTE',
    aceptado_en: '2026-10-01T16:00:00.000Z',
    cuotas: [
      cuotaEa2(1, 'PAGADO', '2026-09-20'),
      cuotaEa2(2, 'PENDIENTE', '2026-10-20'),
      cuotaEa2(3, 'PENDIENTE', '2026-11-20'),
    ],
    cuota_que_toca: 'q2',
    ...extra,
  });

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [r, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(r, respuesta);
  const previa = (l: Llamada) => previaEa2(l.cuerpo as Parameters<typeof previaEa2>[0]);
  servidor
    .cuando('GET /contratos/c1', contratoDeServicios.arrendador)
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /contratos/c1/estado-cuenta', cuentaEa2())
    .cuando('GET /inquilino/contratos/c1/estado-cuenta', cuentaEa2())
    .cuando(`GET ${SUYOS}`, { se_puede_cubrir: DEBE, acuerdos: [] })
    .cuando(`GET ${MIOS}`, { se_puede_cubrir: DEBE, acuerdos: [] })
    .cuando(`GET ${SUYOS}/a1/documento`, fallo('NO', undefined, 404))
    .cuando(`GET ${MIOS}/a1/documento`, fallo('NO', undefined, 404))
    .cuando(`POST ${SUYOS}/vista-previa`, previa)
    .cuando(`POST ${MIOS}/vista-previa`, previa)
    .cuando(`POST ${SUYOS}`, acuerdoEa2());
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('acuerdos', () => {
  it('si cambió cuánto se debe de los mismos meses, la vista previa se pide otra vez', async () => {
    const raiz = await abrir(ruta('contrato', 'proponer-acuerdo'));
    await quieto();
    servidor
      .cuando(`POST ${SUYOS}`, fallo('DEUDA_CAMBIO'))
      .cuando(`POST ${SUYOS}/vista-previa`, (l: Llamada) =>
        previaEa2(l.cuerpo as Parameters<typeof previaEa2>[0], 200_000_000, 'h2'),
      );
    await tocar(raiz, 'proponer');
    await quieto();
    expect(textos(raiz)).toContain('Son $2.000.000 en total');
    servidor.cuando(`POST ${SUYOS}`, acuerdoEa2());
    await tocar(raiz, 'proponer');
    expect(servidor.hechas(`POST ${SUYOS}`).at(-1)?.cuerpo).toMatchObject({ huella: 'h2' });
  });

  it('a mano no se baja de dos cuotas: el servidor no recibe una sola', async () => {
    const raiz = await abrir(ruta('mi-contrato', 'proponer-acuerdo'));
    await quieto();
    await tocar(raiz, 'a-mano');
    const quitar = () => raiz.root.findAll((n) => n.props.titulo === 'Quitarla' && n.props.onPress);
    expect(quitar()).toHaveLength(3);
    await act(async () => quitar()[0].props.onPress());
    expect(quitar()).toHaveLength(0);
    expect(hay(raiz, 'cuota-escrita-2')).toBe(true);
  });

  it('cambiar uno que ya va parte de lo que falta, sin las cuotas pagadas', async () => {
    servidor.cuando(`GET ${SUYOS}`, {
      se_puede_cubrir: DEBE.map((d) => ({ ...d, en_acuerdo: true })),
      acuerdos: [vigente()],
    });
    const raiz = await abrir(ruta('contrato', 'proponer-acuerdo', { desde: 'a1' }));
    await quieto();
    expect(servidor.hechas(`POST ${SUYOS}/vista-previa`).at(-1)?.cuerpo).toMatchObject({
      iguales: { cantidad: 2, primera: '2026-10-20' },
    });
    expect(textos(raiz)).toContain('2 cuotas de');
  });

  it('quien pidió terminarlo puede hacerlo de una vez si después se vence una cuota', async () => {
    servidor
      .cuando(`GET ${SUYOS}`, {
        se_puede_cubrir: [],
        acuerdos: [vigente({ con_cuota_vencida: true, terminar_pedido_por: 'ARRENDADOR' })],
      })
      .cuando(`POST ${SUYOS}/a1/terminar`, vigente({ estado: 'TERMINADO' }));
    const raiz = await abrir(ruta('contrato', 'acuerdo'));
    await tocar(raiz, 'terminar-acuerdo');
    await tocar(raiz, 'confirmar-terminar');
    expect(servidor.hechas(`POST ${SUYOS}/a1/terminar`)).toHaveLength(1);
  });

  it('con uno vigente y un cambio propuesto, cada franja abre el suyo', async () => {
    servidor
      .cuando(
        'GET /contratos/c1/estado-cuenta',
        cuentaEa2({ acuerdo_vigente: acuerdoVigenteEa2() }),
      )
      .cuando(`GET ${SUYOS}`, {
        se_puede_cubrir: [],
        acuerdos: [acuerdoEa2({ id: 'a2', propuesto_por: 'INQUILINO' }), vigente()],
      });
    const raiz = await abrir(ruta('contrato', 'estado-cuenta'));
    await tocar(raiz, 'acuerdo-vigente');
    expect(navegacion.push).toHaveBeenLastCalledWith(
      ruta('contrato', 'acuerdo', { acuerdoId: acuerdoVigenteEa2().id }),
    );
    await tocar(raiz, 'acuerdo-por-responder');
    expect(navegacion.push).toHaveBeenLastCalledWith(
      ruta('contrato', 'acuerdo', { acuerdoId: 'a2' }),
    );
  });

  it('una propuesta que cambió por otra nunca empezó: no se dice que algo faltaba', async () => {
    servidor.cuando(`GET ${SUYOS}`, {
      se_puede_cubrir: [],
      acuerdos: [acuerdoEa2({ estado: 'REEMPLAZADO', cerrado_en: '2026-10-01T15:00:00.000Z' })],
    });
    const raiz = await abrir(ruta('contrato', 'acuerdo'));
    expect(textos(raiz)).not.toContain('Lo que faltaba');
    expect(textos(raiz)).not.toContain('hasta el');
  });
});

describe('el saldo de antes que ya va en un acuerdo', () => {
  const cuenta = cuentaEa2({
    saldo_anterior: { inicial: 80_000_000, pagado: 0, pendiente: 80_000_000, en_desacuerdo: false },
    acuerdo_vigente: acuerdoVigenteEa2({ cubre_saldo_anterior: true }),
  });
  const saldo = { ...cuenta.saldo_anterior, desacuerdo: null };

  it.each([
    ['arrendador', 'contrato', 'estado-cuenta', 'anotar-abono'],
    ['inquilino', 'mi-contrato', null, 'abonar'],
  ] as const)('%s: se paga con las cuotas, no aparte', async (_, grupo, pantalla, boton) => {
    servidor
      .cuando('GET /contratos/c1/estado-cuenta', cuenta)
      .cuando('GET /inquilino/contratos/c1/estado-cuenta', cuenta)
      .cuando('GET /contratos/c1/saldo-anterior', saldo)
      .cuando('GET /inquilino/contratos/c1/saldo-anterior', saldo);
    let raiz = await abrir(pantalla ? ruta(grupo, pantalla) : '/pagos');
    expect(textos(raiz)).toContain('Saldo de antes | Se paga con las cuotas del acuerdo');
    raiz = await abrir(ruta(grupo, 'saldo'));
    await espera();
    expect(textos(raiz)).toContain('Se paga con las cuotas del acuerdo');
    expect(nodo(raiz, boton, 'onPress')).toBeUndefined();
  });
});

describe('cobrar', () => {
  const cuota = {
    contrato_id: 'c1',
    unidad: 'Apto 202',
    inmueble: 'Calle 45',
    acuerdo_id: 'a1',
    cuota_id: 'q2',
    numero: 2,
    falta_centavos: 55_000_000,
    vence: '2026-09-28T00:00:00.000Z',
  };
  const panelCon = (morosos: ReturnType<typeof morosoEjemplo>[]) => {
    const base = panelEjemplo({ morosos });
    return {
      ...base,
      pendientes: { ...base.pendientes, cuotas_vencidas: { cantidad: 1, elementos: [cuota] } },
    };
  };

  it('una cuota vencida que no pone en mora lleva al acuerdo: Cobrar no conoce a esa persona', () => {
    const destino = (panel: ReturnType<typeof panelCon>) =>
      colaDeTareas(panel).find((t) => t.clave === 'cuotas')?.destino;
    expect(destino(panelCon([]))).toEqual(ruta('contrato', 'acuerdo', { acuerdoId: 'a1' }));
    expect(destino(panelCon([morosoEjemplo({ contrato_id: 'c1' })]))).toMatchObject({
      pathname: '/cobrar',
    });
  });

  it('Cobrar tampoco dice que no debe: habla de la cuota', async () => {
    servidor.cuando('GET /arrendadores/panel', panelCon([]));
    const raiz = await abrir({ pathname: '/cobrar', params: { contratoId: 'c1' } });
    expect(textos(raiz)).toContain('Tiene vencida la cuota 2');
    expect(textos(raiz)).not.toContain('No tiene saldo vencido');
  });

  it('con una propuesta sin responder no se ofrece otra: la reemplazaría', async () => {
    servidor
      .cuando(
        'GET /arrendadores/panel',
        panelEjemplo({ morosos: [morosoEjemplo({ contrato_id: 'c1' })] }),
      )
      .cuando(`GET ${SUYOS}`, {
        se_puede_cubrir: DEBE,
        acuerdos: [acuerdoEa2({ propuesto_por: 'INQUILINO' })],
      });
    const raiz = await abrir({ pathname: '/cobrar', params: { contratoId: 'c1' } });
    expect(hay(raiz, 'proponer-acuerdo')).toBe(false);
  });
});

describe('Inicio de quien vive ahí, con un acuerdo al día', () => {
  it('lo dice y lleva a él, aunque el mes sea otro', async () => {
    servidor.cuando(
      'GET /inquilino/contratos/c1/estado-cuenta',
      cuentaEa2({
        periodos: [
          mesEa2('2026-09', 'VENCIDO', { en_acuerdo: true, en_mora: false }),
          mesEa2('2026-10', 'PENDIENTE'),
        ],
        acuerdo_vigente: acuerdoVigenteEa2(),
      }),
    );
    const raiz = await abrir('/mi-panel');
    expect(textos(raiz)).toContain('En acuerdo, vas al día');
    await tocar(raiz, 'acuerdo-en-inicio');
    expect(navegacion.push).toHaveBeenLastCalledWith(
      ruta('mi-contrato', 'acuerdo', { acuerdoId: acuerdoVigenteEa2().id }),
    );
  });

  it('si todos los meses van en el acuerdo, la escena tiene a dónde ir', async () => {
    servidor.cuando(
      'GET /inquilino/contratos/c1/estado-cuenta',
      cuentaEa2({
        periodos: [mesEa2('2026-09', 'VENCIDO', { en_acuerdo: true, en_mora: false })],
        acuerdo_vigente: acuerdoVigenteEa2(),
      }),
    );
    const raiz = await abrir('/mi-panel');
    expect(hayBoton(raiz, 'Ver el acuerdo')).toBe(true);
  });
});

it('en la búsqueda, «Pagar en cuotas» ofrece también a quien va al día con su acuerdo', () => {
  const accion = ACCIONES.find((a) => a.clave === 'acuerdo');
  if (accion?.necesita !== 'arriendo') throw new Error('Falta la acción');
  const contrato = (estado_pago: string) => ({ estado: 'ACTIVO', estado_pago }) as never;
  expect(accion.aplica?.(contrato('AL_DIA'))).toBe(true);
  expect(accion.sinNadie).toBeUndefined();
});

it('al cerrar la sesión se borran las notas de la entrega', async () => {
  const borrar = jest.spyOn(SecureStore, 'deleteItemAsync').mockResolvedValue(undefined);
  await borrarAlCerrarSesion();
  expect(borrar.mock.calls.map(([clave]) => clave)).toContain(CLAVE_NOTAS_ENTREGA);
  borrar.mockRestore();
});
