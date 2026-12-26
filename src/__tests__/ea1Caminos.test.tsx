// EA1 A12: caminos enteros. Cada paso abre la pantalla a la que llevó el anterior, con un servidor que guarda lo que pasa
// y las dos personas turnándose.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import CierreArrendador from '../../app/(arrendador)/contrato/[id]/cierre';
import MesArrendador from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import Contrato from '../../app/(arrendador)/contrato/[id]/index';
import PagosDelContrato from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import SaldoArrendador from '../../app/(arrendador)/contrato/[id]/saldo';
import ServicioArrendador from '../../app/(arrendador)/contrato/[id]/servicio';
import Existente from '../../app/(arrendador)/contrato/existente';
import MePago from '../../app/(arrendador)/me-pago';
import PagoArrendador from '../../app/(arrendador)/pago/[id]';
import AnularPago from '../../app/(arrendador)/pago/[id]/anular';
import ReciboDelPago from '../../app/(arrendador)/pago/[id]/recibo';
import ComoVa from '../../app/(arrendador)/recibo-compartido/[id]/index';
import ResponderReclamo from '../../app/(arrendador)/recibo-compartido/[id]/reclamo';
import Repartir from '../../app/(arrendador)/recibo-compartido/[id]/repartir';
import Enviado from '../../app/(inquilino)/enviado/[id]';
import CierreInquilino from '../../app/(inquilino)/mi-contrato/[id]/cierre';
import MesInquilino from '../../app/(inquilino)/mi-contrato/[id]/mes/[periodo]';
import MiParte from '../../app/(inquilino)/mi-contrato/[id]/parte';
import Reclamar from '../../app/(inquilino)/mi-contrato/[id]/reclamar';
import { destinoDeAlerta } from '../alertas/destino';
import { ErrorApi } from '../api/cliente';
import type { CierreMes } from '../api/historia';
import type { PagoRespuesta } from '../api/pagos';
import type { MiParte as Parte, Reparto } from '../api/reparto';
import { colaDeTareas } from '../inicio/cola';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { cuentaDelMes, desacuerdoEjemplo, pagoEjemplo } from '../pruebas/datosPagos';
import { panelEjemplo } from '../pruebas/datosPanel';
import {
  facturaCompartida,
  miParteEjemplo,
  parteEjemplo,
  previaEjemplo,
  reclamoEjemplo,
  repartoEjemplo,
} from '../pruebas/datosReparto';
import { alDiaEjemplo, contratoDeServicios, servicioEjemplo } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, pulsar, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';
import type { DatosSesion } from '../sesion/tipos';

const mockLlavero = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockLlavero.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockLlavero.set(k, v),
  deleteItemAsync: async (k: string) => void mockLlavero.delete(k),
}));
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

// Caminos largos: con el PC ocupado, el primero pasa de los 5 s de siempre y arrastra a los demás.
jest.setTimeout(30_000);

type Rol = 'arrendador' | 'inquilino';
const sesionDe = (rol: Rol): DatosSesion => ({
  token: crearToken({ id: rol, exp: 4_102_444_800 }),
  rol,
  usuario: { id: rol, nombre: 'Quien Mira', correo: 'mira@ejemplo.com' },
});

const PANTALLAS: Record<string, [Rol, React.ComponentType]> = {
  '/contrato/existente': ['arrendador', Existente],
  '/contrato/[id]': ['arrendador', Contrato],
  '/contrato/[id]/estado-cuenta': ['arrendador', PagosDelContrato],
  '/contrato/[id]/saldo': ['arrendador', SaldoArrendador],
  '/contrato/[id]/servicio': ['arrendador', ServicioArrendador],
  '/contrato/[id]/cierre': ['arrendador', CierreArrendador],
  '/contrato/[id]/mes/[periodo]': ['arrendador', MesArrendador],
  '/me-pago': ['arrendador', MePago],
  '/pago/[id]': ['arrendador', PagoArrendador],
  '/pago/[id]/anular': ['arrendador', AnularPago],
  '/pago/[id]/recibo': ['arrendador', ReciboDelPago],
  '/recibo-compartido/[id]': ['arrendador', ComoVa],
  '/recibo-compartido/[id]/repartir': ['arrendador', Repartir],
  '/recibo-compartido/[id]/reclamo': ['arrendador', ResponderReclamo],
  '/enviado/[id]': ['inquilino', Enviado],
  '/mi-contrato/[id]/cierre': ['inquilino', CierreInquilino],
  '/mi-contrato/[id]/mes/[periodo]': ['inquilino', MesInquilino],
  '/mi-contrato/[id]/parte': ['inquilino', MiParte],
  '/mi-contrato/[id]/reclamar': ['inquilino', Reclamar],
};

const espera = (ms = 10) => act(async () => void (await new Promise((r) => setTimeout(r, ms))));
let abierta: ReactTestRenderer | null = null;

/** Abre una ruta como lo haría el teléfono: cierra la que estaba y monta la que corresponde, con sus parámetros. */
async function abrir(ruta: unknown): Promise<ReactTestRenderer> {
  const { pathname, params = {} } =
    typeof ruta === 'string' ? { pathname: ruta } : (ruta as { pathname: string; params?: object });
  const pantalla = PANTALLAS[pathname];
  if (!pantalla) throw new Error(`Ningún paso abre ${pathname}`);
  const anterior = abierta;
  if (anterior) await act(async () => anterior.unmount());
  navegacion.reiniciar(params as Record<string, string>);
  const [rol, Pantalla] = pantalla;
  const { raiz } = await renderizarPantalla(
    rol === 'inquilino' ? (
      <ContratoSeleccionadoProvider>
        <Pantalla />
      </ContratoSeleccionadoProvider>
    ) : (
      <Pantalla />
    ),
    sesionDe(rol),
  );
  await espera();
  abierta = raiz;
  return raiz;
}
/** Un aviso de antes abre el cierre, y el cierre lleva a su mes. */
async function abrirCierre(pathname: string, params: object) {
  const [vista] = textosDe(await abrir({ pathname, params }));
  return abrir(JSON.parse(vista.replace('redirige:', '')));
}
/** Sigue a donde llevó el último toque. */
const seguir = () =>
  abrir((navegacion.push.mock.lastCall ?? navegacion.replace.mock.lastCall)?.[0]);

const nodo = (raiz: ReactTestRenderer, testID: string, prop: string) =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof n.props[prop] === 'function')[0];
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  const boton = nodo(raiz, testID, 'onPress') ?? nodo(raiz, testID, 'onElegir');
  if (!boton) throw new Error(`No está «${testID}» en: ${textos(raiz)}`);
  await act(async () => (boton.props.onPress ?? boton.props.onElegir)());
  await espera();
};
const textos = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');

beforeEach(() => {
  fijarReloj();
  mockLlavero.clear();
  servidor.reiniciar();
  navegacion.reiniciar({});
});
afterEach(async () => {
  const anterior = abierta;
  abierta = null;
  if (anterior) await act(async () => anterior.unmount());
  restaurarReloj();
});

it('anotar un pago, que diga que no fue así, y anularlo', async () => {
  let pago: PagoRespuesta | null = null;
  const base: Partial<PagoRespuesta> = {
    estado: 'APROBADO',
    situacion: 'CONFIRMADO',
    quien_anoto: 'ARRENDADOR',
    periodo_cuenta: cuentaDelMes('PAGADO'),
  };
  servidor
    .cuando('GET /contratos/c1', {
      ...contratoDeServicios.arrendador,
      vinculado: true,
      inquilino: { id: 'i1', nombre: 'Camilo Pardo', telefono: '3001234567' },
    })
    .cuando('GET /contratos/c1/estado-cuenta', {
      estadoPago: 'pendiente',
      periodos: [
        {
          periodo: '2026-10-01T00:00:00.000Z',
          fechaLimite: '2026-10-05T00:00:00.000Z',
          canonVigenteCentavos: 100_000_000,
          estado: 'PENDIENTE',
          montoAprobadoCentavos: 0,
        },
      ],
      saldo_anterior: null,
    })
    .cuando('GET /pagos?estado=PENDIENTE', [])
    .cuando('POST /contratos/c1/pagos', () => (pago = pagoEjemplo('p1', base)))
    .cuando('GET /pagos/p1', () => pago)
    .cuando('GET /inquilino/contratos', [
      {
        id: 'c1',
        estado: 'ACTIVO',
        fecha_inicio: '2026-08-15T00:00:00.000Z',
        fecha_fin: '2027-08-14T00:00:00.000Z',
        unidad: { id: 'u1', nombre: 'Apto 202', tipo: 'APARTAMENTO' },
        inmueble: { direccion: 'Calle 45 # 12-30', ciudad: 'Bogotá' },
        estado_pago: 'pendiente',
      },
    ])
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /pagos/mios?contratoId=c1', () => [pago])
    .cuando('POST /inquilino/pagos/p1/respuesta', () => {
      pago = pagoEjemplo('p1', {
        ...base,
        situacion: 'EN_DESACUERDO',
        respuesta_inquilino: 'NO_FUE_ASI',
        desacuerdo: desacuerdoEjemplo({
          tipo: 'NO_LO_ENTREGUE',
          abierto_por: 'INQUILINO',
          versiones: [],
        }),
      });
      return pago;
    })
    .cuando('POST /pagos/p1/anular', () => {
      pago = pagoEjemplo('p1', {
        ...base,
        estado: 'ANULADO',
        situacion: 'ANULADO',
        motivo_anulacion: 'MES_EQUIVOCADO',
        anulado_en: '2026-10-02T15:00:00.000Z',
        periodo_cuenta: cuentaDelMes('PENDIENTE'),
      });
      return pago;
    });

  let raiz = await abrir({ pathname: '/me-pago', params: { contratoId: 'c1' } });
  await tocar(raiz, 'medio-EFECTIVO');
  await pulsar(raiz, 'Anotar el pago');
  expect(textos(raiz)).toContain('Octubre quedó pagado');

  // A quien vive ahí le llega el aviso, y el aviso abre ese pago.
  raiz = await abrir(
    destinoDeAlerta({ tipo: 'PAGO', id: 'p1', contrato_id: 'c1' }, 'inquilino', 'PAGO_ANOTADO'),
  );
  await tocar(raiz, 'no-fue-asi');
  await tocar(raiz, 'confirmar-contar');
  expect(textos(raiz)).toContain('No coinciden en el pago de octubre');

  // En Inicio de quien arrienda hay un solo desacuerdo: abre ese pago.
  const base2 = panelEjemplo();
  const [tarea] = colaDeTareas({
    ...base2,
    pendientes: {
      ...base2.pendientes,
      desacuerdos_abiertos: {
        cantidad: 1,
        elementos: [
          {
            contrato_id: 'c1',
            unidad: 'Apto 202',
            inmueble: 'Calle 1',
            desacuerdo_id: 'd1',
            pago_id: 'p1',
            tipo: 'NO_LO_ENTREGUE',
            abierto_en: '2026-10-02T15:00:00.000Z',
          },
        ],
      },
    },
  });
  expect(tarea.titulo).toBe('Aclarar 1 desacuerdo');
  raiz = await abrir(tarea.destino);
  expect(textos(raiz)).not.toContain('quedó pagado');
  await tocar(raiz, 'aclarar-anular');
  raiz = await seguir();
  await tocar(raiz, 'casilla-entiendo');
  await act(async () =>
    raiz.root
      .find(
        (n) =>
          n.props.accessibilityLabel === 'Me equivoqué de mes' && typeof n.props.onPress === 'function',
      )
      .props.onPress(),
  );
  await pulsar(raiz, 'Anular el pago');
  expect(textos(raiz)).toContain('El pago quedó anulado');

  raiz = await abrir({ pathname: '/enviado/[id]', params: { id: 'p1', contratoId: 'c1' } });
  expect(textos(raiz)).toMatch(/anul/i);
  expect(textos(raiz)).not.toMatch(/quedó pagado|quedó confirmado/);
});

it('un arriendo que ya existe, hasta su primer pago', async () => {
  const saldo = (pagado: number) => ({
    inicial: 40_000_000,
    pagado,
    pendiente: 40_000_000 - pagado,
    en_desacuerdo: false,
    desacuerdo: null,
  });
  let pagado = 0;
  const abonos: PagoRespuesta[] = [];
  servidor
    .cuando('GET /inmuebles', [])
    .cuando('GET /contratos', [])
    .cuando('GET /inquilinos', [])
    .cuando('POST /contratos/existente', {
      id: 'c9',
      origen: 'YA_EXISTIA',
      acuerdo: 'DE_PALABRA',
      supera_tope: false,
      codigo_acceso: { codigo: 'ABCD2345', expira_en: '2099-01-01T00:00:00.000Z' },
    })
    .cuando('GET /contratos/c9', {
      ...contratoListaEjemplo({ id: 'c9' }),
      inquilino: { id: 'q9', nombre: 'Gloria Peña', telefono: '3001234567', cedula: null },
      origen: 'YA_EXISTIA',
      acuerdo: 'DE_PALABRA',
      cuentas_desde: '2026-11-01',
    })
    .cuando('GET /contratos/c9/estado-cuenta', () => ({
      estadoPago: 'al_dia',
      periodos: [],
      saldo_anterior: saldo(pagado),
    }))
    .cuando('GET /contratos/c9/saldo-anterior', () => saldo(pagado))
    .cuando('GET /pagos?estado=PENDIENTE', [])
    .cuando('GET /pagos?contratoId=c9&estado=APROBADO', () => abonos)
    .cuando('GET /pagos?contratoId=c9&estado=PENDIENTE', [])
    .cuando('GET /pagos?contratoId=c9&estado=ANULADO', [])
    .cuando('POST /contratos/c9/pagos', (l: { cuerpo: { monto_centavos: number } }) => {
      pagado += l.cuerpo.monto_centavos;
      abonos.push(
        pagoEjemplo('p1', {
          contrato_id: 'c9',
          estado: 'APROBADO',
          situacion: 'CONFIRMADO',
          concepto: 'SALDO_ANTERIOR',
          monto_centavos: l.cuerpo.monto_centavos,
          quien_anoto: 'ARRENDADOR',
        }),
      );
      return abonos[0];
    });
  const dinero = (raiz: ReactTestRenderer, etiqueta: string, centavos: number) =>
    act(async () =>
      raiz.root
        .find((n) => n.props.etiqueta === etiqueta && 'valorCentavos' in n.props)
        .props.onCambio(centavos),
    );

  let raiz = await abrir('/contrato/existente');
  await escribirEn(raiz, '¿Cómo le dices al lugar?', 'Apto de Gloria');
  await escribirEn(raiz, 'Dirección', 'Calle 10 # 4-20');
  await escribirEn(raiz, 'Ciudad', 'Ibagué');
  await tocar(raiz, 'tipo-APARTAMENTO');
  await escribirEn(raiz, 'Nombre', 'Gloria Peña');
  await escribirEn(raiz, 'Celular', '3001234567');
  await tocar(raiz, 'seguir-existente');
  await dinero(raiz, 'Arriendo mensual', 85_000_000);
  await tocar(raiz, 'dia-5');
  await act(async () =>
    raiz.root
      .find((n) => n.props.etiqueta === 'Vive ahí desde' && 'hoy' in n.props)
      .props.onCambio('2023-03-15'),
  );
  await tocar(raiz, 'acuerdo-DE_PALABRA');
  await tocar(raiz, 'seguir-existente');
  await tocar(raiz, 'debe-SI');
  await dinero(raiz, '¿Cuánto en total?', 40_000_000);
  await tocar(raiz, 'seguir-existente');
  expect(textos(raiz)).toContain('Listo, ya llevas el arriendo de Gloria');
  await pulsar(raiz, 'Por ahora solo yo');

  raiz = await seguir();
  expect(textos(raiz)).toContain('Contrato de Gloria');
  // El saldo de antes está con sus pagos.
  raiz = await abrir({ pathname: '/contrato/[id]/estado-cuenta', params: { id: 'c9' } });
  await tocar(raiz, 'saldo-de-antes');
  raiz = await seguir();
  expect(textos(raiz)).toContain('$400.000');
  await tocar(raiz, 'anotar-abono');
  raiz = await seguir();
  expect(textos(raiz)).toContain('Apto 302, el saldo de antes');
  await tocar(raiz, 'medio-EFECTIVO');
  await pulsar(raiz, 'Anotar el pago');
  const [enviado] = servidor.hechas('POST /contratos/c9/pagos');
  expect(enviado.cuerpo).toMatchObject({ concepto: 'SALDO_ANTERIOR', monto_centavos: 40_000_000 });
  expect(enviado.cuerpo).not.toHaveProperty('periodo');

  raiz = await abrir({ pathname: '/contrato/[id]/saldo', params: { id: 'c9' } });
  // Con el saldo en cero no se ofrece otro abono ni corregirlo.
  expect(nodo(raiz, 'anotar-abono', 'onPress')).toBeUndefined();
  expect(nodo(raiz, 'corregir-saldo', 'onPress')).toBeUndefined();
});

it('repartir un recibo, que no le cuadre, y corregirlo', async () => {
  let reparto: Reparto | null = null;
  let mia: Parte = miParteEjemplo();
  const regla = {
    id: 'g1',
    servicio: 'AGUA',
    version: 1,
    metodo: 'PERSONAS',
    desde: '2026-08',
    rige_hoy: true,
    participantes: [
      { unidad_id: 'u1', unidad: 'Apto 101', peso: 2 },
      { unidad_id: 'u2', unidad: 'Apto 201', peso: 3 },
    ],
  };
  const contrato = (id: string, unidad: string, nombre: string) =>
    contratoListaEjemplo({
      id: `c${id}`,
      unidad_id: `u${id}`,
      unidad: { id: `u${id}`, nombre: unidad, tipo: 'APARTAMENTO' },
      inquilino: { id: `q${id}`, nombre },
    });
  const previa = 'POST /facturas-servicio/r1/reparto/vista-previa';
  servidor
    .cuando('GET /contratos', [contrato('1', 'Apto 101', 'Laura Gil'), contrato('2', 'Apto 201', 'Diana Paz')])
    .cuando('GET /inmuebles/i1/reglas-reparto', [regla])
    .cuando('GET /inmuebles/i1/facturas-servicio?mes=2026-10', [facturaCompartida()])
    .cuando('GET /facturas-servicio/r1/reparto', () =>
      reparto ?? new ErrorApi({ status: 404, codigo: null, mensaje: 'Reparto no encontrado.' }),
    )
    .cuando(previa, (l: { cuerpo: { participantes?: { peso: number }[] } }) => {
      const peso = l.cuerpo.participantes?.[0].peso ?? 2;
      return previaEjemplo({ cambia: reparto === null || peso !== 2, huella: `h-${peso}` });
    })
    .cuando('POST /facturas-servicio/r1/reparto', () => {
      reparto = repartoEjemplo({
        partes: [parteEjemplo(), parteEjemplo({ id: 'p2', contrato_id: 'c2', unidad: 'Apto 201', peso: 3 })],
      });
      return reparto;
    })
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /inquilino/contratos/c1/reglas-reparto', [])
    .cuando('GET /inquilino/contratos/c1/partes', () => [mia])
    .cuando('POST /inquilino/contratos/c1/partes/p1/reclamo', () => {
      const reclamos = [reclamoEjemplo({ texto: 'Ya somos tres.' })];
      mia = miParteEjemplo({ estado: 'EN_RECLAMO', reclamos });
      reparto = repartoEjemplo({ partes: [parteEjemplo({ estado: 'EN_RECLAMO', reclamos }), reparto!.partes[1]] });
      return mia;
    })
    .cuando('POST /reclamos-parte/x1/aceptar', () => {
      const reclamos = [
        reclamoEjemplo({ resuelto_en: '2026-10-02T15:00:00.000Z', resolucion: 'ACEPTADO' }),
      ];
      // Un reparto nuevo cambia el id de cada parte: las rutas van por el recibo.
      mia = miParteEjemplo({ id: 'p9', version: 2, valor_centavos: 9_000_000, diferencia_centavos: 9_000_000, reclamos });
      reparto = repartoEjemplo({ version: 2, partes: [parteEjemplo({ id: 'p9', peso: 3 }), reparto!.partes[1]] });
      return reparto;
    });

  let raiz = await abrir({
    pathname: '/recibo-compartido/[id]/repartir',
    params: { id: 'r1', inmuebleId: 'i1', mes: '2026-10' },
  });
  await tocar(raiz, 'enviar-reparto');
  raiz = await seguir();
  expect(textos(raiz)).toContain('Te dieron 0 de 2');

  const miParte = { pathname: '/mi-contrato/[id]/parte', params: { id: 'c1', facturaId: 'r1' } };
  raiz = await abrir(miParte);
  await tocar(raiz, 'algo-no-cuadra');
  raiz = await seguir();
  await tocar(raiz, 'motivo-PERSONAS_EQUIVOCADAS');
  await escribirEn(raiz, 'Cuéntale', 'Ya somos tres.');
  await tocar(raiz, 'enviar-reclamo');

  const panel = panelEjemplo();
  const [tarea] = colaDeTareas({
    ...panel,
    pendientes: {
      ...panel.pendientes,
      reclamos_de_partes: {
        cantidad: 1,
        elementos: [
          {
            contrato_id: 'c1',
            unidad: 'Apto 101',
            inmueble: 'Calle 1',
            factura_id: 'r1',
            servicio: 'AGUA',
            mes: '2026-10',
            reclamo_id: 'x1',
            parte_id: 'p1',
            motivo: 'PERSONAS_EQUIVOCADAS',
            creado_en: '2026-10-02T15:00:00.000Z',
          },
        ],
      },
    },
  });
  raiz = await abrir(tarea.destino);
  expect(textos(raiz)).toContain('Ya somos tres.');
  await act(async () => nodo(raiz, 'respuesta', 'onCambiar').props.onCambiar('corregir'));
  await espera(450);
  await espera();
  await act(async () =>
    raiz.root
      .findAll(
        (n) =>
          n.props.accessibilityLabel === 'Más personas en Laura' && typeof n.props.onPress === 'function',
      )[0]
      .props.onPress(),
  );
  await espera(450);
  await espera();
  await tocar(raiz, 'corregir-reparto');
  expect(servidor.hechas('POST /reclamos-parte/x1/aceptar')[0].cuerpo).toMatchObject({ huella: 'h-3' });

  raiz = await abrir(miParte);
  expect(textos(raiz)).toContain('$90.000');
  expect(textos(raiz)).not.toMatch(/Diana|Apto 201/);
});

it('las dos partes aceptan el cierre, algo cambia y se vuelve a mirar', async () => {
  const sinResponder = { estado: 'SIN_RESPONDER' as const, aceptado_en: null };
  const vigente = { estado: 'VIGENTE' as const, aceptado_en: '2026-10-02T15:00:00.000Z' };
  let cierre: CierreMes = {
    contrato_id: 'c1',
    mes: '2026-09',
    arriendo: alDiaEjemplo().arriendo,
    pagos: [],
    servicios: [servicioEjemplo({ estado: 'PAGADO', valor_centavos: 5_130_000 })],
    arreglos: [],
    desacuerdos: [],
    huella: 'k1',
    conformes: { arrendador: sinResponder, inquilino: sinResponder },
    aviso: null,
  };
  const ruta = { arrendador: '/contratos/c1', inquilino: '/inquilino/contratos/c1' };
  for (const rol of ['arrendador', 'inquilino'] as const) {
    servidor
      .cuando(`GET ${ruta[rol]}`, contratoDeServicios[rol])
      .cuando(`GET ${ruta[rol]}/meses/2026-09/cierre`, () => cierre)
      .cuando(`GET ${ruta[rol]}/al-dia?mes=2026-09`, () =>
        alDiaEjemplo({ mes: '2026-09', servicios: cierre.servicios }),
      )
      .cuando(`POST ${ruta[rol]}/meses/2026-09/cierre/conforme`, () => {
        cierre = { ...cierre, aviso: null, conformes: { ...cierre.conformes, [rol]: vigente } };
        return cierre;
      });
  }
  const params = { id: 'c1', mes: '2026-09' };
  let raiz = await abrirCierre('/mi-contrato/[id]/cierre', params);
  await tocar(raiz, 'de-acuerdo');
  raiz = await abrirCierre('/contrato/[id]/cierre', params);
  expect(textos(raiz)).toContain('Todo está pagado');
  await tocar(raiz, 'de-acuerdo');
  expect(nodo(raiz, 'de-acuerdo', 'onPress')).toBeUndefined();

  // Se anuló el recibo de la luz: lo que aceptaron ya no es lo que dice.
  const cambio = { ...vigente, estado: 'CAMBIO' as const };
  cierre = {
    ...cierre,
    huella: 'k2',
    servicios: [servicioEjemplo()],
    conformes: { arrendador: cambio, inquilino: cambio },
    aviso: 'Cambió después de que lo aceptaron.',
  };
  raiz = await abrirCierre('/contrato/[id]/cierre', params);
  expect(textos(raiz)).toContain('Cambió después de que lo aceptaron.');
  expect(textos(raiz)).not.toContain('Todo está pagado');
  await pulsar(raiz, 'Algo no está bien');
  await tocar(raiz, 'corregir-LUZ');
  raiz = await seguir();
  expect(textos(raiz)).toContain('Septiembre de 2026');

  raiz = await abrirCierre('/contrato/[id]/cierre', params);
  await tocar(raiz, 'de-acuerdo');
  expect(servidor.hechas('POST /contratos/c1/meses/2026-09/cierre/conforme').map((l) => l.cuerpo)).toEqual([
    { huella: 'k1' },
    { huella: 'k2' },
  ]);
});
