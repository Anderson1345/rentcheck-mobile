// EA2 B8: quien arrienda abre la invitación, marca qué recibió, completa los datos y espera el sí.
import * as Clipboard from 'expo-clipboard';
import { Alert, BackHandler } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import YaVive from '../../app/(arrendador)/contrato/ya-vive';
import Invitacion from '../../app/(arrendador)/invitacion';
import Invitaciones from '../../app/(arrendador)/invitaciones';
import type { InvitacionAbierta } from '../api/invitaciones';
import { codigoDeInvitacion } from '../invitacion/reglas';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { fallo } from '../pruebas/datosEa2';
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
jest.mock('expo-clipboard', () => ({ getStringAsync: jest.fn(), setStringAsync: jest.fn() }));
const mockGuardado = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockGuardado.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockGuardado.set(k, v),
  deleteItemAsync: async (k: string) => void mockGuardado.delete(k),
}));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, nodo, espera } = caminos({
  '/contrato/ya-vive': ['arrendador', YaVive],
  '/invitacion': ['arrendador', Invitacion],
  '/invitaciones': ['arrendador', Invitaciones],
});

const CODIGO = 'aB3_xYz-90';
const ENLACE = `https://rentcheck.test/i/${CODIGO}`;
const ABRIR = 'POST /invitaciones-arriendo/abrir';
const TOMAR = 'POST /invitaciones-arriendo/i1/tomar';
const pago = (id: string, mes: string) => ({
  id,
  mes,
  valor_centavos: 95_000_000,
  fecha: `${mes}-05`,
  medio: 'EFECTIVO' as const,
  desde_el_enlace: null,
});
const abierta = (extra: Partial<InvitacionAbierta> = {}): InvitacionAbierta => ({
  id: 'i1',
  inquilino: 'Camila',
  lugar: 'Mi apartamento',
  vence_en: '2026-10-15T15:00:00.000Z',
  pagos: [pago('x2', '2026-09'), pago('x1', '2026-08')],
  fotos: null,
  danos: null,
  para_llenar: {
    lugar_nombre: 'Mi apartamento',
    inquilino_nombre: 'Camila Torres',
    canon_centavos: 95_000_000,
    dia_pago: 5,
    cuentas_desde: '2026-08-01',
  },
  ...extra,
});
const cuerpos = (ruta: string) => servidor.hechas(ruta).map((l) => l.cuerpo);
const elegir = (raiz: ReactTestRenderer, testID: string) =>
  act(async () => {
    const n = raiz.root.findAll(
      (x) => x.props.testID === testID && (x.props.onCambiar || x.props.onPress),
    )[0];
    if (n.props.onCambiar) n.props.onCambiar(!n.props.valor);
    else n.props.onPress();
  });

/** Hasta «Revisa los datos», con un solo pago marcado. */
async function hastaRevisar(): Promise<ReactTestRenderer> {
  const raiz = await abrir('/invitacion');
  await escribirEn(raiz, 'El enlace o el código', `Hola, ¿los puedes mirar? ${ENLACE}`);
  await tocar(raiz, 'abrir-invitacion');
  await elegir(raiz, 'recibi-x2');
  await tocar(raiz, 'seguir-invitacion');
  await espera();
  if (nodo(raiz, 'lugar-NUEVO', 'onPress')) await elegir(raiz, 'lugar-NUEVO');
  await escribirEn(raiz, 'Dirección', 'Calle 45 # 12-30');
  await escribirEn(raiz, 'Ciudad', 'Bogotá');
  await tocar(raiz, 'tipo-APARTAMENTO');
  await escribirEn(raiz, 'Celular', '3205550144');
  await tocar(raiz, 'seguir-existente');
  const acuerdo = raiz.root.findAll((n) => n.props.titulo === 'De palabra' && n.props.onElegir)[0];
  await act(async () => acuerdo.props.onElegir());
  await tocar(raiz, 'seguir-existente');
  await tocar(raiz, 'seguir-existente');
  return raiz;
}

beforeEach(() => {
  fijarReloj();
  mockGuardado.clear();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO))
    servidor.cuando(ruta, respuesta);
  servidor
    .cuando(ABRIR, abierta())
    .cuando(TOMAR, {
      id: 'i1',
      estado: 'TOMADA',
      lugar: 'Mi apartamento',
      tomada_en: '2026-10-02T15:00:00.000Z',
      resuelta_en: null,
      contrato_id: null,
    });
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

it('saca el código del enlace, de un mensaje o del código solo', () => {
  expect(codigoDeInvitacion(ENLACE)).toBe(CODIGO);
  expect(codigoDeInvitacion(`Hola. ¿Los puedes mirar? ${ENLACE}?x=1`)).toBe(CODIGO);
  expect(codigoDeInvitacion(`  ${CODIGO}\n`)).toBe(CODIGO);
  expect(codigoDeInvitacion('hola, no sé qué es')).toBeNull();
  expect(codigoDeInvitacion('')).toBeNull();
});

it('desde «Nuevo contrato» se llega; se puede pegar y un código que no abre lo dice', async () => {
  let raiz = await abrir('/contrato/ya-vive');
  await tocar(raiz, 'tengo-invitacion');
  expect(navegacion.push).toHaveBeenCalledWith('/invitacion');
  (Clipboard.getStringAsync as jest.Mock).mockResolvedValue(ENLACE);
  servidor.cuando(ABRIR, fallo('INVITACION_NO_DISPONIBLE', undefined, 404));
  raiz = await abrir('/invitacion');
  await tocar(raiz, 'abrir-invitacion');
  expect(cuerpos(ABRIR)).toEqual([]);
  await tocar(raiz, 'pegar');
  await tocar(raiz, 'abrir-invitacion');
  expect(cuerpos(ABRIR)).toEqual([{ codigo: CODIGO }]);
  expect(textos(raiz)).toContain('Esa invitación no abre');
});

it('mira lo compartido, marca lo que recibió, completa y revisa; se envía una vez y no se crea nada', async () => {
  const raiz = await hastaRevisar();
  const texto = textos(raiz);
  expect(texto).toContain('Mi apartamento, Calle 45 # 12-30, Bogotá');
  expect(texto).toContain('Camila Torres, 3205550144');
  expect(texto).toContain('$950.000, el día 5');
  expect(texto).toContain('Pagos que recibiste | 1 de 2');
  expect(texto).toContain('Todavía no se crea nada');
  await act(async () => {
    const boton = nodo(raiz, 'enviar-invitacion', 'onPress');
    boton.props.onPress();
    boton.props.onPress();
  });
  expect(cuerpos(TOMAR)).toEqual([
    {
      lugar_nuevo: {
        nombre: 'Mi apartamento',
        direccion: 'Calle 45 # 12-30',
        ciudad: 'Bogotá',
        tipo: 'APARTAMENTO',
      },
      inquilino_nuevo: { nombre: 'Camila Torres', telefono: '3205550144' },
      canon_centavos: 95_000_000,
      dia_pago: 5,
      fecha_inicio: '2026-08-01',
      acuerdo: 'DE_PALABRA',
      cuentas_desde: '2026-08-01',
      codigo: CODIGO,
      pagos_recibidos: ['x2'],
    },
  ]);
  await espera();
  expect(textos(raiz)).toContain('Falta que Camila diga que sí');
  // Se puede corregir mientras no respondan, y vuelve a enviarse sobre la misma.
  await tocar(raiz, 'corregir-enviada');
  await tocar(raiz, 'enviar-invitacion');
  expect(cuerpos(TOMAR)).toHaveLength(2);
  // El código no queda en rutas ni en el teléfono.
  const rutas = JSON.stringify([
    navegacion.push.mock.calls,
    navegacion.replace.mock.calls,
    navegacion.dismissTo.mock.calls,
  ]);
  expect(rutas).not.toContain(CODIGO);
  expect([...mockGuardado.values()].join()).not.toContain(CODIGO);
});

it('un pago marcado que queda por fuera de las cuentas se dice antes de seguir', async () => {
  const raiz = await hastaRevisar();
  await tocar(raiz, 'corregir-datos');
  await tocar(raiz, 'seguir-existente');
  await tocar(raiz, 'seguir-existente');
  const entrante = raiz.root.findAll(
    (n) => n.props.testID === 'desde-ENTRANTE' && n.props.onElegir,
  )[0];
  await act(async () => entrante.props.onElegir());
  await pulsar(raiz, 'Revisar los datos');
  expect(textos(raiz)).toContain('Marcaste el pago de septiembre');
  expect(cuerpos(TOMAR)).toEqual([]);
});

it('lo que el servidor no acepta lleva al paso donde se arregla, con su mensaje', async () => {
  servidor.cuando(TOMAR, fallo('YA_TIENE_CONTRATO'));
  const raiz = await hastaRevisar();
  await tocar(raiz, 'enviar-invitacion');
  await espera();
  expect(textos(raiz)).toContain('1 de 3');
  expect(textos(raiz)).toContain('Ese lugar ya tiene un contrato en esas fechas');
});

it('la lista dice qué le respondieron y lleva al contrato', async () => {
  const una = (id: string, estado: string, extra = {}) => ({
    id,
    estado,
    lugar: `Lugar ${id}`,
    tomada_en: '2026-10-01T15:00:00.000Z',
    resuelta_en: null,
    contrato_id: null,
    ...extra,
  });
  servidor.cuando('GET /invitaciones-arriendo', [
    una('a', 'TOMADA'),
    una('b', 'ACEPTADA', { contrato_id: 'c1', resuelta_en: '2026-10-02T15:00:00.000Z' }),
    una('c', 'NO_ES'),
  ]);
  const raiz = await abrir('/invitaciones');
  const texto = textos(raiz);
  expect(texto).toContain('Falta que responda');
  expect(texto).toContain('Dijo que sí el 2 de octubre de 2026');
  expect(texto).toContain('Dijo que no eres quien le arrienda');
  await tocar(raiz, 'tomada-b');
  expect(navegacion.push).toHaveBeenCalledWith({
    pathname: '/contrato/[id]',
    params: { id: 'c1' },
  });
});

describe('segunda vuelta (B10)', () => {
  const atrasDelTelefono = async (oyentes: jest.SpyInstance): Promise<boolean> => {
    // Como el teléfono: pregunta del último en suscribirse al primero, solo a los que siguen.
    const vivos = oyentes.mock.calls
      .map(([, f], i) => ({ f, quitar: oyentes.mock.results[i].value.remove as jest.Mock }))
      .filter((x) => x.quitar.mock.calls.length === 0)
      .reverse();
    let atendido = false;
    await act(async () => {
      atendido = vivos.some((x) => x.f() === true);
    });
    await espera();
    return atendido;
  };
  let oyentes: jest.SpyInstance;
  beforeEach(() => {
    oyentes = jest
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation(() => ({ remove: jest.fn() }));
  });
  afterEach(() => jest.restoreAllMocks());

  it('las cuentas siguen desde el primer mes que anotó, aunque se corrija desde cuándo vive ahí', async () => {
    const raiz = await hastaRevisar();
    await tocar(raiz, 'corregir-datos');
    await tocar(raiz, 'seguir-existente');
    const inicio = raiz.root.findAll(
      (n) => n.props.etiqueta === 'Vive ahí desde' && n.props.onCambio,
    )[0];
    if (inicio) await act(async () => inicio.props.onCambio('2023-03-10'));
    else {
      await tocar(raiz, 'puesta-inicio');
      const campo = raiz.root.findAll(
        (n) => n.props.etiqueta === 'Vive ahí desde' && n.props.onCambio,
      )[0];
      await act(async () => campo.props.onCambio('2023-03-10'));
    }
    await tocar(raiz, 'seguir-existente');
    expect(textos(raiz)).toContain('Desde agosto de 2026');
    await tocar(raiz, 'seguir-existente');
    await tocar(raiz, 'enviar-invitacion');
    expect(cuerpos(TOMAR)).toMatchObject([
      { fecha_inicio: '2023-03-10', cuentas_desde: '2026-08-01' },
    ]);
  });

  it('volver a los pagos y seguir no borra lo escrito', async () => {
    const raiz = await hastaRevisar();
    await tocar(raiz, 'corregir-datos');
    await escribirEn(raiz, 'Ciudad', 'Soacha');
    await act(async () => {
      raiz.root.findAll((n) => n.props.onVolver && n.props.titulo)[0].props.onVolver();
    });
    expect(textos(raiz)).toContain('¿Cuáles de estos pagos recibiste?');
    await tocar(raiz, 'seguir-invitacion');
    await espera();
    const ciudad = raiz.root.findAll((n) => n.props.etiqueta === 'Ciudad' && n.props.onCambio)[0];
    expect(ciudad.props.valor).toBe('Soacha');
  });

  it('el atrás del teléfono va un momento atrás; solo al dejarlo todo pregunta', async () => {
    const preguntar = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const raiz = await hastaRevisar();
    expect(await atrasDelTelefono(oyentes)).toBe(true);
    expect(textos(raiz)).toContain('3 de 3');
    for (const esperado of ['2 de 3', '1 de 3', '¿Cuáles de estos pagos recibiste?']) {
      expect(await atrasDelTelefono(oyentes)).toBe(true);
      expect(textos(raiz)).toContain(esperado);
    }
    expect(preguntar).not.toHaveBeenCalled();
    expect(await atrasDelTelefono(oyentes)).toBe(true);
    expect(preguntar).toHaveBeenCalledTimes(1);
    expect(textos(raiz)).toContain('¿Cuáles de estos pagos recibiste?');
  });

  it('dos pagos completos del mismo mes: vuelve a los pagos y dice qué quitar', async () => {
    servidor.cuando(TOMAR, fallo('PERIODO_YA_PAGADO'));
    const raiz = await hastaRevisar();
    await tocar(raiz, 'enviar-invitacion');
    await espera();
    expect(textos(raiz)).toContain('¿Cuáles de estos pagos recibiste?');
    expect(textos(raiz)).toContain('Marcaste dos pagos completos del mismo mes. Deja solo uno.');
  });

  it('un medio que la app no conoce se ve como «otro medio», sin caerse', async () => {
    servidor.cuando(
      ABRIR,
      abierta({ pagos: [{ ...pago('x9', '2026-09'), medio: 'CRIPTO' as never }] }),
    );
    const raiz = await abrir('/invitacion');
    await escribirEn(raiz, 'El enlace o el código', ENLACE);
    await tocar(raiz, 'abrir-invitacion');
    expect(textos(raiz)).toContain('El 5 de septiembre de 2026, otro medio');
  });
});
