// EA3 P5: del anuncio al contrato. El borrador que sale de una conversación, crearlo y aceptarlo, caso por caso. El recorrido
// entero con dos cuentas está en pruebas-servidor/portal/contrato.servidor.tsx.
import { act } from 'react-test-renderer';

import CasiLleno from '../../app/(arrendador)/interesado/[id]/contrato';
import Nuevo from '../../app/(arrendador)/contrato/nuevo';
import Aceptar from '../../app/(inquilino)/charla/[id]/contrato';
import type { ContratoLleno, ContratoPorAceptar, DetalleArrienda, DetalleBusca } from '../api/conversaciones';
import { CLAVE_BORRADOR, leerBorrador, origenDe } from '../contratos/borrador';
import { borradorDeConversacion, completarDeConversacion, loQueFalta } from '../contratos/borradorConversacion';
import { construirCuerpo } from '../contratos/cuerpo';
import { borradorInicial } from '../contratos/esquemas';
import { leerEnEspera, olvidarCharlas } from '../conversacion/memoria';
import { LoQueSigue } from '../componentes/v6/inquilino/LoQueSigue';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { fallo } from '../pruebas/datosEa2';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { navegacion } from '../pruebas/navegacion';
import { campoDe, escribirEn, pulsar } from '../pruebas/pantallas';
import { fijarReloj, HOY_PRUEBAS, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';

const mockLlavero = new Map<string, string>();
const mockCompartir = jest.fn();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockLlavero.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockLlavero.set(k, v),
  deleteItemAsync: async (k: string) => void mockLlavero.delete(k),
}));
jest.mock('expo-router', () => ({
  ...jest.requireActual('../pruebas/navegacion').routerFalso,
  usePreventRemove: () => () => undefined,
}));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock('../utilidades/documentos', () => ({
  ...jest.requireActual('../utilidades/documentos'),
  descargarYCompartir: (...a: unknown[]) => mockCompartir(...a),
}));
jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);
jest.mock('@react-native-community/datetimepicker', () => ({ __esModule: true, default: () => null }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(30_000);

const LUGAR = inmuebleEjemplo({ id: 'i9', unidades: [unidadEjemplo({ id: 'u9', nombre: 'Apto 401', canon_base_centavos: 120_000_000 })] });
const lleno = (extra: Partial<ContratoLleno['contrato']> = {}, faltan: ContratoLleno['faltan'] = ['nombre_completo', 'cedula', 'telefono', 'dia_pago', 'forma_pago', 'datos_recaudo', 'fecha_inicio', 'fecha_fin']): ContratoLleno => ({
  contrato: {
    conversacion_id: 'v1',
    unidad_id: 'u9',
    tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
    canon_centavos: 120_000_000,
    inquilino_nuevo: { nombre: 'Marta', telefono: null },
    ...extra,
  },
  faltan,
});
const COMUN = {
  id: 'v1', estado: 'ABIERTA', motivo_cierre: null, cerrada_en: null, creado_en: '2026-10-01T10:00:00Z', ultimo_mensaje: null, sin_leer: 0,
  contrato: null, la_bloqueaste: false, compartiste_whatsapp: false, whatsapp: null, visita: null, mensajes: [], siguiente_cursor: null,
  hay_mas_nuevos: false, aviso_no_pagues: false,
} as const;
const deArrienda = {
  ...COMUN,
  toca: 'RESPONDER',
  anuncio: { id: 'n1', codigo: 'ABCD2345', titulo: 'El de la terraza', unidad_id: 'u9', unidad: 'Apto 401' },
  quien_busca: { nombre: 'Marta', personas: 1, mascota: 'GATO', codeudor: 'SI', mudanza_desde: '2026-11-01' },
} as unknown as DetalleArrienda;
const deBusca = {
  ...COMUN,
  toca: 'ACEPTAR_CONTRATO',
  contrato: { id: 'c9', aceptado_en: null },
  anuncio: {
    codigo: 'ABCD2345', estado: 'YA_SE_ARRENDO', aviso: null, titulo: 'El de la terraza', tipo: 'APARTAMENTO', ciudad: 'Bogotá',
    localidad: 'Suba', barrio: 'Niza', foto_url: null, total_centavos: null, arrienda: 'Rodrigo',
  },
  presentacion: { personas: 1, mascota: 'GATO', codeudor: 'SI', mudanza_desde: '2026-11-01' },
} as unknown as DetalleBusca;
const porAceptar = (extra: Partial<ContratoPorAceptar> = {}): ContratoPorAceptar => ({
  id: 'c9',
  estado: 'PROGRAMADO',
  aceptado_en: null,
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  canon_centavos: 120_000_000,
  deposito_centavos: null,
  dia_pago: 5,
  fecha_inicio: '2026-11-01',
  fecha_fin: '2027-10-31',
  documento: { version: 1, generado_en: '2026-10-02T10:00:00Z', url_firmada: 'https://papeles.test/1.pdf' },
  ...extra,
});

const { abrir, tocar, textos, cerrar, nodo } = caminos({
  '/interesado/[id]/contrato': ['arrendador', CasiLleno],
  '/contrato/nuevo': ['arrendador', Nuevo],
  '/charla/[id]/contrato': ['inquilino', Aceptar],
  '/programado': [
    'inquilino',
    () => <LoQueSigue contratoId="c9" programado={{ contratoFinalizado: false, programado: true, estado: 'PROGRAMADO', fecha_inicio: '2026-11-01', fecha_fin: '2027-10-31' }} />,
  ],
});
type Raiz = Awaited<ReturnType<typeof abrir>>;
const casilla = (raiz: Raiz, testID: string) => raiz.root.findAll((n) => n.props.testID === testID && n.props.accessibilityRole === 'checkbox')[0];

beforeEach(() => {
  fijarReloj();
  mockLlavero.clear();
  mockCompartir.mockReset().mockResolvedValue(undefined);
  olvidarCharlas();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
  servidor.cuando('GET /auth/capacidades', { verificacion_correo: false, recuperacion_contrasena: false, portal: { activo: true } });
  servidor.cuando('GET /inmuebles', [LUGAR]);
  servidor.cuando('GET /contratos', []);
  servidor.cuando('GET /inquilinos', []);
  servidor.cuando('GET /conversaciones/v1', deArrienda);
  servidor.cuando('GET /conversaciones/v1/contrato-lleno', lleno());
  servidor.cuando('GET /inquilino/conversaciones/v1', deBusca);
  servidor.cuando('GET /inquilino/conversaciones/v1/contrato', porAceptar());
  servidor.cuando('GET /unidades/u9/tope-canon', fallo('NO_ENCONTRADO', undefined, 404));
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('el borrador que sale de una conversación', () => {
  const hoy = HOY_PRUEBAS;
  it('trae lo que se sabe, propone el día en que se quiere mudar y abre en la persona', () => {
    const b = borradorDeConversacion(lleno(), { mudanza: '2026-11-01', hoy });
    expect(b.deConversacion).toEqual({ id: 'v1', nombre: 'Marta' });
    const { datos, destino } = completarDeConversacion(b.datos, [LUGAR], {}, hoy);
    expect(datos).toMatchObject({ unidadId: 'u9', inmuebleId: 'i9', nombre: 'Marta', telefono: '', canonCentavos: 120_000_000, fechaInicio: '2026-11-01', fechaFin: '2027-10-31' });
    expect(destino).toBe(1);
  });

  it('no empieza antes de que el lugar se desocupe, ni en un día que ya pasó', () => {
    const ocupacion = { u9: { contratos: [], fechaInicioSugerida: '2026-12-16' } };
    const de = (mudanza: string | null, o = {}) => completarDeConversacion(borradorDeConversacion(lleno(), { mudanza, hoy }).datos, [LUGAR], o, hoy).datos;
    expect(de('2026-11-01', ocupacion)).toMatchObject({ fechaInicio: '2026-12-16', fechaFin: '2027-12-15' });
    expect(de('2027-01-10', ocupacion).fechaInicio).toBe('2027-01-10');
    expect(de('2026-09-01').fechaInicio).toBe(hoy);
    expect(de(null).fechaInicio).toBe(hoy);
  });

  it('lo que falta se dice una sola vez, y un campo que esta versión no conozca no rompe nada', () => {
    expect(loQueFalta(['cedula', 'forma_pago', 'datos_recaudo'])).toEqual(['Su cédula', 'Cómo te va a pagar', 'El respaldo y las reglas, si quieres']);
    expect(loQueFalta(['otra_cosa' as never])[0]).toBe('Un dato del contrato');
  });

  it('la conversación va en el cuerpo solo si la hay: el servidor de hoy no la conoce', () => {
    const datos = { ...borradorInicial(hoy), unidadId: 'u9', plantilla: 'VIVIENDA_URBANA_LEY_820' as const, canonCentavos: 1, diaPago: '5' };
    expect(construirCuerpo(datos)).not.toHaveProperty('conversacion_id');
    expect(construirCuerpo(datos, 'v1').conversacion_id).toBe('v1');
  });
});

/** Lo que falta, lleno a mano, hasta «Así queda el contrato». */
async function llenarTodo(raiz: Raiz) {
  await escribirEn(raiz, 'Nombre completo', 'Marta Ruiz');
  await escribirEn(raiz, 'Cédula', '1020304050');
  await escribirEn(raiz, 'Celular', '3001234567');
  await pulsar(raiz, 'Siguiente');
  await pulsar(raiz, 'Siguiente');
  const marcar = (que: string) =>
    act(async () =>
      raiz.root
        .findAll((n) => n.props.accessibilityRole === 'radio' && typeof n.props.onPress === 'function')
        .find((n) => n.props.accessibilityLabel === que || n.findAll((h) => h.props.children === que).length > 0)
        ?.props.onPress(),
    );
  await marcar('5');
  await pulsar(raiz, 'Siguiente');
  await marcar('Transferencia');
  await escribirEn(raiz, 'Banco, tipo y número, o llave', 'Bancolombia ahorros 000');
  for (const paso of ['Siguiente', 'Siguiente', 'Ver el contrato completo']) await pulsar(raiz, paso);
}
const nuevo = { pathname: '/contrato/nuevo', params: { conversacion: 'v1' } };

describe('crearlo', () => {
  it('pide confirmar que es la misma persona, y si cambia a quién le arrienda lo pregunta otra vez', async () => {
    servidor.cuando('POST /contratos', { id: 'c9' });
    const raiz = await abrir(nuevo);
    expect(textos(raiz)).toContain('Paso 2 de 8');
    await llenarTodo(raiz);
    await pulsar(raiz, 'Crear contrato');
    expect(textos(raiz)).toContain('Falta que confirmes que es Marta.');
    expect(servidor.hechas('POST /contratos')).toHaveLength(0);
    await tocar(raiz, 'es-la-misma');
    expect(casilla(raiz, 'es-la-misma').props.accessibilityState.checked).toBe(true);
    // Cambia el nombre: ya no es lo que confirmó.
    await act(async () => raiz.root.findAll((n) => n.props.accessibilityLabel === 'Cambiar arrendatario')[0].props.onPress());
    await escribirEn(raiz, 'Nombre completo', 'Otra Persona');
    await pulsar(raiz, 'Guardar');
    expect(casilla(raiz, 'es-la-misma').props.accessibilityState.checked).toBe(false);
    await tocar(raiz, 'es-la-misma');
    await pulsar(raiz, 'Crear contrato');
    expect(servidor.hechas('POST /contratos')[0].cuerpo).toMatchObject({ conversacion_id: 'v1', unidad_id: 'u9' });
    expect(navegacion.replace).toHaveBeenLastCalledWith({ pathname: '/contrato/[id]/creado', params: { id: 'c9', conversacion: 'v1' } });
  });

  it('si la conversación se cerró mientras tanto, se puede crear igual, con su código', async () => {
    let veces = 0;
    servidor.cuando('POST /contratos', () => ((veces += 1) === 1 ? fallo('NO_PUEDES_ESCRIBIR') : { id: 'c9' }));
    const raiz = await abrir(nuevo);
    await llenarTodo(raiz);
    await tocar(raiz, 'es-la-misma');
    await pulsar(raiz, 'Crear contrato');
    expect(textos(raiz)).toContain('La conversación se cerró.');
    await pulsar(raiz, 'Crear contrato');
    expect(servidor.hechas('POST /contratos')[1].cuerpo).not.toHaveProperty('conversacion_id');
    expect(navegacion.replace).toHaveBeenLastCalledWith({ pathname: '/contrato/[id]/creado', params: { id: 'c9' } });
  });

  it('si de la conversación ya salió uno, abre ese', async () => {
    servidor.cuando('GET /conversaciones/v1/contrato-lleno', fallo('CONVERSACION_CON_CONTRATO', { contrato_id: 'c7' }));
    const raiz = await abrir(nuevo);
    expect(JSON.stringify(raiz.toJSON()) + JSON.stringify(navegacion.replace.mock.calls)).toContain('c7');
  });

  it('a medias se guarda con su conversación, y al volver sigue donde iba', async () => {
    const raiz = await abrir(nuevo);
    await escribirEn(raiz, 'Nombre completo', 'Marta Ruiz');
    await pulsar(raiz, 'Guardar y seguir después');
    await pulsar(raiz, 'Guardar y salir');
    const guardado = await leerBorrador('arrendador');
    expect(guardado).toMatchObject({ paso: 1, datos: { nombre: 'Marta Ruiz' }, deConversacion: { id: 'v1', nombre: 'Marta' } });
    expect(origenDe(guardado)).toBe('conversacion:v1');
    const otra = await abrir({ pathname: '/interesado/[id]/contrato', params: { id: 'v1' } });
    expect(textos(otra)).toContain('El contrato de Marta quedó a medias');
    await pulsar(otra, 'Seguir donde iba');
    const sigue = await abrir(navegacion.push.mock.lastCall?.[0]);
    expect(campoDe(sigue, 'Nombre completo')?.props.value).toBe('Marta Ruiz');
  });

  it('uno viejo, sin conversación, se sigue leyendo', async () => {
    mockLlavero.set(CLAVE_BORRADOR, JSON.stringify({ version: 2, arrendadorId: 'a1', paso: 1, datos: borradorInicial(HOY_PRUEBAS), canonEditado: false, inicioManual: false }));
    const viejo = await leerBorrador('a1');
    expect(viejo?.paso).toBe(1);
    expect(origenDe(viejo)).toBeUndefined();
  });
});

describe('aceptarlo', () => {
  const ruta = { pathname: '/charla/[id]/contrato', params: { id: 'v1' } };
  const CEDULA = 'Escribe tu cédula para confirmar que eres tú';
  const ACEPTAR = 'POST /inquilino/conversaciones/v1/aceptar-contrato';
  const bloqueado = (raiz: Raiz) => nodo(raiz, 'aceptar', 'onPress').props.deshabilitado;

  it('antes de leerlo no se puede, y la cédula va sin puntos con la versión que se leyó', async () => {
    servidor.cuando(ACEPTAR, porAceptar({ aceptado_en: '2026-10-02T17:00:00Z' }));
    const raiz = await abrir(ruta);
    expect(textos(raiz)).toContain('Rodrigo te hizo el contrato');
    expect([bloqueado(raiz), casilla(raiz, 'de-acuerdo').props.disabled]).toEqual([true, true]);
    await tocar(raiz, 'leerlo');
    expect(mockCompartir).toHaveBeenCalledWith('https://papeles.test/1.pdf', 'contrato-v1.pdf', expect.anything());
    await tocar(raiz, 'de-acuerdo');
    await escribirEn(raiz, CEDULA, '1.020.304.050');
    await tocar(raiz, 'aceptar');
    expect(servidor.hechas(ACEPTAR)[0].cuerpo).toEqual({ cedula: '1020304050', entiendo: true, documento_version: 1 });
    expect(navegacion.dismissTo).toHaveBeenLastCalledWith('/mi-panel');
    // La cédula no queda en el teléfono.
    expect([...mockLlavero.values()].join()).not.toContain('1020304050');
  });

  it('si no lo pudo abrir, no cuenta como leído; si el PDF no está, lo dice', async () => {
    mockCompartir.mockRejectedValueOnce(new (jest.requireActual('../utilidades/documentos').ErrorDescarga)());
    const raiz = await abrir(ruta);
    await tocar(raiz, 'leerlo');
    expect(textos(raiz)).toContain('No pudimos abrir el contrato.');
    expect(casilla(raiz, 'de-acuerdo').props.disabled).toBe(true);
    servidor.cuando('GET /inquilino/conversaciones/v1/contrato', porAceptar({ documento: null }));
    await tocar(raiz, 'leerlo');
    expect(textos(raiz)).toContain('se está preparando');
    expect(bloqueado(raiz)).toBe(true);
  });

  it('si lo corrigieron después de leerlo, hay que leerlo otra vez', async () => {
    servidor.cuando(ACEPTAR, fallo('CONTRATO_CAMBIO'));
    const raiz = await abrir(ruta);
    await tocar(raiz, 'leerlo');
    await tocar(raiz, 'de-acuerdo');
    await escribirEn(raiz, CEDULA, '1020304050');
    await tocar(raiz, 'aceptar');
    expect(textos(raiz)).toContain('El contrato cambió desde que lo viste.');
    expect([bloqueado(raiz), casilla(raiz, 'de-acuerdo').props.accessibilityState.checked]).toEqual([true, false]);
    expect(campoDe(raiz, CEDULA)?.props.value).toBe('1020304050');
  });

  it('una cédula que no es dice lo mismo que un código que no sirve, sin más', async () => {
    servidor.cuando(ACEPTAR, fallo('NO_ENCONTRADO', undefined, 404));
    const raiz = await abrir(ruta);
    await tocar(raiz, 'leerlo');
    await tocar(raiz, 'de-acuerdo');
    await escribirEn(raiz, CEDULA, '999');
    await tocar(raiz, 'aceptar');
    expect(servidor.hechas(ACEPTAR)).toHaveLength(0);
    await escribirEn(raiz, CEDULA, '99999999');
    await tocar(raiz, 'aceptar');
    expect(textos(raiz)).toMatch(/código/i);
    expect(textos(raiz)).not.toMatch(/Rodrigo puso|no coincide/i);
  });

  it('«Hay algo mal» deja el mensaje empezado en el chat, sin borrar lo que hubiera', async () => {
    const raiz = await abrir(ruta);
    await pulsar(raiz, 'Hay algo mal');
    expect(leerEnEspera('inquilino', 'v1').escrito).toBe('Leí el contrato y hay algo por corregir: ');
    expect(navegacion.dismissTo).toHaveBeenLastCalledWith({ pathname: '/charla/[id]', params: { id: 'v1' } });
  });

  it('sin contrato por aceptar, lo dice y vuelve a la conversación', async () => {
    servidor.cuando('GET /inquilino/conversaciones/v1/contrato', fallo('SIN_CONTRATO', undefined, 404));
    const raiz = await abrir(ruta);
    expect(textos(raiz)).toContain('Ya no hay un contrato por aceptar');
  });
});

describe('el Inicio de un arriendo que no ha empezado', () => {
  it('dice lo que sigue, sin calcular la fecha del primer pago', async () => {
    servidor.cuando('GET /inquilino/contratos/c9', { contratoId: 'c9', dia_pago: 5, canon_centavos: 120_000_000 });
    const raiz = await abrir('/programado');
    expect(textos(raiz)).toBe(
      'Lo que sigue | Listo | Ya tienes tu contrato | 1 de noviembre | Recibes las llaves y ves las fotos | El 5 de cada mes | Pagas $1.200.000',
    );
  });

  it('sin portal queda como estaba y no pide nada más', async () => {
    servidor.cuando('GET /auth/capacidades', { verificacion_correo: false, recuperacion_contrasena: false });
    const raiz = await abrir('/programado');
    expect(textos(raiz)).toBe('');
    expect(servidor.hechas('GET /inquilino/contratos/c9')).toHaveLength(0);
  });
});
