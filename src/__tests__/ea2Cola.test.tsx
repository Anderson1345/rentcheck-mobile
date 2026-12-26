// EA2 B9: lo nuevo que espera respuesta sale en Inicio, en su orden, y cada cosa lleva a donde se responde.
import type { ReactTestRenderer } from 'react-test-renderer';

import Pendientes from '../../app/(arrendador)/pendientes';
import Panel from '../../app/(arrendador)/(pestanas)/panel';
import MiPanel from '../../app/(inquilino)/(pestanas)/mi-panel';
import type { ContratoInquilinoResumen } from '../api/inquilino';
import type { PanelArrendador, PendientesPanel } from '../api/panel';
import { colaDeTareas } from '../inicio/cola';
import { momentoDe } from '../inicio/momento';
import { pendientesDe } from '../inquilino/pendientes';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { invitacionEa2, miArriendoEa2 } from '../pruebas/datosEa2';
import { morosoEjemplo, panelEjemplo } from '../pruebas/datosPanel';
import { navegacion } from '../pruebas/navegacion';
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
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, nodo } = caminos({
  '/panel': ['arrendador', Panel],
  '/pendientes': ['arrendador', Pendientes],
  '/mi-panel': ['inquilino', MiPanel],
});

const DIA = '2026-09-20T00:00:00.000Z';
const lugar = { contrato_id: 'c1', unidad: 'Apto 202', inmueble: 'Calle 1' };
const lista = <T = never,>(...elementos: T[]) => ({ cantidad: elementos.length, elementos });
const cuota = (numero: number) => ({
  acuerdo_id: 'ac1',
  cuota_id: `q${numero}`,
  numero,
  falta_centavos: 55_000_000,
  vence: DIA,
});
const cobro = (
  id: string,
  que: 'PROPUESTA' | 'QUITAR_DESCUENTO',
  sentido: 'LO_PAGA_EL_INQUILINO' | 'SE_LE_DESCUENTA',
) => ({ cobro_id: id, solicitud_id: 's1', que, sentido, valor_centavos: 9_000_000, desde: DIA });

const DEL_PANEL: Partial<PendientesPanel> = {
  cobros_por_responder: lista({ ...lugar, ...cobro('k1', 'PROPUESTA', 'SE_LE_DESCUENTA') }),
  acuerdos_por_responder: lista(
    { ...lugar, acuerdo_id: 'ac2', que: 'PROPUESTA' as const, desde: DIA },
    {
      ...lugar,
      contrato_id: 'c2',
      unidad: 'Apto 9',
      acuerdo_id: 'ac3',
      que: 'TERMINAR' as const,
      desde: DIA,
    },
  ),
  cuotas_vencidas: lista({ ...lugar, ...cuota(3) }, { ...lugar, ...cuota(2) }),
};
const panel = (pendientes: Partial<PendientesPanel>): PanelArrendador => {
  const base = RUTAS_DE_EJEMPLO['GET /arrendadores/panel'] as ReturnType<typeof panelEjemplo>;
  const limpio = panelEjemplo();
  return {
    ...base,
    mora: limpio.mora,
    morosos: [],
    pendientes: {
      ...base.pendientes,
      comprobantes_por_validar: 0,
      desacuerdos_abiertos: lista(),
      partes_por_confirmar: lista(),
      reclamos_de_partes: lista(),
      servicios_por_confirmar: lista(),
      ...pendientes,
    },
  };
};

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO))
    servidor.cuando(ruta, respuesta);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('quien arrienda', () => {
  it('en orden: la cuota vencida, los acuerdos y el descuento; una sola fila por persona con cuotas', () => {
    const cola = colaDeTareas({
      ...panel(DEL_PANEL),
      morosos: [morosoEjemplo({ contrato_id: 'c1' })],
    }).filter((t) => t.id);
    expect(cola.map((t) => [t.titulo, t.detalle, t.destino])).toEqual([
      [
        'Cobrar 2 cuotas, Apto 202',
        'De la cuota 2 faltan $550.000',
        { pathname: '/cobrar', params: { contratoId: 'c1' } },
      ],
      [
        'Un acuerdo de pago, Apto 202',
        'Espera tu respuesta',
        { pathname: '/contrato/[id]/acuerdo', params: { id: 'c1', acuerdoId: 'ac2' } },
      ],
      [
        'Terminar un acuerdo, Apto 9',
        'Espera tu respuesta',
        { pathname: '/contrato/[id]/acuerdo', params: { id: 'c2', acuerdoId: 'ac3' } },
      ],
      [
        'Un descuento, Apto 202',
        '$90.000. Espera tu respuesta',
        { pathname: '/mantenimiento/[id]/cobro', params: { id: 's1', cobroId: 'k1' } },
      ],
    ]);
  });

  it('como escena, con el nombre si se sabe; sin él, un lugar no propone nada', () => {
    const contratos = [{ id: 'c1', inquilino: { id: 'q', nombre: 'Julián Pérez' } }] as never;
    const p = panel(DEL_PANEL);
    const escenas = colaDeTareas(p)
      .filter((t) => t.id)
      .map((t) => momentoDe(t, p, { contratos }))
      .map((m) => [m.escena, m.titulo, m.boton?.titulo, m.bajada]);
    expect(escenas).toEqual([
      ['cobrar', 'Julián tiene 2 cuotas vencidas', 'Cobrar', expect.any(String)],
      ['decidir', 'Julián te propuso un acuerdo de pago', 'Responder', 'Espera tu respuesta'],
      ['decidir', 'Quieren terminar el acuerdo de pago', 'Responder', 'Apto 9. Espera tu respuesta'],
      ['arreglo', 'Julián te pide un descuento', 'Responder', expect.any(String)],
    ]);
  });

  it('la primera es la escena y las demás se cuentan y están en «Lo que te toca»', async () => {
    servidor.cuando('GET /arrendadores/panel', panel(DEL_PANEL));
    let raiz = await abrir('/panel');
    expect(textos(raiz)).toContain('2 cuotas vencidas');
    expect(textos(raiz)).toMatch(/Y \d+ cosas más por responder/);
    await tocar(raiz, 'lo-demas');
    raiz = await abrir(navegacion.push.mock.lastCall?.[0]);
    for (const id of ['cuotas-c1', 'acuerdos-ac2', 'acuerdos-ac3', 'cobros-k1']) {
      expect(nodo(raiz, `tarea-${id}`, 'onPress')).toBeDefined();
    }
    await tocar(raiz, 'tarea-acuerdos-ac3');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/acuerdo',
      params: { id: 'c2', acuerdoId: 'ac3' },
    });
  });

  it('un servidor viejo no manda nada de esto y la cola sale igual', () => {
    const { cuotas_vencidas, acuerdos_por_responder, cobros_por_responder, ...viejos } =
      panel(DEL_PANEL).pendientes;
    void [cuotas_vencidas, acuerdos_por_responder, cobros_por_responder];
    expect(colaDeTareas({ ...panel({}), pendientes: viejos }).filter((t) => t.id)).toEqual([]);
  });
});

type PorResponder = NonNullable<ContratoInquilinoResumen['pendientes']>;
const DEL_INQUILINO = {
  pagos_anotados_sin_responder: lista(),
  desacuerdos_abiertos: lista(),
  partes_por_dar: lista(),
  arreglos_por_responder: lista({ solicitud_id: 's2', resuelta_en: DIA }),
  cobros_por_responder: lista(
    cobro('k1', 'PROPUESTA', 'LO_PAGA_EL_INQUILINO'),
    cobro('k2', 'QUITAR_DESCUENTO', 'SE_LE_DESCUENTA'),
  ),
  entregas_por_responder: lista({
    acta_id: 'e1',
    momento: 'DEVOLUCION' as const,
    version: 2,
    enviada_en: DIA,
  }),
  anulaciones_por_responder: lista({ anulacion_id: 'n1', documento_id: 'd1', pedida_en: DIA }),
  acuerdos_por_responder: lista({ acuerdo_id: 'ac2', que: 'PROPUESTA' as const, desde: DIA }),
  cuotas_vencidas: lista(cuota(2)),
} as unknown as PorResponder;
const TOMADA = miArriendoEa2({
  id: 'r1',
  invitacion: invitacionEa2({ id: 'v1', estado: 'TOMADA' }),
});

describe('quien vive ahí', () => {
  const contrato = (pendientes?: PorResponder): ContratoInquilinoResumen => ({
    ...(RUTAS_DE_EJEMPLO['GET /inquilino/contratos'] as ContratoInquilinoResumen[])[0],
    pendientes,
  });
  const abrirInicio = async (pendientes: PorResponder | undefined): Promise<ReactTestRenderer> => {
    servidor.cuando('GET /inquilino/contratos', [contrato(pendientes)]);
    return abrir('/mi-panel');
  };

  it('en el orden del encargo, cada una con su escena y su lugar', () => {
    const todo = pendientesDe({ id: 'c1', pendientes: DEL_INQUILINO }, 'Rodrigo', [TOMADA]);
    const c = (pantalla: string, params: object = {}) => ({
      pathname: `/mi-contrato/[id]/${pantalla}`,
      params: { id: 'c1', ...params },
    });
    expect(todo.map((p) => [p.escena.escena, p.titulo, p.ruta])).toEqual([
      ['pagar', 'La cuota 2 está vencida', c('abonar', { cuotaId: 'q2' })],
      ['decidir', 'Rodrigo te propuso un acuerdo de pago', c('acuerdo', { acuerdoId: 'ac2' })],
      ['decidir', 'Rodrigo pide anular un paz y salvo', c('anular-paz', { documentoId: 'd1' })],
      ['salida', 'Rodrigo te mandó las fotos de la devolución', c('acta', { actaId: 'e1' })],
      [
        'arreglo',
        'Rodrigo te propone pagar un arreglo',
        { pathname: '/solicitud/[id]/cobro', params: { id: 's1', cobroId: 'k1' } },
      ],
      [
        'arreglo',
        'Rodrigo pide quitar un descuento',
        { pathname: '/solicitud/[id]/cobro', params: { id: 's1', cobroId: 'k2' } },
      ],
      ['arreglo', '¿Quedó bien el arreglo?', { pathname: '/solicitud/[id]', params: { id: 's2' } }],
      [
        'decidir',
        'Alguien tomó tu invitación',
        { pathname: '/mi-arriendo/[id]/quien-arrienda', params: { id: 'r1' } },
      ],
    ]);
  });

  it('la primera es la escena, tres quedan a la vista y el resto se abre ahí mismo', async () => {
    servidor.cuando('GET /inquilino/mi-arriendo', [TOMADA]);
    const raiz = await abrirInicio(DEL_INQUILINO);
    expect(raiz.root.findAll((n) => n.props.testID === 'escena-pagar').length).toBeGreaterThan(0);
    expect(textos(raiz)).toContain('Y 4 cosas más por responder');
    expect(textos(raiz)).not.toContain('Alguien tomó tu invitación');
    await tocar(raiz, 'lo-demas');
    await tocar(raiz, 'por-responder-v1');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/mi-arriendo/[id]/quien-arrienda',
      params: { id: 'r1' },
    });
  });

  it('con una sola cosa, el mes sigue a la vista debajo', async () => {
    const raiz = await abrirInicio({
      ...DEL_INQUILINO,
      arreglos_por_responder: lista(),
      cobros_por_responder: lista(),
      entregas_por_responder: lista(),
      anulaciones_por_responder: lista(),
      acuerdos_por_responder: lista(),
    });
    expect(textos(raiz)).toContain('La cuota 2 está vencida');
    expect(nodo(raiz, 'lo-demas', 'onPress')).toBeUndefined();
    expect(raiz.root.findAll((n) => n.props.testID === 'fila-del-mes').length).toBeGreaterThan(0);
  });

  it('un servidor viejo no manda nada de esto y no hay nada que mostrar', async () => {
    expect(pendientesDe({ id: 'c1' }, null)).toEqual([]);
    const raiz = await abrirInicio(undefined);
    expect(textos(raiz)).not.toContain('por responder');
  });
});
