// EA1-C C9: los caminos de todos los días, de la primera pantalla a la última, con la organización nueva.
import { act } from 'react-test-renderer';

import Panel from '../../app/(arrendador)/(pestanas)/panel';
import CierreArrendador from '../../app/(arrendador)/contrato/[id]/cierre';
import Incremento from '../../app/(arrendador)/contrato/[id]/incremento';
import MesArrendador from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import DeQuien from '../../app/(arrendador)/de-quien';
import Inmueble from '../../app/(arrendador)/inmueble/[id]/index';
import LoQuePreguntan from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/ficha';
import EditarUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/editar';
import Lugar from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/lugar';
import NuevaUnidad from '../../app/(arrendador)/inmueble/[id]/unidad/nueva';
import MePago from '../../app/(arrendador)/me-pago';
import PagoArrendador from '../../app/(arrendador)/pago/[id]';
import QueHacer from '../../app/(arrendador)/que-hacer';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import ComoPagar from '../../app/(inquilino)/como-pagar';
import Enviado from '../../app/(inquilino)/enviado/[id]';
import CierreInquilino from '../../app/(inquilino)/mi-contrato/[id]/cierre';
import MesInquilino from '../../app/(inquilino)/mi-contrato/[id]/mes/[periodo]';
import ReportarPago from '../../app/(inquilino)/reportar-pago';
import type { Ficha } from '../api/ficha';
import type { PanelArrendador } from '../api/panel';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { cuentaDelMes, desacuerdoEjemplo, pagoEjemplo } from '../pruebas/datosPagos';
import { panelEjemplo } from '../pruebas/datosPanel';
import { alDiaEjemplo, contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { cambiar, campoDe, escribirEn, pulsar, respuestaDe } from '../pruebas/pantallas';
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

const UNIDAD = '/inmueble/[id]/unidad';
const { abrir, seguir, nodo, tocar, textos, cerrar, espera } = caminos({
  '/panel': ['arrendador', Panel],
  '/que-hacer': ['arrendador', QueHacer],
  '/de-quien': ['arrendador', DeQuien],
  '/me-pago': ['arrendador', MePago],
  '/pago/[id]': ['arrendador', PagoArrendador],
  '/contrato/[id]/incremento': ['arrendador', Incremento],
  '/contrato/[id]/cierre': ['arrendador', CierreArrendador],
  '/contrato/[id]/mes/[periodo]': ['arrendador', MesArrendador],
  '/inmueble/[id]': ['arrendador', Inmueble],
  [`${UNIDAD}/nueva`]: ['arrendador', NuevaUnidad],
  [`${UNIDAD}/[unidadId]/lugar`]: ['arrendador', Lugar],
  [`${UNIDAD}/[unidadId]/editar`]: ['arrendador', EditarUnidad],
  [`${UNIDAD}/[unidadId]/ficha`]: ['arrendador', LoQuePreguntan],
  '/pagos': ['inquilino', MisPagos],
  '/como-pagar': ['inquilino', ComoPagar],
  '/reportar-pago': ['inquilino', ReportarPago],
  '/enviado/[id]': ['inquilino', Enviado],
  '/mi-contrato/[id]/cierre': ['inquilino', CierreInquilino],
  '/mi-contrato/[id]/mes/[periodo]': ['inquilino', MesInquilino],
});

const fichaDe = (faltan: Ficha['faltan']): Ficha => ({
  unidad_id: 'u9',
  nombre: 'Apto 401',
  tipo: 'APARTAMENTO',
  uso_permitido: 'RESIDENCIAL',
  datos: {
    metros_cuadrados: 58,
    numero_habitaciones: 2,
    numero_banos: 1,
    ocupantes_maximos: 4,
    acepta_mascotas: false,
    piso: null,
    amoblado: null,
    parqueadero: 'NO_TIENE',
    administracion: 'NO_HAY',
    administracion_centavos: null,
    servicios_incluidos: false,
    servicios_estimado_centavos: null,
    respaldo_pedido: null,
    disponible_desde: null,
  },
  fotos: [],
  faltan,
});

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});


it('revisar un pago desde Inicio', async () => {
  let pago = pagoEjemplo('p2', {
    contrato_id: 'c2',
    medio: 'TRANSFERENCIA',
    periodo_cuenta: cuentaDelMes('EN_REVISION'),
  });
  servidor
    .cuando('GET /arrendadores/panel', {
      ...(RUTAS_DE_EJEMPLO['GET /arrendadores/panel'] as PanelArrendador),
      pendientes: { ...panelEjemplo().pendientes, comprobantes_por_validar: 1 },
    })
    .cuando('GET /pagos?estado=PENDIENTE', () => [pago])
    .cuando('GET /pagos/p2', () => pago)
    .cuando('PATCH /pagos/p2/aprobar', () => {
      pago = { ...pago, estado: 'APROBADO', situacion: 'CONFIRMADO', periodo_cuenta: cuentaDelMes('PAGADO') };
      return pago;
    });
  let raiz = await abrir('/panel');
  await espera(40);
  await pulsar(raiz, 'Revisar');
  raiz = await seguir();
  await pulsar(raiz, 'Sí, ya me llegó');
  await tocar(raiz, 'confirmar-aprobar');
  expect(servidor.hechas('PATCH /pagos/p2/aprobar')).toHaveLength(1);
  expect(textos(raiz)).toContain('Quedó pagado');
});

it('anotar un pago con las respuestas puestas, cambiando una; un doble toque anota uno solo', async () => {
  const RUTA = 'POST /contratos/c1/pagos';
  servidor.cuando(RUTA, pagoEjemplo('p9', { estado: 'APROBADO', periodo_cuenta: cuentaDelMes('PAGADO') }));
  const raiz = await abrir({ pathname: '/me-pago', params: { contratoId: 'c1' } });
  // Todo lo que se va a enviar está a la vista; lo que nadie ha dicho (cómo) queda abierto.
  expect(respuestaDe(raiz, 'Te lo dio')).toBe('Hoy');
  expect(campoDe(raiz, '¿Cuánto te dio?')?.props.value).toBe('1.000.000');
  await tocar(raiz, 'medio-EFECTIVO');
  expect(respuestaDe(raiz, 'Te pagó')).toBe('En efectivo');
  await cambiar(raiz, 'Te lo dio');
  await tocar(raiz, 'cuando-AYER');
  expect(respuestaDe(raiz, 'Te lo dio')).toBe('Ayer');
  const anotar = nodo(raiz, 'anotar', 'onPress');
  await act(async () => {
    anotar.props.onPress();
    anotar.props.onPress();
  });
  await espera();
  expect(servidor.hechas(RUTA).map((l) => l.cuerpo)).toEqual([
    expect.objectContaining({ monto_centavos: 100_000_000, fecha: '2026-10-01', medio: 'EFECTIVO' }),
  ]);
  expect(textos(raiz)).toContain('Octubre quedó pagado');
});

it('buscar «aumento» y subirle el arriendo a alguien', async () => {
  const contrato = RUTAS_DE_EJEMPLO['GET /contratos/c1'] as object;
  servidor
    .cuando('GET /contratos/c1/incremento/vista-previa', {
      canon_actual_centavos: 100_000_000,
      canon_nuevo_centavos: 105_000_000,
      porcentaje: 5,
      fecha_efectiva: '2026-10-02T00:00:00.000Z',
    })
    .cuando('GET /contratos/c1', contrato)
    .cuando('POST /contratos/c1/aplicar-incremento', {
      incremento_ipc: {
        id: 'x1',
        fecha_aplicacion: '2026-10-02T00:00:00.000Z',
        canon_anterior_centavos: 100_000_000,
        canon_nuevo_centavos: 105_000_000,
        porcentaje_ipc_aplicado: 5,
      },
    });
  let raiz = await abrir('/que-hacer');
  await act(async () => nodo(raiz, 'buscar', 'onCambiar').props.onCambiar('aumento'));
  await tocar(raiz, 'hallada-subir');
  raiz = await seguir();
  expect(textos(raiz)).toContain('¿De quién?');
  await tocar(raiz, 'cara-c1');
  raiz = await seguir();
  expect(textos(raiz)).toContain('$1.050.000');
  await tocar(raiz, 'casilla-entiendo');
  await tocar(raiz, 'boton-decision');
  expect(textos(raiz)).toContain('Pasa de $1.000.000 a $1.050.000 al mes.');
  expect(servidor.hechas('POST /contratos/c1/aplicar-incremento')).toHaveLength(1);
});

it.each([
  ['arrendador', '/contrato/[id]', '/contratos/c1'],
  ['inquilino', '/mi-contrato/[id]', '/inquilino/contratos/c1'],
] as const)('un aviso viejo de cierre llega a su mes: %s', async (rol, pantalla, ruta) => {
  servidor
    .cuando(`GET ${ruta}`, contratoDeServicios[rol])
    .cuando(`GET ${ruta}/al-dia?mes=2026-09`, alDiaEjemplo({ mes: '2026-09' }));
  const viejo = await abrir({ pathname: `${pantalla}/cierre`, params: { id: 'c1', mes: '2026-09' } });
  const destino = JSON.parse(textos(viejo).replace('redirige:', ''));
  expect(destino.params).toEqual({ id: 'c1', periodo: '2026-09' });
  const raiz = await abrir(destino);
  await espera(40);
  expect(textos(raiz)).toMatch(/Septiembre.*Todo está pagado.*Arriendo/);
});

it('pagar en efectivo, que diga que no lo recibió, y aclararlo', async () => {
  let pago = pagoEjemplo('p1');
  servidor
    .cuando('POST /pagos', () => pago)
    .cuando('GET /pagos/mios?contratoId=c1', () => [pago])
    .cuando('GET /pagos/p1', () => pago)
    .cuando('PATCH /pagos/p1/rechazar', () => {
      pago = { ...pago, estado: 'RECHAZADO', situacion: 'EN_DESACUERDO', desacuerdo: desacuerdoEjemplo() };
      return pago;
    })
    .cuando('POST /pagos/p1/desacuerdo/resolver', () => {
      pago = {
        ...pago,
        estado: 'APROBADO',
        situacion: 'CONFIRMADO',
        periodo_cuenta: cuentaDelMes('PAGADO'),
        desacuerdo: desacuerdoEjemplo({
          resuelto_en: '2026-10-02T15:00:00.000Z',
          resuelto_por: 'ARRENDADOR',
          resolucion: 'SI_LO_RECIBI',
        }),
      };
      return pago;
    });
  let raiz = await abrir({ pathname: '/como-pagar', params: { contratoId: 'c1' } });
  await tocar(raiz, 'como-EFECTIVO');
  await pulsar(raiz, 'Ya se la entregué');
  raiz = await seguir();
  expect(respuestaDe(raiz, 'Se lo diste')).toBe('Hoy');
  await tocar(raiz, 'enviar-efectivo');
  expect(servidor.hechas('POST /pagos')).toHaveLength(1);
  expect(textos(raiz)).toContain('Todavía no cuenta como pagado');

  raiz = await abrir({ pathname: '/pago/[id]', params: { id: 'p1' } });
  await tocar(raiz, 'rechazar-con-motivo');
  await tocar(raiz, 'confirmar-rechazo');
  expect(servidor.hechas('PATCH /pagos/p1/rechazar')).toHaveLength(1);

  // A quien pagó no le dice quién tiene la razón: están las dos versiones.
  raiz = await abrir({ pathname: '/enviado/[id]', params: { id: 'p1', contratoId: 'c1' } });
  expect(textos(raiz)).toMatch(/Tú dices.*Tu arrendador dice/);
  expect(textos(raiz)).not.toMatch(/quedó pagado|quedó confirmado/);

  raiz = await abrir({ pathname: '/pago/[id]', params: { id: 'p1' } });
  await tocar(raiz, 'aclarar-si-la-recibi');
  await tocar(raiz, 'confirmar-aprobar');
  expect(textos(raiz)).toContain('Octubre quedó pagado');
  raiz = await abrir({ pathname: '/enviado/[id]', params: { id: 'p1', contratoId: 'c1' } });
  expect(textos(raiz)).not.toContain('No coinciden');
  expect(textos(raiz)).toContain('Aprobaron tu pago de octubre');
});

it('agregar una unidad con lo mínimo y completarla después', async () => {
  const unidades = [unidadEjemplo()];
  let ficha = fichaDe(['piso', 'amoblado']);
  servidor
    .cuando('GET /inmuebles/i1', () => inmuebleEjemplo({ unidades: [...unidades] }))
    .cuando('GET /contratos', [])
    .cuando('POST /inmuebles/i1/unidades', () => {
      const nueva = unidadEjemplo({ id: 'u9', nombre: 'Apto 401' });
      unidades.push(nueva);
      return nueva;
    })
    .cuando('GET /inmuebles/i1/unidades/u9/ficha', () => ficha)
    .cuando('PATCH /inmuebles/i1/unidades/u9/ficha', () => (ficha = fichaDe([])));
  let raiz = await abrir({ pathname: `${UNIDAD}/nueva`, params: { id: 'i1' } });
  await escribirEn(raiz, '¿Cómo la llamas?', 'Apto 401');
  await escribirEn(raiz, 'Arriendo que pides', '1200000');
  await escribirEn(raiz, 'Área en m²', '58');
  await escribirEn(raiz, 'Habitaciones', '2');
  await escribirEn(raiz, 'Baños', '1');
  await escribirEn(raiz, 'Personas', '4');
  await pulsar(raiz, 'Guardar');
  await espera();
  expect(servidor.hechas('POST /inmuebles/i1/unidades')).toHaveLength(1);
  expect(navegacion.back).toHaveBeenCalledTimes(1);

  raiz = await abrir({ pathname: `${UNIDAD}/[unidadId]/lugar`, params: { id: 'i1', unidadId: 'u9' } });
  await tocar(raiz, 'puerta-datos');
  raiz = await seguir();
  await tocar(raiz, 'lo-que-preguntan');
  raiz = await seguir();
  await escribirEn(raiz, 'Piso', '4');
  await act(async () => nodo(raiz, 'amoblado', 'onCambiar').props.onCambiar('no'));
  await pulsar(raiz, 'Guardar');
  await espera();
  expect(servidor.hechas('PATCH /inmuebles/i1/unidades/u9/ficha').map((l) => l.cuerpo)).toEqual([
    { piso: 4, amoblado: false },
  ]);
});
