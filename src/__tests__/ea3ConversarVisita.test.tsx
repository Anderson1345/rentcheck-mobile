// EA3 P3: preguntar, proponer y la visita contra el borde de mentira: la cuenta se pide al enviar y sale una sola vez, los
// horarios son de Bogotá con cualquier teléfono, y la dirección solo está mientras toca.
import DateTimePicker from '@react-native-community/datetimepicker';
import type { ComponentType } from 'react';
import { Linking } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import LayoutArrendador from '../../app/(arrendador)/_layout';
import LayoutInquilino from '../../app/(inquilino)/_layout';
import LayoutPortal from '../../app/(portal)/_layout';
import { borrarAlCerrarSesion } from '../cuenta/borrarLoGuardado';
import { CLAVE_CASILLAS } from '../conversacion/casillas';
import { leerEnEspera, olvidarCharlas } from '../conversacion/memoria';
import { leerPendiente, olvidarPendiente, ponerPendiente } from '../portal/pendiente';
import { ponerFiltros, reiniciarBusqueda } from '../portal/busqueda';
import { abrirApp, pasar } from '../pruebas/app';
import { borde, errorDelServidor } from '../pruebas/borde';
import { llenar } from '../pruebas/datosApp';
import { navegacion } from '../pruebas/navegacion';
import { campoDe, escribirEn, hayBoton, pulsar, textosDe } from '../pruebas/pantallas';
import type { RolSesion } from '../sesion/tipos';

const mockLlavero = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockLlavero.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockLlavero.set(k, v),
  deleteItemAsync: async (k: string) => void mockLlavero.delete(k),
}));
jest.mock('expo-router', () => jest.requireActual('../pruebas/app').routerConLayouts);
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(60_000);

// Viernes 2 de octubre de 2026, mediodía en Bogotá.
const AHORA = Date.parse('2026-10-02T17:00:00Z');
const en = (horas: number) => new Date(AHORA + horas * 3_600_000).toISOString();
const COMUN = {
  id: 'c1', estado: 'ABIERTA', motivo_cierre: null, cerrada_en: null, creado_en: '2026-10-01T15:00:00Z', ultimo_mensaje: null,
  sin_leer: 0, toca: 'ESPERAR', contrato: null, la_bloqueaste: false, compartiste_whatsapp: false, whatsapp: null, visita: null,
};
const PRESENTACION = { personas: 2, mascota: 'GATO', codeudor: 'SI', mudanza_desde: '2026-11-01' };
const ANUNCIO_BUSCA = {
  codigo: 'K7M2QX9A', estado: 'VISIBLE', aviso: null, titulo: 'Apartaestudio', tipo: 'APARTAMENTO', ciudad: 'Bogotá',
  localidad: null, barrio: null, foto_url: null, total_centavos: 1, arrienda: 'Rodrigo',
};
const MENSAJES = { mensajes: [], siguiente_cursor: null, hay_mas_nuevos: false, aviso_no_pagues: false };
const deBusca = (datos: object = {}) => ({ ...COMUN, anuncio: ANUNCIO_BUSCA, presentacion: PRESENTACION, ...datos });
const deArrienda = (datos: object = {}) => ({
  ...COMUN,
  anuncio: { id: 'an1', codigo: 'K7M2QX9A', titulo: 'Apartaestudio', unidad_id: 'u1', unidad: 'Apto 301' },
  quien_busca: { nombre: 'Marta', ...PRESENTACION },
  ...datos,
});
/** El servidor responde cómo quedó y, desde ahí, lo mismo en cada refresco. */
const responder = (raiz: string, accion: string, cabeza: object) =>
  borde.cuando(`POST ${raiz}${accion}`, () => {
    borde.cuando(`GET ${raiz}?despues_de=m1`, { ...cabeza, ...MENSAJES });
    return cabeza;
  });
const visita = (estado: string, datos: object = {}) => ({ id: 'v1', estado, horarios: [en(48), en(72)], escogido: null, cancelada_por_ti: null, ...datos });
const LUGAR = { direccion: 'Carrera 15 # 85-32', ciudad: 'Bogotá', nombre: 'Apto 301', recibe: 'Eustaquio' };
const BUSCA = '/inquilino/conversaciones/c1';
const ARRIENDA = '/conversaciones/c1';

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(AHORA) });
  mockLlavero.clear();
  olvidarCharlas();
  olvidarPendiente();
  reiniciarBusqueda();
  borde.reiniciar();
  llenar(borde);
  borde.cuando('GET /auth/capacidades', { verificacion_correo: false, recuperacion_contrasena: false, portal: { activo: true } });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

async function abrir(archivo: string, { rol, params = { id: 'c1' } }: { rol?: RolSesion; params?: Record<string, string> } = {}) {
  const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/${archivo}`).default;
  const grupo = archivo.startsWith('(portal)') ? LayoutPortal : rol === 'arrendador' ? LayoutArrendador : LayoutInquilino;
  const app = await abrirApp({ rol, grupo, nombre: archivo, pantalla: <Pantalla />, params }, { despierto: true });
  await pasar(2);
  return app;
}
const dice = (raiz: ReactTestRenderer) => textosDe(raiz).filter(Boolean).join(' | ').replace(/\u00a0/g, ' ');
const nodo = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof (n.props.onPress ?? n.props.onElegir) === 'function')[0];
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  const cual = nodo(raiz, testID);
  if (!cual) throw new Error(`No está «${testID}» en: ${dice(raiz)}`);
  await act(async () => (cual.props.onPress ?? cual.props.onElegir)());
  await pasar(1);
};

describe('preguntar', () => {
  const PREGUNTAR = '(portal)/anuncio/[codigo]/preguntar';
  const RUTA = '/anuncio/K7M2QX9A/preguntar';
  const POST = 'POST /portal/anuncios/K7M2QX9A/preguntar';
  const params = { codigo: 'K7M2QX9A' };
  const anuncio = (datos: object = {}) => ({
    codigo: 'K7M2QX9A', titulo: 'Apartaestudio', descripcion: null, tipo: 'APARTAMENTO', ciudad: 'Bogotá', localidad: null, barrio: null,
    fotos: [], metros_cuadrados: 42, numero_habitaciones: 1, numero_banos: 1, piso: null, ascensor: null, acepta_mascotas: null,
    amoblado: null, parqueadero: null, administracion: null, servicios_incluidos: null, respaldo_pedido: null, libre_desde: '2026-11-15',
    al_mes: { total_centavos: 1, renglones: [] }, arrienda: 'Rodrigo', ...datos,
  });
  beforeEach(() => void borde.cuando('GET /portal/anuncios/K7M2QX9A', anuncio()));
  const contestar = async (raiz: ReactTestRenderer) => {
    for (const que of ['personas-2', 'mascota-GATO', 'codeudor-SI']) await tocar(raiz, que);
  };

  it('sin cuenta: lo que falta se dice, lo que se sabe va puesto y al enviar pide la cuenta con todo lo escrito', async () => {
    ponerFiltros('principal', { mascotas: true });
    const { raiz } = await abrir(PREGUNTAR, { params });
    expect(dice(raiz)).toContain('Preséntate a Rodrigo');
    expect(dice(raiz)).toContain('¿Qué mascota tienes?');
    expect(dice(raiz)).toContain('15 de noviembre de 2026');
    await pulsar(raiz, 'Enviar');
    expect(dice(raiz)).toContain('Di si tienes codeudor.');
    expect(leerPendiente()).toBeNull();
    await contestar(raiz);
    await tocar(raiz, 'personas-4');
    await pulsar(raiz, 'Más personas en ¿Cuántos son?');
    await tocar(raiz, 'personas-4');
    await pulsar(raiz, 'Enviar');
    expect(navegacion.push).toHaveBeenCalledWith('/registro-inquilino');
    expect(leerPendiente()).toMatchObject({ para: 'preguntar', ruta: RUTA, quien: 'Rodrigo', datos: { respuestas: { personas: 5, mascota: 'GATO' } } });
    expect(borde.hechas(POST)).toHaveLength(0);
  });

  it('al volver con cuenta sale una sola vez, con la misma clave al reintentar, y abre el chat en su lugar', async () => {
    const datos = { clave: 'clave-de-antes', respuestas: { personas: 2, mascota: 'NO', codeudor: 'SI', mudanza: '2026-11-15', mensaje: 'Hola' } };
    ponerPendiente({ para: 'preguntar', ruta: RUTA, datos });
    borde.cuando(POST, deBusca()).cuando('GET /portal/anuncios/K7M2QX9A', anuncio({ contigo: { guardado: false, conversacion_id: null } }));
    await abrir(PREGUNTAR, { rol: 'inquilino', params });
    expect(borde.hechas(POST)).toHaveLength(1);
    expect(borde.hechas(POST)[0]).toMatchObject({
      clave: 'clave-de-antes',
      cuerpo: { personas: 2, mascota: 'NO', codeudor: 'SI', mudanza_desde: '2026-11-15', mensaje: 'Hola' },
    });
    expect(navegacion.replace).toHaveBeenCalledWith({ pathname: '/charla/[id]', params: { id: 'c1' } });
    expect(leerPendiente()).toBeNull();
  });

  it('ya había preguntado: abre esa conversación con lo escrito en la caja', async () => {
    borde.cuando(POST, { __error: { statusCode: 409, codigo: 'YA_PREGUNTASTE', mensaje: 'x', detalles: { conversacion_id: 'c7', estado: 'ABIERTA' } } });
    const { raiz } = await abrir(PREGUNTAR, { rol: 'inquilino', params });
    await contestar(raiz);
    await escribirEn(raiz, 'Tu mensaje', '¿Sigue libre?');
    await pulsar(raiz, 'Enviar');
    await pasar(1);
    expect(navegacion.replace).toHaveBeenCalledWith({ pathname: '/charla/[id]', params: { id: 'c7' } });
    expect(leerEnEspera('inquilino', 'c7').escrito).toBe('¿Sigue libre?');
  });

  it('cada no lleva a donde se arregla', async () => {
    const { raiz } = await abrir(PREGUNTAR, { rol: 'inquilino', params });
    await contestar(raiz);
    const enviarCon = async (codigo: string, status: number) => {
      borde.cuando(POST, errorDelServidor(status, codigo));
      await pulsar(raiz, 'Enviar');
      await pasar(1);
    };
    await enviarCon('MAXIMO_DE_CONVERSACIONES', 429);
    await pulsar(raiz, 'Ver mis mensajes');
    expect(navegacion.push).toHaveBeenLastCalledWith('/mensajes');
    await enviarCon('LA_BLOQUEASTE', 409);
    await pulsar(raiz, 'Ver a quién bloqueaste');
    expect(navegacion.push).toHaveBeenLastCalledWith('/mis-bloqueados');
    await enviarCon('MAXIMO_DE_PREGUNTAS_HOY', 429);
    borde.cuando('POST /inquilino/guardados/K7M2QX9A', { codigo: 'K7M2QX9A', guardado: true }).cuando('GET /inquilino/guardados', []);
    await pulsar(raiz, 'Guardarlo para mañana');
    await pasar(1);
    expect(borde.hechas('POST /inquilino/guardados/K7M2QX9A')).toHaveLength(1);
    // Sin cambiar nada, todos los intentos llevan la misma clave.
    expect(new Set(borde.hechas(POST).map((p) => p.clave)).size).toBe(1);
    await enviarCon('NO_ENCONTRADO', 404);
    expect(dice(raiz)).toContain('Ya no está disponible');
  });
});

describe('proponer', () => {
  const PROPONER = '(arrendador)/interesado/[id]/proponer';
  const abrirProponer = async (datos: object = {}) => {
    borde.cuando(`GET ${ARRIENDA}`, { ...deArrienda(datos), ...MENSAJES, mensajes: [{ id: 'm1', mio: false, texto: 'Hola', borrado: false, creado_en: en(-20) }] });
    return (await abrir(PROPONER, { rol: 'arrendador' })).raiz;
  };

  it('otra fecha y hora: la hora que se toca es la de Bogotá, y no deja una que ya no se alcanza', async () => {
    borde.cuando(`POST ${ARRIENDA}/visitas`, deArrienda({ visita: visita('PROPUESTA', { recibe: 'x', con_otra_visita: [] }) }));
    const raiz = await abrirProponer();
    await tocar(raiz, 'poner-otro');
    const escoger = async (etiqueta: string, fecha: Date) => {
      await pulsar(raiz, etiqueta);
      await act(async () => raiz.root.findAllByType(DateTimePicker)[0].props.onChange({ type: 'set' }, fecha));
    };
    await escoger('Qué día', new Date(2026, 9, 2, 12));
    await escoger('A qué hora', new Date(2026, 0, 1, 12, 30));
    await tocar(raiz, 'agregar-horario');
    expect(dice(raiz)).toContain('por lo menos dentro de una hora');
    await escoger('Qué día', new Date(2026, 9, 8, 12));
    await escoger('A qué hora', new Date(2026, 0, 1, 19, 0));
    // Caben tres: se quita uno primero.
    await tocar(raiz, 'horario-2026-10-03T15:00:00.000Z');
    await tocar(raiz, 'agregar-horario');
    // Las 7 p. m. son las 00:00 UTC del otro día: se lee el día de Bogotá.
    expect(dice(raiz)).toContain('Jueves 8 de octubre | 7:00 p. m.');
    await escribirEn(raiz, '¿Quién recibe?', ' ');
    await pulsar(raiz, 'Enviar a Marta');
    expect(dice(raiz)).toContain('Escribe quién recibe a Marta.');
    await escribirEn(raiz, '¿Quién recibe?', 'Eustaquio');
    await pulsar(raiz, 'Enviar a Marta');
    await pasar(1);
    expect(borde.hechas(`POST ${ARRIENDA}/visitas`)[0].cuerpo).toEqual({
      horarios: ['2026-10-03T20:00:00.000Z', '2026-10-05T22:00:00.000Z', '2026-10-09T00:00:00.000Z'],
      recibe: 'Eustaquio',
    });
    expect(navegacion.dismissTo).toHaveBeenCalledWith({ pathname: '/interesado/[id]', params: { id: 'c1' } });
  });

  it('un horario que dejó de alcanzarse mientras miraba no se manda', async () => {
    const raiz = await abrirProponer({ visita: visita('PROPUESTA', { horarios: [en(1.2)], recibe: 'Yo', con_otra_visita: [] }) });
    expect(nodo(raiz, `horario-${en(1.2)}`).props.accessibilityState.checked).toBe(true);
    await pasar(20 * 60);
    await pulsar(raiz, 'Enviar a Marta');
    expect(dice(raiz)).toContain('Cambia este horario');
    expect(borde.hechas(`POST ${ARRIENDA}/visitas`)).toHaveLength(0);
  });

  it('cerrada: dice por qué y no deja proponer', async () => {
    const raiz = await abrirProponer({ estado: 'CERRADA', motivo_cierre: 'LA_CERRO_QUIEN_BUSCA' });
    expect(dice(raiz)).toContain('La cerró quien preguntó. Ya no se puede proponer una visita.');
    expect(hayBoton(raiz, 'Enviar a Marta')).toBe(false);
  });
});

describe('la visita', () => {
  const conM1 = (base: object) => ({ ...base, ...MENSAJES, mensajes: [{ id: 'm1', mio: true, texto: 'Hola', borrado: false, creado_en: en(-20) }] });
  const abrirBusca = async (v: object, datos: object = {}) => {
    borde.cuando(`GET ${BUSCA}`, conM1(deBusca({ visita: v, ...datos })));
    return abrir('(inquilino)/charla/[id]/visita', { rol: 'inquilino' });
  };
  const enMemoria = (cliente: { getQueryCache(): { getAll(): { state: { data: unknown } }[] } }) =>
    JSON.stringify(cliente.getQueryCache().getAll().map((q) => q.state.data));

  it('escoger: los que ya pasaron no se pueden, y la dirección llega al confirmar', async () => {
    responder(BUSCA, '/visitas/v1/escoger', deBusca({ visita: visita('CONFIRMADA', { escogido: en(48), lugar: LUGAR }) }));
    const { raiz } = await abrirBusca(visita('PROPUESTA', { horarios: [en(-1), en(48), en(72)], lugar: null }));
    expect(dice(raiz)).toContain('Ya pasó');
    expect(nodo(raiz, `horario-${en(-1)}`).props.deshabilitada ?? nodo(raiz, `horario-${en(-1)}`).props.disabled).toBe(true);
    await tocar(raiz, 'confirmar-visita');
    expect(dice(raiz)).toContain('Escoge uno de los horarios.');
    await tocar(raiz, `horario-${en(48)}`);
    await tocar(raiz, 'confirmar-visita');
    expect(borde.hechas(`POST ${BUSCA}/visitas/v1/escoger`)[0].cuerpo).toEqual({ horario: en(48) });
    expect(dice(raiz)).toContain('Vas el domingo 4');
    expect(dice(raiz)).toContain('Carrera 15 # 85-32');
    expect(dice(raiz)).toContain('No pagues antes de ver el lugar y firmar');
  });

  it('un horario que pasa mientras se mira deja de ofrecerse; si no queda ninguno, pide otros', async () => {
    responder(BUSCA, '/visitas/v1/ninguno-sirve', deBusca({ visita: visita('NINGUNO_SIRVE', { lugar: null }) }));
    const { raiz } = await abrirBusca(visita('PROPUESTA', { horarios: [en(0.1)], lugar: null }));
    expect(hayBoton(raiz, 'Confirmar la visita')).toBe(true);
    await pasar(7 * 60);
    expect(dice(raiz)).toContain('Esos horarios ya pasaron');
    expect(hayBoton(raiz, 'Confirmar la visita')).toBe(false);
    await tocar(raiz, 'ninguno-sirve');
    expect(borde.hechas(`POST ${BUSCA}/visitas/v1/ninguno-sirve`)).toHaveLength(1);
  });

  it('al cancelar se va la dirección de la pantalla y de la memoria; nunca estuvo en el teléfono ni en una ruta', async () => {
    const registros = [jest.spyOn(console, 'log'), jest.spyOn(console, 'warn'), jest.spyOn(console, 'error')];
    responder(BUSCA, '/visitas/v1/cancelar', deBusca({ visita: visita('CANCELADA', { escogido: en(48), cancelada_por_ti: true, lugar: null }) }));
    const { raiz, cliente } = await abrirBusca(visita('CONFIRMADA', { escogido: en(48), lugar: LUGAR }));
    expect(enMemoria(cliente)).toContain('Carrera 15');
    await tocar(raiz, 'cancelar-visita');
    await tocar(raiz, 'confirmar-cancelar');
    expect(dice(raiz)).toContain('Cancelaste la visita');
    expect(`${dice(raiz)}${enMemoria(cliente)}`).not.toContain('Carrera 15');
    expect([...mockLlavero.values()].join()).not.toContain('Carrera 15');
    expect(JSON.stringify(navegacion.push.mock.calls)).not.toContain('Carrera 15');
    expect(JSON.stringify(registros.map((r) => r.mock.calls))).not.toContain('Carrera 15');
  });

  it('VISITA_YA_CAMBIO: lo dice y muestra la de ahora', async () => {
    const { raiz } = await abrirBusca(visita('PROPUESTA', { horarios: [en(48)], lugar: null }));
    borde
      .cuando(`POST ${BUSCA}/visitas/v1/escoger`, errorDelServidor(409, 'VISITA_YA_CAMBIO'))
      .cuando(`GET ${BUSCA}?despues_de=m1`, { ...deBusca({ visita: { ...visita('PROPUESTA', { horarios: [en(90)], lugar: null }), id: 'v2' } }), ...MENSAJES });
    await tocar(raiz, 'confirmar-visita');
    expect(dice(raiz)).toContain('La visita cambió mientras tanto');
    expect(nodo(raiz, `horario-${en(90)}`)).toBeDefined();
    expect(nodo(raiz, `horario-${en(48)}`)).toBeUndefined();
  });

  it('las casillas quedan en el teléfono sin nada personal, y se van al cerrar la sesión', async () => {
    const { raiz } = await abrirBusca(visita('CONFIRMADA', { escogido: en(48), lugar: LUGAR }));
    await tocar(raiz, 'mirar-senal');
    expect(JSON.parse(mockLlavero.get(CLAVE_CASILLAS) ?? '')).toEqual([{ v: 'v1', c: ['senal'] }]);
    await borrarAlCerrarSesion();
    expect(mockLlavero.has(CLAVE_CASILLAS)).toBe(false);
  });

  it('un parqueadero no pide mirar la ducha; sin app de mapas abre el navegador', async () => {
    const abrirEnlace = jest.spyOn(Linking, 'openURL').mockRejectedValueOnce(new Error('sin app')).mockResolvedValue(true as never);
    const { raiz } = await abrirBusca(visita('CONFIRMADA', { escogido: en(48), lugar: LUGAR }), { anuncio: { ...ANUNCIO_BUSCA, tipo: 'PARQUEADERO' } });
    expect(dice(raiz)).not.toContain('Mira esto cuando estés allá');
    await pulsar(raiz, 'Cómo llegar');
    await pasar(1);
    expect(abrirEnlace.mock.calls[1][0]).toMatch(/^https:\/\/www\.google\.com\/maps/);
  });

  it('quien arrienda: «No vino» sale justo después de la hora, sin volver a abrir la pantalla', async () => {
    borde.cuando(`GET ${ARRIENDA}`, conM1(deArrienda({ visita: visita('CONFIRMADA', { escogido: en(0.1), recibe: 'Yo', con_otra_visita: [] }) })));
    responder(ARRIENDA, '/visitas/v1/no-vino', deArrienda({ visita: visita('NO_VINO', { recibe: 'Yo', con_otra_visita: [] }) }));
    const { raiz } = await abrir('(arrendador)/interesado/[id]/visita', { rol: 'arrendador' });
    expect(dice(raiz)).toContain('Marta va hoy');
    expect(nodo(raiz, 'no-vino')).toBeUndefined();
    expect(nodo(raiz, 'cambiar-hora')).toBeDefined();
    await pasar(7 * 60);
    expect(nodo(raiz, 'cambiar-hora')).toBeUndefined();
    await tocar(raiz, 'no-vino');
    expect(borde.hechas(`POST ${ARRIENDA}/visitas/v1/no-vino`)).toHaveLength(0);
    await tocar(raiz, 'confirmar-no-vino');
    expect(dice(raiz)).toContain('No hubo visita');
    expect(campoDe(raiz, 'Escribe un mensaje')).toBeUndefined();
  });
});
