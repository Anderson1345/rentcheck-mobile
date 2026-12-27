// EA2-V, los dos inicios y los pagos anotados: lo que falló contra el servidor de verdad.
import { act } from 'react-test-renderer';

import Panel from '../../app/(arrendador)/(pestanas)/panel';
import Unidad from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]';
import PagosAnotados from '../../app/(inquilino)/mi-contrato/[id]/pagos-anotados';
import { ErrorTimeout } from '../api/cliente';
import type { ResumenActa } from '../api/entrega';
import type { ContratoInquilinoResumen } from '../api/inquilino';
import type { PanelArrendador } from '../api/panel';
import { colaDeTareas } from '../inicio/cola';
import { momentoDe } from '../inicio/momento';
import { pendientesDe } from '../inquilino/pendientes';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { panelEjemplo } from '../pruebas/datosPanel';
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

const ANOTADOS = '/mi-contrato/[id]/pagos-anotados';
const { abrir, tocar, textos, cerrar, nodo, espera } = caminos({
  '/panel': ['arrendador', Panel],
  '/inmueble/[id]/unidad/[unidadId]': ['arrendador', Unidad],
  [ANOTADOS]: ['inquilino', PagosAnotados],
});

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

it('dice cuántos pagos le anotaron de verdad, no los cinco que manda el servidor', () => {
  const elementos = [1, 2, 3, 4, 5].map((n) => ({
    pago_id: `p${n}`,
    mes: `2026-0${n}`,
    monto_centavos: 100_000_000,
    medio: 'EFECTIVO' as const,
    concepto: 'CANON' as const,
    anotado_en: '2026-09-01T15:00:00.000Z',
  }));
  const contrato = {
    id: 'c1',
    pendientes: { pagos_anotados_sin_responder: { cantidad: 7, elementos } },
  } as unknown as ContratoInquilinoResumen;
  expect(pendientesDe(contrato, 'Marta').map((p) => p.titulo)).toEqual(['Marta anotó 7 pagos tuyos']);
});

describe('entregas por responder: el servidor también cuenta las versiones viejas', () => {
  const entrega = (acta_id: string, version: number) => ({
    acta_id,
    momento: 'ENTREGA' as const,
    version,
    enviada_en: '2026-09-01T15:00:00.000Z',
  });
  const contrato = (...elementos: ReturnType<typeof entrega>[]) =>
    ({
      id: 'c1',
      pendientes: { entregas_por_responder: { cantidad: elementos.length, elementos } },
    }) as unknown as ContratoInquilinoResumen;
  const claves = (...datos: Parameters<typeof pendientesDe>) => pendientesDe(...datos).map((p) => p.clave);

  it('de dos versiones solo sale la última', () => {
    expect(claves(contrato(entrega('v1', 1), entrega('v2', 2)), 'Marta')).toEqual(['v2']);
  });
  it('si ya respondió la última, la vieja no pide nada', () => {
    const actas = [
      { id: 'v1', es_la_ultima: false },
      { id: 'v2', es_la_ultima: true },
    ] as ResumenActa[];
    expect(claves(contrato(entrega('v1', 1)), 'Marta', [], actas)).toEqual([]);
    expect(claves(contrato(entrega('v2', 2)), 'Marta', [], actas)).toEqual(['v2']);
  });
});

describe('varios pagos anotados', () => {
  const [base] = (RUTAS_DE_EJEMPLO['GET /pagos/mios?contratoId=c1'] ?? []) as object[];
  const anotado = (id: string, extra: object = {}) => ({
    ...base,
    id,
    contrato_id: 'c1',
    concepto: 'CANON',
    estado: 'APROBADO',
    situacion: 'CONFIRMADO',
    quien_anoto: 'ARRENDADOR',
    respuesta_inquilino: null,
    monto_centavos: 100_000_000,
    periodo: '2026-08-01T00:00:00.000Z',
    fecha_reportada: '2026-08-05T00:00:00.000Z',
    medio: 'EFECTIVO',
    desacuerdo: null,
    ...extra,
  });
  const quitar = (raiz: Awaited<ReturnType<typeof abrir>>, id: string) =>
    act(async () => nodo(raiz, `pago-${id}`, 'onCambiar').props.onCambiar(false));

  it('sin ninguno marcado no dice «Están bien esos 0»', async () => {
    servidor.cuando('GET /pagos/mios?contratoId=c1', [anotado('x1'), anotado('x2')]);
    const raiz = await abrir({ pathname: ANOTADOS, params: { id: 'c1' } });
    await quitar(raiz, 'x1');
    await quitar(raiz, 'x2');
    expect(textos(raiz)).toContain('Marca los que están bien');
    expect(textos(raiz)).not.toContain('esos 0');
  });

  it('van del mes más viejo al más nuevo, y con el año si no es de este', async () => {
    servidor.cuando('GET /pagos/mios?contratoId=c1', [
      anotado('x3'),
      anotado('x1', { periodo: '2024-08-01T00:00:00.000Z' }),
      anotado('x2', { periodo: '2026-01-01T00:00:00.000Z' }),
    ]);
    const raiz = await abrir({ pathname: ANOTADOS, params: { id: 'c1' } });
    const donde = ['Agosto de 2024, $1.000.000', 'Enero, $1.000.000', 'Agosto, $1.000.000'].map((t) =>
      textos(raiz).indexOf(t),
    );
    expect(donde).not.toContain(-1);
    expect(donde).toEqual([...donde].sort((a, b) => a - b));
  });

  it('si la respuesta se perdió pero quedaron confirmados, lo dice', async () => {
    servidor
      .cuando('GET /pagos/mios?contratoId=c1', [anotado('x1'), anotado('x2')])
      .cuando('POST /inquilino/contratos/c1/pagos/responder-varios', () => {
        servidor.cuando('GET /pagos/mios?contratoId=c1', [
          anotado('x1', { respuesta_inquilino: 'CONFIRMO' }),
          anotado('x2'),
        ]);
        return new ErrorTimeout();
      });
    const raiz = await abrir({ pathname: ANOTADOS, params: { id: 'c1' } });
    await quitar(raiz, 'x2');
    await tocar(raiz, 'estan-bien');
    await espera();
    expect(textos(raiz)).toContain('1 pago quedó confirmado');
    expect(textos(raiz)).not.toContain('No sabemos si quedó guardado');
  });
});

it('una unidad con contrato no pide pagos ni arreglos si el Panel dice que no hay ninguno', async () => {
  const contrato = RUTAS_DE_EJEMPLO['GET /contratos/c1'];
  servidor
    .cuando('GET /inmuebles/i1', (RUTAS_DE_EJEMPLO['GET /inmuebles'] as object[])[0])
    .cuando('GET /contratos/c1', contrato);
  await abrir({ pathname: '/inmueble/[id]/unidad/[unidadId]', params: { id: 'i1', unidadId: 'u1' } });
  await espera();
  const rutas = servidor.llamadas.map((l) => l.ruta);
  expect(rutas).toContain('/contratos/c1/estado-cuenta');
  expect(rutas.filter((r) => /^\/pagos|solicitudes-mantenimiento/.test(r))).toEqual([]);
});

it('el Inicio de quien arrienda no pide los inmuebles si ya tiene unidades', async () => {
  await abrir('/panel');
  expect(servidor.hechas('GET /arrendadores/panel')).toHaveLength(1);
  expect(servidor.hechas('GET /inmuebles')).toHaveLength(0);
});

it('un lugar no propone ni opina: sin el nombre a la mano se dice qué pasa y dónde', () => {
  const panel = {
    mora: { contratos: 0, periodos: 0, total_centavos: 0 },
    morosos: [],
    pendientes: {
      ...panelEjemplo().pendientes,
      acuerdos_por_responder: {
        cantidad: 1,
        elementos: [{ acuerdo_id: 'ac1', contrato_id: 'c1', unidad: 'Unidad principal', que: 'PROPUESTA' }],
      },
      reclamos_de_partes: {
        cantidad: 1,
        elementos: [{ reclamo_id: 'r1', factura_id: 'f1', contrato_id: 'c1', unidad: 'Unidad principal', servicio: 'AGUA', mes: '2026-09', motivo: 'VALOR' }],
      },
    },
  } as unknown as PanelArrendador;
  const [reclamo, acuerdo] = colaDeTareas(panel).map((t) => momentoDe(t, panel));
  expect(acuerdo).toMatchObject({ titulo: 'Te proponen un acuerdo de pago', bajada: 'Unidad principal. Espera tu respuesta' });
  expect(reclamo.titulo).toMatch(/^No están de acuerdo con su parte/);
  expect(reclamo.bajada).toMatch(/^Unidad principal/);
});

it('los contratos por decidir no se cuentan otra vez en «terminan pronto», aunque sean más de los cinco que manda el Panel', () => {
  const cinco = ['c1', 'c2', 'c3', 'c4', 'c5'].map((contrato_id) => ({ contrato_id, unidad: 'Apto', inmueble: 'Calle', fecha_fin: '2026-10-30' }));
  const base = panelEjemplo();
  const panel = {
    ...base,
    pendientes: {
      ...base.pendientes,
      contratos_por_vencer: { cantidad: 30, contratos: cinco },
      contratos_por_decidir: { cantidad: 30, fecha_limite_mas_cercana: null },
    },
  } as unknown as PanelArrendador;
  const treinta = new Set(Array.from({ length: 30 }, (_, n) => `c${n + 1}`));
  expect(colaDeTareas(panel, treinta).map((t) => t.clave)).toEqual(['decidir']);
  // Si alguno no está por decidir, sigue saliendo.
  expect(colaDeTareas(panel, new Set(['c1'])).map((t) => t.clave)).toContain('porVencer');
});
