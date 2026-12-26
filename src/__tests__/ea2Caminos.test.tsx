// EA2 B9: los caminos de la etapa 4 de punta a punta. Las dos personas se turnan sobre un servidor que guarda lo que
// pasa, y cada paso abre la pantalla a la que llevó el anterior.
import { act, type ReactTestRenderer } from 'react-test-renderer';
import { Share } from 'react-native';

import Cobrar from '../../app/(arrendador)/cobrar';
import ActaArrendador from '../../app/(arrendador)/contrato/[id]/acta';
import AcuerdoArrendador from '../../app/(arrendador)/contrato/[id]/acuerdo';
import CompararArrendador from '../../app/(arrendador)/contrato/[id]/comparar';
import EntregaArrendador from '../../app/(arrendador)/contrato/[id]/entrega';
import CuentaArrendador from '../../app/(arrendador)/contrato/[id]/estado-cuenta';
import MesArrendador from '../../app/(arrendador)/contrato/[id]/mes/[periodo]';
import ProponerArrendador from '../../app/(arrendador)/contrato/[id]/proponer-acuerdo';
import Invitacion from '../../app/(arrendador)/invitacion';
import Invitaciones from '../../app/(arrendador)/invitaciones';
import CobroArrendador from '../../app/(arrendador)/mantenimiento/[id]/cobro';
import ComoQuedo from '../../app/(arrendador)/mantenimiento/[id]/como-quedo';
import ArregloArrendador from '../../app/(arrendador)/mantenimiento/[id]';
import PagoArrendador from '../../app/(arrendador)/pago/[id]';
import Inicio from '../../app/(inquilino)/(pestanas)/mi-panel';
import ComoPagar from '../../app/(inquilino)/como-pagar';
import Propio from '../../app/(inquilino)/mi-arriendo/[id]/index';
import Invitar from '../../app/(inquilino)/mi-arriendo/[id]/invitar';
import QuienArrienda from '../../app/(inquilino)/mi-arriendo/[id]/quien-arrienda';
import Abonar from '../../app/(inquilino)/mi-contrato/[id]/abonar';
import ActaInquilino from '../../app/(inquilino)/mi-contrato/[id]/acta';
import AcuerdoInquilino from '../../app/(inquilino)/mi-contrato/[id]/acuerdo';
import ContratoInquilino from '../../app/(inquilino)/mi-contrato/[id]/index';
import ProponerInquilino from '../../app/(inquilino)/mi-contrato/[id]/proponer-acuerdo';
import ArregloInquilino from '../../app/(inquilino)/solicitud/[id]';
import CobroInquilino from '../../app/(inquilino)/solicitud/[id]/cobro';
import Descuento from '../../app/(inquilino)/solicitud/[id]/descuento';
import type { Acuerdo } from '../api/acuerdos';
import type { CuotaConEstado, EstadoCuenta } from '../api/contratos';
import type { ActaEntrega } from '../api/entrega';
import type { ContratoInquilinoResumen } from '../api/inquilino';
import type { CobroArreglo, DetalleInquilino } from '../api/mantenimiento';
import type { InvitacionDetalle, MiArriendo } from '../api/miArriendo';
import type { PagoRespuesta } from '../api/pagos';
import { borrarNotas } from '../entrega/notas';
import { elegirArriendoPropio } from '../miArriendo/elegido';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import {
  actaEa2,
  acuerdoEa2,
  arregloEa2,
  arregloInquilinoEa2,
  cobroEa2,
  cuentaEa2,
  cuotaEa2,
  deudaEa2,
  fallo,
  fotoDeActaEa2,
  invitacionEa2,
  mesEa2,
  miArriendoEa2,
  otroCobroEa2,
  pagoPropioEa2,
  previaEa2,
  seguimientoEa2,
} from '../pruebas/datosEa2';
import { pagoEjemplo } from '../pruebas/datosPagos';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, pulsar } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { type Llamada, servidor } from '../pruebas/servidor';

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
jest.mock('../componentes/v6/vibrar', () => ({
  vibrarExito: jest.fn(),
  vibrarAdvertencia: jest.fn(),
}));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: async () => ({ tipo: 'elegida', archivo: { uri: 'file:///mia.jpg' } }),
}));
jest.mock('../utilidades/comprobante', () => ({
  ...jest.requireActual('../utilidades/comprobante'),
  prepararFoto: async () => ({
    uri: 'file:///lista.jpg',
    name: 'foto.jpg',
    type: 'image/jpeg',
    nombreVisible: 'Foto',
  }),
}));
jest.setTimeout(60_000);

const { abrir, seguir, tocar, textos, cerrar, nodo, espera } = caminos({
  '/cobrar': ['arrendador', Cobrar],
  '/contrato/[id]/acta': ['arrendador', ActaArrendador],
  '/contrato/[id]/acuerdo': ['arrendador', AcuerdoArrendador],
  '/contrato/[id]/comparar': ['arrendador', CompararArrendador],
  '/contrato/[id]/entrega': ['arrendador', EntregaArrendador],
  '/contrato/[id]/estado-cuenta': ['arrendador', CuentaArrendador],
  '/contrato/[id]/mes/[periodo]': ['arrendador', MesArrendador],
  '/contrato/[id]/proponer-acuerdo': ['arrendador', ProponerArrendador],
  '/invitacion': ['arrendador', Invitacion],
  '/invitaciones': ['arrendador', Invitaciones],
  '/mantenimiento/[id]': ['arrendador', ArregloArrendador],
  '/mantenimiento/[id]/cobro': ['arrendador', CobroArrendador],
  '/mantenimiento/[id]/como-quedo': ['arrendador', ComoQuedo],
  '/pago/[id]': ['arrendador', PagoArrendador],
  '/mi-panel': ['inquilino', Inicio],
  '/como-pagar': ['inquilino', ComoPagar],
  '/mi-arriendo/[id]': ['inquilino', Propio],
  '/mi-arriendo/[id]/invitar': ['inquilino', Invitar],
  '/mi-arriendo/[id]/quien-arrienda': ['inquilino', QuienArrienda],
  '/mi-contrato/[id]': ['inquilino', ContratoInquilino],
  '/mi-contrato/[id]/abonar': ['inquilino', Abonar],
  '/mi-contrato/[id]/acta': ['inquilino', ActaInquilino],
  '/mi-contrato/[id]/acuerdo': ['inquilino', AcuerdoInquilino],
  '/mi-contrato/[id]/proponer-acuerdo': ['inquilino', ProponerInquilino],
  '/solicitud/[id]': ['inquilino', ArregloInquilino],
  '/solicitud/[id]/cobro': ['inquilino', CobroInquilino],
  '/solicitud/[id]/descuento': ['inquilino', Descuento],
});

const HOY = '2026-10-02T15:00:00.000Z';
const suyo = (pantalla: string, params: object = {}) => ({
  pathname: `/contrato/[id]/${pantalla}`,
  params: { id: 'c1', ...params },
});
const cuerpos = (ruta: string) => servidor.hechas(ruta).map((l) => l.cuerpo);
const marcar = (raiz: ReactTestRenderer, testID: string) =>
  act(async () =>
    raiz.root
      .findAll((n) => n.props.testID === testID && n.props.onCambiar)[0]
      .props.onCambiar(true),
  );
/** Dos toques seguidos, como quien se desespera. */
async function dosToques(raiz: ReactTestRenderer, testID: string) {
  await act(async () => {
    const boton = nodo(raiz, testID, 'onPress');
    if (!boton) throw new Error(`No está «${testID}» en: ${textos(raiz)}`);
    boton.props.onPress();
    boton.props.onPress();
  });
  await espera();
}
const aceptar = async (raiz: ReactTestRenderer) => {
  await marcar(raiz, 'casilla-entiendo');
  await dosToques(raiz, 'boton-decision');
};
const lista = <T = never,>(...elementos: T[]) => ({ cantidad: elementos.length, elementos });
/** Lo que espera respuesta de quien vive ahí, como lo manda su lista de contratos. */
const conPendientes = (
  pendientes: Partial<NonNullable<ContratoInquilinoResumen['pendientes']>>,
) => [
  {
    ...(RUTAS_DE_EJEMPLO['GET /inquilino/contratos'] as ContratoInquilinoResumen[])[0],
    pendientes,
  },
];

beforeEach(async () => {
  fijarReloj();
  mockLlavero.clear();
  await borrarNotas();
  elegirArriendoPropio(null);
  servidor.reiniciar();
  navegacion.reiniciar({});
  jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO))
    servidor.cuando(ruta, respuesta);
  servidor
    .cuando('GET /contratos/c1', { ...contratoDeServicios.arrendador, vinculado: true })
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /pagos/mios?contratoId=c1', [])
    .cuando('GET /inquilino/mi-arriendo', []);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
  jest.restoreAllMocks();
});

/** Un arreglo que ven los dos, y la cuenta que sale de él. */
function conArreglo(inicial: Partial<DetalleInquilino>) {
  const arreglo = { ...inicial };
  const cuenta: { ahora: EstadoCuenta } = { ahora: cuentaEa2() };
  const cambiarCobro = (extra: Partial<CobroArreglo>) => {
    arreglo.cobros = [{ ...(arreglo.cobros?.[0] ?? cobroEa2()), ...extra }];
  };
  servidor
    .cuando('GET /solicitudes-mantenimiento/s1', () => arregloEa2(arreglo as never))
    .cuando('GET /inquilino/solicitudes/s1', () => arregloInquilinoEa2(arreglo))
    .cuando('GET /contratos/c1/estado-cuenta', () => cuenta.ahora)
    .cuando('GET /inquilino/contratos/c1/estado-cuenta', () => cuenta.ahora);
  return { arreglo, cuenta, cambiarCobro };
}

it('un arreglo: quien arrienda propone una parte, la aceptan, la pagan aparte y se aprueba', async () => {
  const { arreglo, cuenta, cambiarCobro } = conArreglo({ estado: 'EN_PROCESO' });
  let pago: PagoRespuesta | null = null;
  const dePago = (extra: Partial<PagoRespuesta>) =>
    pagoEjemplo('p9', {
      concepto: 'ARREGLO',
      cobro_arreglo_id: 'k1',
      periodo: '2026-10-01T00:00:00.000Z',
        periodo_cuenta: null,
      monto_centavos: 9_000_000,
      ...extra,
    });
  servidor
    .cuando('PATCH /solicitudes-mantenimiento/s1/estado', () => {
      Object.assign(arreglo, { estado: 'RESUELTO', resuelta_en: HOY });
      return arregloEa2(arreglo as never);
    })
    .cuando('POST /solicitudes-mantenimiento/s1/cobros', (l: Llamada) => {
      const { valor_centavos, motivo } = l.cuerpo as { valor_centavos: number; motivo: string };
      cambiarCobro({ valor_centavos, motivo });
      return arregloEa2(arreglo as never);
    })
    .cuando('POST /inquilino/solicitudes/s1/cobros/k1/respuesta', () => {
      cambiarCobro({ estado: 'ACEPTADO', cerrado_en: HOY, pendiente_centavos: 9_000_000 });
      cuenta.ahora = cuentaEa2({ otros_cobros: [otroCobroEa2()] });
      return arregloInquilinoEa2(arreglo);
    })
    .cuando('POST /pagos', () => (pago = dePago({ estado: 'PENDIENTE' })))
    .cuando('GET /pagos/p9', () => pago)
    .cuando('PATCH /pagos/p9/revision', () => {
      cuenta.ahora = cuentaEa2();
      return (pago = dePago({ estado: 'APROBADO', situacion: 'CONFIRMADO' }));
    });

  let raiz = await abrir({ pathname: '/mantenimiento/[id]/como-quedo', params: { id: 's1' } });
  await escribirEn(raiz, '¿Cuánto costó? (opcional)', '180.000');
  await tocar(raiz, 'quien-paga-MITAD');
  await escribirEn(raiz, '¿Por qué se lo propones?', 'El tubo se rompió.');
  await pulsar(raiz, 'Guardar');
  await espera();
  expect(cuerpos('POST /solicitudes-mantenimiento/s1/cobros')).toEqual([
    { valor_centavos: 9_000_000, motivo: 'El tubo se rompió.' },
  ]);
  // Quien lo propuso no lo puede aceptar.
  raiz = await abrir({
    pathname: '/mantenimiento/[id]/cobro',
    params: { id: 's1', cobroId: 'k1' },
  });
  expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();

  // A quien vive ahí le sale en Inicio y lo acepta.
  servidor.cuando(
    'GET /inquilino/contratos',
    conPendientes({
      cobros_por_responder: lista({
        cobro_id: 'k1',
        solicitud_id: 's1',
        que: 'PROPUESTA' as const,
        sentido: 'LO_PAGA_EL_INQUILINO' as const,
        valor_centavos: 9_000_000,
        desde: HOY,
      }),
    }),
  );
  raiz = await abrir('/mi-panel');
  await pulsar(raiz, 'Responder');
  raiz = await seguir();
  await aceptar(raiz);
  expect(cuerpos('POST /inquilino/solicitudes/s1/cobros/k1/respuesta')).toEqual([
    { respuesta: 'ACEPTO' },
  ]);

  // Se paga aparte: con su cobro y sin mes.
  raiz = await abrir({ pathname: '/solicitud/[id]/cobro', params: { id: 's1', cobroId: 'k1' } });
  await tocar(raiz, 'pagar-cobro');
  raiz = await seguir();
  await tocar(raiz, 'medio-EFECTIVO');
  await dosToques(raiz, 'enviar-abono');
  const enviados = cuerpos('POST /pagos');
  expect(enviados).toHaveLength(1);
  expect(enviados[0]).toMatchObject({ concepto: 'ARREGLO', cobro_arreglo_id: 'k1' });
  expect(enviados[0]).not.toHaveProperty('periodo');

  raiz = await abrir({ pathname: '/pago/[id]', params: { id: 'p9' } });
  expect(textos(raiz)).toContain('arreglo');
  expect(textos(raiz)).not.toMatch(/arriendo de (agosto|septiembre|octubre)/i);
  raiz = await abrir(suyo('estado-cuenta'));
  expect(textos(raiz)).toContain('Arreglo: Humedad en la habitación | Faltan $90.000');
});

it('un descuento en dos meses: lo pide con la factura, lo aceptan y cada mes baja lo que toca pagar', async () => {
  const { arreglo, cuenta, cambiarCobro } = conArreglo({ estado: 'RESUELTO', resuelta_en: HOY });
  const meses = [
    { periodo: '2026-10-01T00:00:00.000Z', valor_centavos: 30_000_000 },
    { periodo: '2026-11-01T00:00:00.000Z', valor_centavos: 20_000_000 },
  ];
  servidor
    .cuando('GET /inquilino/solicitudes/s1/cobros/vista-previa?valor_centavos=50000000', {
      valor_centavos: 50_000_000,
      descuentos: meses,
      base_legal: ['ley820-art27'],
    })
    .cuando('POST /inquilino/solicitudes/s1/cobros', () => {
      cambiarCobro({
        sentido: 'SE_LE_DESCUENTA',
        propuesto_por: 'INQUILINO',
        valor_centavos: 50_000_000,
        costo_centavos: null,
        motivo: null,
        descuentos: meses.map((m) => ({ ...m, quitado: false })),
      });
      arreglo.seguimientos = [seguimientoEa2('f2', 'FACTURA', { autor: 'INQUILINO' })];
      return arregloInquilinoEa2(arreglo);
    })
    .cuando('POST /solicitudes-mantenimiento/s1/cobros/k1/respuesta', () => {
      cambiarCobro({ estado: 'ACEPTADO', cerrado_en: HOY });
      cuenta.ahora = cuentaEa2({
        periodos: [
          mesEa2('2026-09', 'PAGADO'),
          mesEa2('2026-10', 'PENDIENTE', {
            descuentoCentavos: 30_000_000,
            aPagarCentavos: 100_000_000,
          }),
        ],
        descuentos_por_venir: [meses[1]],
      });
      return arregloEa2(arreglo as never);
    });

  let raiz = await abrir({ pathname: '/solicitud/[id]', params: { id: 's1' } });
  await tocar(raiz, 'pedir-descuento');
  raiz = await seguir();
  await escribirEn(raiz, 'Lo que dice la factura', '500.000');
  await espera(450);
  await espera();
  expect(textos(raiz)).toContain('Noviembre | Pagarías $1.100.000 | – $200.000');
  await pulsar(raiz, 'Elegir foto');
  await espera();
  await pulsar(raiz, 'Pedírselo a Rodrigo');
  await espera();
  expect(servidor.hechas('POST /inquilino/solicitudes/s1/cobros')).toHaveLength(1);
  raiz = await abrir({ pathname: '/solicitud/[id]/cobro', params: { id: 's1', cobroId: 'k1' } });
  expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();

  raiz = await abrir({
    pathname: '/mantenimiento/[id]/cobro',
    params: { id: 's1', cobroId: 'k1' },
  });
  expect(textos(raiz)).toContain('Octubre | Recibirías $1.000.000');
  await aceptar(raiz);
  expect(cuerpos('POST /solicitudes-mantenimiento/s1/cobros/k1/respuesta')).toEqual([
    { respuesta: 'ACEPTO' },
  ]);

  // Lo que toca pagar es lo que dice el servidor, en los dos lados.
  raiz = await abrir(suyo('mes/[periodo]', { periodo: '2026-10' }));
  expect(textos(raiz)).toContain('A pagar | $1.000.000');
  raiz = await abrir({ pathname: '/como-pagar', params: { contratoId: 'c1', periodo: '2026-10-01' } });
  expect(textos(raiz)).toContain('$1.000.000');
  expect(textos(raiz)).not.toContain('$1.300.000');
});

it('la entrega: se envía, la anotan, sale una versión nueva y al devolver se comparan', async () => {
  const actas: ActaEntrega[] = [];
  const poner = (acta: ActaEntrega) => {
    const i = actas.findIndex((a) => a.id === acta.id);
    if (i >= 0) actas[i] = acta;
    else {
      actas.forEach((a, j) => {
        if (a.momento === acta.momento) actas[j] = { ...a, es_la_ultima: false };
      });
      actas.push(acta);
    }
    servidor
      .cuando(`GET /contratos/c1/entrega/actas/${acta.id}`, () =>
        actas.find((a) => a.id === acta.id),
      )
      .cuando(`GET /inquilino/contratos/c1/entrega/actas/${acta.id}`, () =>
        actas.find((a) => a.id === acta.id),
      );
    return acta;
  };
  const foto = (id: string, zona: string, momento: string) => ({
    ...fotoDeActaEa2(id, zona),
    contrato_id: 'c1',
    unidad_id: 'u1',
    momento,
  });
  let versiones = 0;
  servidor
    .cuando('GET /contratos/c1/entrega', () => ({ actas }))
    .cuando('GET /inquilino/contratos/c1/entrega', () => ({ actas }))
    .cuando('GET /contratos/c1/fotos-inventario?momento=ENTREGA', [
      foto('f1', 'Sala', 'ENTREGA'),
      foto('f2', 'Cocina', 'ENTREGA'),
    ])
    .cuando('GET /contratos/c1/fotos-inventario?momento=DEVOLUCION', [
      foto('d2', 'Cocina', 'DEVOLUCION'),
    ])
    .cuando('PATCH /contratos/c1/entrega/ENTREGA', actaEa2({ estado: 'EN_ARMADO' }))
    .cuando(
      'PATCH /contratos/c1/entrega/DEVOLUCION',
      actaEa2({ estado: 'EN_ARMADO', momento: 'DEVOLUCION' }),
    )
    .cuando('POST /contratos/c1/entrega/ENTREGA/enviar', () => {
      versiones += 1;
      return poner(actaEa2({ id: `v${versiones}`, version: versiones }));
    })
    .cuando('POST /contratos/c1/entrega/DEVOLUCION/enviar', () =>
      poner(actaEa2({ id: 'w1', momento: 'DEVOLUCION', fotos: [fotoDeActaEa2('d2', 'Cocina')] })),
    );
  for (const id of ['v1', 'v2', 'w1']) {
    servidor.cuando(`POST /inquilino/contratos/c1/entrega/actas/${id}/aceptar`, (l: Llamada) => {
      const acta = actas.find((a) => a.id === id)!;
      const { notas = [] } = (l.cuerpo ?? {}) as { notas?: { foto_id: string; texto: string }[] };
      return poner({
        ...acta,
        estado: notas.length > 0 ? 'ACEPTADA_CON_NOTAS' : 'ACEPTADA',
        respondida_en: HOY,
        fotos: acta.fotos.map((f) => ({
          ...f,
          notas: notas
            .filter((n) => n.foto_id === f.id)
            .map((n) => ({ texto: n.texto, foto_propia_id: null, creada_en: HOY })),
        })),
      });
    });
  }
  const enviar = async (momento: string) => {
    const raiz = await abrir(suyo('entrega', { momento }));
    await pulsar(raiz, 'Enviar a Julián');
    await espera();
  };
  const responderDesdeInicio = async (acta: ActaEntrega) => {
    servidor.cuando(
      'GET /inquilino/contratos',
      conPendientes({
        entregas_por_responder: lista({
          acta_id: acta.id,
          momento: acta.momento,
          version: acta.version,
          enviada_en: HOY,
        }),
      }),
    );
    const raiz = await abrir('/mi-panel');
    await pulsar(raiz, 'Mirarlas');
    return seguir();
  };

  await enviar('ENTREGA');
  let raiz = await responderDesdeInicio(actas[0]);
  await tocar(raiz, 'anotar-f2');
  await escribirEn(raiz, 'Tu nota', 'El mesón tiene una grieta');
  await tocar(raiz, 'nota-lista');
  await aceptar(raiz);
  expect(actas[0].estado).toBe('ACEPTADA_CON_NOTAS');

  raiz = await abrir(suyo('acta', { actaId: 'v1' }));
  expect(textos(raiz)).toContain('«El mesón tiene una grieta»');
  await tocar(raiz, 'otra-version');
  await enviar('ENTREGA');
  expect(actas.map((a) => [a.id, a.es_la_ultima])).toEqual([
    ['v1', false],
    ['v2', true],
  ]);
  raiz = await responderDesdeInicio(actas[1]);
  await aceptar(raiz);
  expect(cuerpos('POST /inquilino/contratos/c1/entrega/actas/v2/aceptar')).toHaveLength(1);
  // La versión de antes se sigue pudiendo mirar.
  raiz = await abrir(suyo('acta', { actaId: 'v1' }));
  expect(textos(raiz)).toContain('«El mesón tiene una grieta»');

  await enviar('DEVOLUCION');
  raiz = await responderDesdeInicio(actas[2]);
  await aceptar(raiz);
  servidor.cuando('GET /contratos/c1/entrega/comparar', {
    entrega: actas[1],
    devolucion: actas[2],
    zonas: [
      { zona: 'Cocina', entrega: actas[1].fotos.slice(1), devolucion: actas[2].fotos },
      { zona: 'Sala', entrega: actas[1].fotos.slice(0, 1), devolucion: [] },
    ],
  });
  raiz = await abrir(suyo('comparar'));
  expect(textos(raiz)).toContain('No hay foto');
  expect(textos(raiz)).toContain('RentCheck no dice quién causó un daño.');
});

it('una deuda: acuerdo, una cuota vencida que se cobra y se paga como cuota, y un cambio que pide el otro', async () => {
  const deuda = [deudaEa2('2026-08'), deudaEa2('2026-09')];
  const estado: { acuerdos: Acuerdo[] } = { acuerdos: [] };
  const vigente = () => estado.acuerdos.find((a) => a.estado === 'VIGENTE');
  const cuenta = () => {
    const a = vigente();
    return cuentaEa2({
      periodos: [
        mesEa2('2026-08', 'VENCIDO', { en_acuerdo: Boolean(a), en_mora: !a }),
        mesEa2('2026-09', 'VENCIDO', { en_acuerdo: Boolean(a), en_mora: !a }),
        mesEa2('2026-10', 'PENDIENTE'),
      ],
      acuerdo_vigente: a
        ? {
            id: a.id,
            pendiente_centavos: a.pendiente_centavos,
            cuotas: a.cuotas,
            cuota_que_toca: a.cuota_que_toca,
            con_cuota_vencida: a.con_cuota_vencida,
            cubre_saldo_anterior: false,
            cobros_arreglo: [],
          }
        : null,
    });
  };
  const datos = () => ({ se_puede_cubrir: deuda.map((d) => ({ ...d, en_acuerdo: Boolean(vigente()) })), acuerdos: estado.acuerdos });
  const previa = (l: Llamada) => previaEa2(l.cuerpo as Parameters<typeof previaEa2>[0]);
  for (const base of ['/contratos/c1', '/inquilino/contratos/c1']) {
    servidor
      .cuando(`GET ${base}/estado-cuenta`, cuenta)
      .cuando(`GET ${base}/acuerdos`, datos)
      .cuando(`POST ${base}/acuerdos/vista-previa`, previa)
      .cuando(`GET ${base}/acuerdos/a1/documento`, fallo('NO', undefined, 404))
      .cuando(`GET ${base}/acuerdos/a2/documento`, fallo('NO', undefined, 404));
  }
  servidor
    .cuando('POST /contratos/c1/acuerdos', () => {
      const nuevo = acuerdoEa2();
      estado.acuerdos = [nuevo];
      return nuevo;
    })
    .cuando('POST /inquilino/contratos/c1/acuerdos/a1/aceptar', () => {
      const cuotas: CuotaConEstado[] = [
        cuotaEa2(1, 'VENCIDO', '2026-09-20'),
        cuotaEa2(2, 'PENDIENTE', '2026-10-20'),
        cuotaEa2(3, 'PENDIENTE', '2026-11-20'),
      ];
      const a = acuerdoEa2({
        estado: 'VIGENTE',
        aceptado_en: HOY,
        cuotas,
        cuota_que_toca: 'q1',
        con_cuota_vencida: true,
      });
      estado.acuerdos = [a];
      return a;
    })
    .cuando('POST /pagos', (l: Llamada) =>
      pagoEjemplo('p8', {
        concepto: 'CUOTA_ACUERDO',
        cuota_id: (l.cuerpo as { cuota_id: string }).cuota_id,
        periodo: '2026-10-01T00:00:00.000Z',
        periodo_cuenta: null,
        estado: 'PENDIENTE',
        medio: 'EFECTIVO',
      }),
    )
    .cuando('POST /inquilino/contratos/c1/acuerdos', () => {
      const nuevo = acuerdoEa2({ id: 'a2', propuesto_por: 'INQUILINO', anterior_id: 'a1' });
      estado.acuerdos = [nuevo, ...estado.acuerdos];
      return nuevo;
    })
    .cuando('POST /contratos/c1/acuerdos/a2/aceptar', () => {
      const nuevo = {
        ...estado.acuerdos[0],
        estado: 'VIGENTE' as const,
        aceptado_en: HOY,
        cuota_que_toca: 'q1',
      };
      estado.acuerdos = [nuevo, { ...estado.acuerdos[1], estado: 'REEMPLAZADO' }];
      return nuevo;
    });

  let raiz = await abrir(suyo('proponer-acuerdo'));
  await espera(450);
  await espera();
  await dosToques(raiz, 'proponer');
  expect(servidor.hechas('POST /contratos/c1/acuerdos')).toHaveLength(1);
  raiz = await abrir(suyo('acuerdo'));
  expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();

  servidor.cuando(
    'GET /inquilino/contratos',
    conPendientes({
      acuerdos_por_responder: lista({ acuerdo_id: 'a1', que: 'PROPUESTA' as const, desde: HOY }),
    }),
  );
  raiz = await abrir('/mi-panel');
  await pulsar(raiz, 'Responder');
  raiz = await seguir();
  await aceptar(raiz);
  expect(cuerpos('POST /inquilino/contratos/c1/acuerdos/a1/aceptar')).toEqual([{ entiendo: true }]);

  // Quien arrienda la cobra: habla de la cuota y no del total.
  raiz = await abrir({ pathname: '/cobrar', params: { contratoId: 'c1' } });
  expect(textos(raiz)).toContain('cuota 1');
  expect(textos(raiz)).not.toContain('$1.650.000');

  // Vencida la primera: en Inicio se paga esa cuota, no un mes.
  servidor.cuando(
    'GET /inquilino/contratos',
    conPendientes({
      cuotas_vencidas: lista({
        acuerdo_id: 'a1',
        cuota_id: 'q1',
        numero: 1,
        falta_centavos: 55_000_000,
        vence: '2026-09-20T00:00:00.000Z',
      }),
    }),
  );
  raiz = await abrir('/mi-panel');
  await pulsar(raiz, 'Pagar la cuota');
  raiz = await seguir();
  expect(textos(raiz)).toContain('Cuota 1 del acuerdo. Faltan $550.000');
  await tocar(raiz, 'medio-EFECTIVO');
  await dosToques(raiz, 'enviar-abono');
  const [pagado, ...mas] = cuerpos('POST /pagos');
  expect(mas).toEqual([]);
  expect(pagado).toMatchObject({ concepto: 'CUOTA_ACUERDO', cuota_id: 'q1' });
  expect(pagado).not.toHaveProperty('periodo');

  // Quien vive ahí pide cambiarlo: responde quien arrienda, y el de antes queda reemplazado.
  raiz = await abrir({ pathname: '/mi-contrato/[id]/acuerdo', params: { id: 'c1' } });
  await tocar(raiz, 'cambiar-acuerdo');
  raiz = await seguir();
  await espera(450);
  await espera();
  await dosToques(raiz, 'proponer');
  expect(servidor.hechas('POST /inquilino/contratos/c1/acuerdos')).toHaveLength(1);
  raiz = await abrir({ pathname: '/mi-contrato/[id]/acuerdo', params: { id: 'c1' } });
  expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();
  raiz = await abrir(suyo('acuerdo', { acuerdoId: 'a2' }));
  await aceptar(raiz);
  expect(estado.acuerdos.map((a) => a.estado)).toEqual(['VIGENTE', 'REEMPLAZADO']);
  raiz = await abrir(suyo('acuerdo', { acuerdoId: 'a1' }));
  expect(textos(raiz)).toContain('Lo cambió otro acuerdo');
  expect(nodo(raiz, 'pagar-cuota', 'onPress')).toBeUndefined();
});

it('«Mi arriendo»: invita, quien arrienda la toma, dice que sí es y queda el contrato', async () => {
  const CODIGO = 'aB3_xYz-90';
  let propio: MiArriendo = miArriendoEa2();
  let tomada: Record<string, unknown> | null = null;
  const pago = (id: string, mes: string) => ({
    id,
    mes,
    valor_centavos: 95_000_000,
    fecha: `${mes}-05`,
    medio: 'EFECTIVO' as const,
    desde_el_enlace: null,
  });
  const cambiar = (extra: Partial<MiArriendo>) => (propio = { ...propio, ...extra });
  const detalle = (): InvitacionDetalle => ({
    ...invitacionEa2({ estado: 'TOMADA', tomada_en: HOY }),
    propuesta: {
      arrendador_nombre: 'Elvira Mendoza',
      condiciones: {
        lugar: 'Mi apartamento',
        direccion: 'Calle 45 # 12-30',
        ciudad: 'Bogotá',
        inquilino_nombre: 'Camila Torres',
        inquilino_telefono: '3205550144',
        inquilino_cedula: null,
        canon_centavos: 95_000_000,
        dia_pago: 5,
        fecha_inicio: '2026-08-01',
        fecha_fin: '2027-07-31',
        acuerdo: 'DE_PALABRA',
        cuentas_desde: '2026-08-01',
        saldo_anterior_centavos: 0,
        deposito_centavos: 0,
      },
      pagos_aceptados: [pago('x1', '2026-08')],
      pagos_no_aceptados: [],
      meses: [
        {
          mes: '2026-08',
          estado: 'PAGADO',
          arriendo_centavos: 95_000_000,
          pagado_centavos: 95_000_000,
        },
      ],
      sin_pagar_centavos: 0,
      huella: 'h1',
    },
  });
  servidor
    .cuando('GET /inquilino/contratos', [])
    .cuando('GET /inquilino/mi-arriendo', () => [propio])
    .cuando('GET /inquilino/mi-arriendo/r1', () => propio)
    .cuando('POST /inquilino/mi-arriendo/r1/invitaciones', () => {
      cambiar({ invitacion: invitacionEa2() });
      return { ...invitacionEa2(), url: `https://rentcheck.test/i/${CODIGO}` };
    })
    .cuando('GET /inquilino/mi-arriendo/r1/invitaciones/i1', detalle)
    .cuando('POST /inquilino/mi-arriendo/r1/invitaciones/i1/respuesta', () => {
      cambiar({
        estado: 'PASO_A_CONTRATO',
        contrato_id: 'c1',
        invitacion: invitacionEa2({ estado: 'ACEPTADA' }),
        pagos: [pagoPropioEa2('x1', '2026-08', { pago_id: 'p1' })],
      });
      tomada = { ...tomada, estado: 'ACEPTADA', contrato_id: 'c1', resuelta_en: HOY };
      servidor.cuando('GET /inquilino/contratos', RUTAS_DE_EJEMPLO['GET /inquilino/contratos']);
      return { ...detalle(), estado: 'ACEPTADA', propuesta: null };
    })
    .cuando('POST /invitaciones-arriendo/abrir', {
      id: 'i1',
      inquilino: 'Camila',
      lugar: 'Mi apartamento',
      vence_en: '2026-10-15T15:00:00.000Z',
      pagos: [pago('x1', '2026-08')],
      fotos: null,
      danos: null,
      para_llenar: {
        lugar_nombre: 'Mi apartamento',
        inquilino_nombre: 'Camila Torres',
        canon_centavos: 95_000_000,
        dia_pago: 5,
        cuentas_desde: '2026-08-01',
      },
    })
    .cuando('POST /invitaciones-arriendo/i1/tomar', () => {
      cambiar({ invitacion: invitacionEa2({ estado: 'TOMADA', tomada_en: HOY }) });
      tomada = {
        id: 'i1',
        estado: 'TOMADA',
        lugar: 'Mi apartamento',
        tomada_en: HOY,
        resuelta_en: null,
        contrato_id: null,
      };
      return tomada;
    })
    .cuando('GET /invitaciones-arriendo', () => (tomada ? [tomada] : []));

  let raiz = await abrir('/mi-panel');
  await tocar(raiz, 'puerta-invitar');
  raiz = await seguir();
  await dosToques(raiz, 'crear-invitacion');
  expect(servidor.hechas('POST /inquilino/mi-arriendo/r1/invitaciones')).toHaveLength(1);

  raiz = await abrir('/invitacion');
  await escribirEn(raiz, 'El enlace o el código', `https://rentcheck.test/i/${CODIGO}`);
  await tocar(raiz, 'abrir-invitacion');
  await marcar(raiz, 'recibi-x1');
  await tocar(raiz, 'seguir-invitacion');
  await espera();
  if (nodo(raiz, 'lugar-NUEVO', 'onPress')) await tocar(raiz, 'lugar-NUEVO');
  await escribirEn(raiz, 'Dirección', 'Calle 45 # 12-30');
  await escribirEn(raiz, 'Ciudad', 'Bogotá');
  await tocar(raiz, 'tipo-APARTAMENTO');
  await escribirEn(raiz, 'Celular', '3205550144');
  await tocar(raiz, 'seguir-existente');
  const palabra = raiz.root.findAll((n) => n.props.titulo === 'De palabra' && n.props.onElegir)[0];
  await act(async () => palabra.props.onElegir());
  await tocar(raiz, 'seguir-existente');
  await tocar(raiz, 'seguir-existente');
  await dosToques(raiz, 'enviar-invitacion');
  expect(cuerpos('POST /invitaciones-arriendo/i1/tomar')).toMatchObject([
    { pagos_recibidos: ['x1'] },
  ]);
  // Todavía no hay contrato: falta que diga que sí es.
  raiz = await abrir('/invitaciones');
  expect(textos(raiz)).not.toContain('Ver el contrato');

  raiz = await abrir('/mi-panel');
  await tocar(raiz, 'invitacion-tomada');
  raiz = await seguir();
  expect(textos(raiz)).toContain('¿Elvira Mendoza es quien te arrienda?');
  await aceptar(raiz);
  expect(cuerpos('POST /inquilino/mi-arriendo/r1/invitaciones/i1/respuesta')).toEqual([
    { respuesta: 'ES_QUIEN_ME_ARRIENDA', huella: 'h1' },
  ]);

  // Ya hay contrato: manda en Inicio, y lo propio queda para mirar.
  servidor.cuando('GET /inquilino/contratos/c1/estado-cuenta', cuentaEa2());
  raiz = await abrir('/mi-panel');
  expect(raiz.root.findAll((n) => n.props.testID === 'inicio-propio')).toHaveLength(0);
  raiz = await abrir({ pathname: '/mi-arriendo/[id]', params: { id: 'r1' } });
  expect(textos(raiz)).toContain('Ya es un contrato. Esto queda para mirar');
  expect(nodo(raiz, 'anotar-que-pague', 'onPress')).toBeUndefined();
  await tocar(raiz, 'ver-contrato');
  expect(navegacion.push).toHaveBeenLastCalledWith({
    pathname: '/mi-contrato/[id]',
    params: { id: 'c1' },
  });
  // El código solo vivió en la memoria.
  expect([...mockLlavero.values()].join()).not.toContain(CODIGO);
});
