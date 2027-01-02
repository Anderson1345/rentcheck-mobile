// EA3 P3: el chat y sus listas contra el borde de mentira: cuándo se pregunta por lo nuevo y cuándo no, lo que se está
// leyendo no se mueve, lo que no sale queda ahí y nada privado sobrevive a la sesión.
import type { ComponentType } from 'react';
import { AppState, Linking, ScrollView } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import LayoutArrendador from '../../app/(arrendador)/_layout';
import LayoutInquilino from '../../app/(inquilino)/_layout';
import type { Mensaje } from '../api/conversaciones';
import { clavesConversaciones } from '../consultas/clavesPortal';
import { leerEnEspera, olvidarCharlas } from '../conversacion/memoria';
import { abrirApp, type AppAbierta, pasar } from '../pruebas/app';
import { borde, errorDelServidor, type PeticionBorde } from '../pruebas/borde';
import { llenar } from '../pruebas/datosApp';
import { navegacion } from '../pruebas/navegacion';
import { campoDe, escribirEn, hayBoton, pulsar, textosDe } from '../pruebas/pantallas';
import type { RolSesion } from '../sesion/tipos';

/** Las que están enfocadas: al salir de la pantalla se apaga sin desmontarla. */
const mockFoco = { en: true, oyentes: new Set<() => void>() };
const mockLlavero = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockLlavero.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockLlavero.set(k, v),
  deleteItemAsync: async (k: string) => void mockLlavero.delete(k),
}));
jest.mock('expo-router', () => {
  const { useEffect, useState } = jest.requireActual<typeof import('react')>('react');
  return {
    ...jest.requireActual('../pruebas/app').routerConLayouts,
    useFocusEffect: (alLlegar: () => void | (() => void)) => {
      const [en, setEn] = useState(mockFoco.en);
      useEffect(() => {
        const oyente = () => setEn(mockFoco.en);
        mockFoco.oyentes.add(oyente);
        return () => void mockFoco.oyentes.delete(oyente);
      }, []);
      useEffect(() => (en ? alLlegar() : undefined), [en, alLlegar]);
    },
  };
});
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(60_000);

const AHORA = Date.parse('2026-10-02T17:00:00Z');
const mensaje = (id: string, mio: boolean, texto = id, datos: Partial<Mensaje> = {}): Mensaje => ({
  id,
  mio,
  texto,
  borrado: false,
  creado_en: '2026-10-02T15:00:00Z',
  ...datos,
});
const COMUN = {
  id: 'c1',
  estado: 'ABIERTA',
  motivo_cierre: null,
  cerrada_en: null,
  creado_en: '2026-10-02T15:00:00Z',
  ultimo_mensaje: null,
  sin_leer: 0,
  toca: 'ESPERAR',
  contrato: null,
  la_bloqueaste: false,
  compartiste_whatsapp: false,
  whatsapp: null,
  visita: null,
};
const PRESENTACION = { personas: 2, mascota: 'GATO', codeudor: 'SI', mudanza_desde: '2026-11-01' };
const deBusca = (datos: object = {}) => ({
  ...COMUN,
  anuncio: {
    codigo: 'AAAA1111', estado: 'VISIBLE', aviso: null, titulo: 'Apartaestudio de la terraza', tipo: 'APARTAMENTO', ciudad: 'Bogotá',
    localidad: null, barrio: null, foto_url: null, total_centavos: 1, arrienda: 'Rodrigo',
  },
  presentacion: PRESENTACION,
  ...datos,
});
const deArrienda = (datos: object = {}) => ({
  ...COMUN,
  anuncio: { id: 'an1', codigo: 'AAAA1111', titulo: 'Apartaestudio', unidad_id: 'u1', unidad: 'Apto 301' },
  quien_busca: { nombre: 'Marta', ...PRESENTACION },
  ...datos,
});
const conMensajes = (cabeza: object, mensajes: Mensaje[], datos: object = {}) => ({
  ...cabeza, mensajes, siguiente_cursor: null, hay_mas_nuevos: false, aviso_no_pagues: false, ...datos,
});
const BUSCA = '/inquilino/conversaciones/c1';
const ARRIENDA = '/conversaciones/c1';

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(AHORA) });
  mockFoco.en = true;
  mockLlavero.clear();
  olvidarCharlas();
  borde.reiniciar();
  llenar(borde);
  borde.cuando('GET /auth/capacidades', { verificacion_correo: false, recuperacion_contrasena: false, portal: { activo: true } });
});
afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

const pantallaDe = (archivo: string) => jest.requireActual<{ default: ComponentType }>(`../../app/${archivo}`).default;
const destino = (rol: RolSesion, archivo: string, params: Record<string, string> = { id: 'c1' }) => {
  const Pantalla = pantallaDe(archivo);
  return { rol, grupo: rol === 'arrendador' ? LayoutArrendador : LayoutInquilino, nombre: archivo, pantalla: <Pantalla />, params };
};
const CHAT = { arrendador: '(arrendador)/interesado/[id]/index', inquilino: '(inquilino)/charla/[id]/index' } as const;
async function abrirChat(rol: RolSesion = 'inquilino'): Promise<AppAbierta> {
  const app = await abrirApp(destino(rol, CHAT[rol]), { despierto: true });
  await pasar(2);
  return app;
}
const dice = (raiz: ReactTestRenderer) => textosDe(raiz).filter(Boolean).join(' | ').replace(/\u00a0/g, ' ');
const nodo = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => nodo(raiz, testID).props.onPress());
  await pasar(1);
};
const mandar = async (raiz: ReactTestRenderer, texto: string) => {
  await escribirEn(raiz, 'Escribe un mensaje', texto);
  await act(async () => nodo(raiz, 'enviar-mensaje').props.onPress());
};
const desde = (id: string) => `GET ${BUSCA}?despues_de=${id}`;
const nuevas = () => borde.peticiones.filter((p) => p.ruta.includes('despues_de')).length;
const enfocar = async (en: boolean) => {
  await act(async () => {
    mockFoco.en = en;
    mockFoco.oyentes.forEach((o) => o());
  });
};
/** Mueve la lista: `arriba` es cuánto se subió desde el final. */
const mover = (raiz: ReactTestRenderer, y: number, contenido = 2000) =>
  act(async () => {
    const lista = raiz.root.findAllByType(ScrollView).find((n) => n.props.testID === 'mensajes');
    lista?.props.onScroll({ nativeEvent: { contentOffset: { y }, contentSize: { height: contenido }, layoutMeasurement: { height: 500 } } });
  });
const medir = (raiz: ReactTestRenderer, contenido = 2000) =>
  act(async () => {
    const lista = raiz.root.findAllByType(ScrollView).find((n) => n.props.testID === 'mensajes');
    lista?.props.onLayout({ nativeEvent: { layout: { height: 500 } } });
    lista?.props.onContentSizeChange(360, contenido);
  });

describe('traer lo nuevo', () => {
  beforeEach(() => {
    borde.cuando(`GET ${BUSCA}`, conMensajes(deBusca(), [mensaje('m1', true, 'Hola')])).cuando(desde('m1'), conMensajes(deBusca(), []));
  });

  it('cada 10 segundos, más despacio si no pasa nada, y nunca toda la conversación', async () => {
    await abrirChat();
    await pasar(30);
    expect(nuevas()).toBe(3);
    // Pasado el minuto, cada 20.
    await pasar(40);
    const alMinuto = nuevas();
    await pasar(41);
    expect(nuevas() - alMinuto).toBe(2);
    await pasar(6 * 60);
    const antes = nuevas();
    await pasar(60);
    expect(nuevas() - antes).toBe(2);
    expect(borde.hechas(`GET ${BUSCA}`)).toHaveLength(1);
  });

  it('se detiene al salir de la pantalla y con la app atrás; al volver se pone al día y sigue', async () => {
    const oyentes: ((estado: string) => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, o: (e: string) => void) => {
      oyentes.push(o);
      return { remove: () => undefined };
    }) as never);
    await abrirChat();
    await enfocar(false);
    await pasar(60);
    expect(nuevas()).toBe(0);
    await enfocar(true);
    await pasar(1);
    expect(nuevas()).toBe(1);
    await act(async () => oyentes.forEach((o) => o('background')));
    await pasar(60);
    expect(nuevas()).toBe(1);
    await act(async () => oyentes.forEach((o) => o('active')));
    await pasar(1);
    expect(nuevas()).toBe(2);
  });

  it('sin red no insiste por su cuenta: espera a que vuelva', async () => {
    const { raiz } = await abrirChat();
    borde.caer('sin-red');
    await pasar(150);
    const fallidas = nuevas();
    expect(fallidas).toBeLessThanOrEqual(2);
    await pasar(300);
    expect(nuevas()).toBe(fallidas);
    expect(dice(raiz)).toContain('Hola');
    borde.despertar();
    await pasar(40);
    expect(nuevas()).toBeGreaterThan(fallidas);
  });

  it('un error del servidor en un refresco no quita lo que se ve; si ya no es suya, sí, con lo privado', async () => {
    const conLugar = deBusca({
      whatsapp: '3157654321',
      visita: {
        id: 'v1', estado: 'CONFIRMADA', horarios: ['2026-10-09T15:00:00Z'], escogido: '2026-10-09T15:00:00Z', cancelada_por_ti: null,
        lugar: { direccion: 'Carrera 15 # 85-32', ciudad: 'Bogotá', nombre: 'Apto', recibe: null },
      },
    });
    borde.cuando(`GET ${BUSCA}`, conMensajes(conLugar, [mensaje('m1', true, 'Hola')]));
    borde.cuando('GET /inquilino/conversaciones', { items: [conLugar], siguiente_cursor: null });
    const { raiz, cliente } = await abrirChat();
    await act(async () => void cliente.setQueryData(clavesConversaciones.lista('inquilino'), { pages: [{ items: [conLugar], siguiente_cursor: null }], pageParams: [null] }));
    borde.cuando(desde('m1'), errorDelServidor(429, 'DEMASIADAS_SOLICITUDES'));
    await pasar(11);
    expect(dice(raiz)).toContain('Hola');
    borde.cuando(desde('m1'), errorDelServidor(404, 'NO_ENCONTRADO'));
    await pasar(11);
    expect(dice(raiz)).toContain('Esta conversación ya no está');
    expect(JSON.stringify(cliente.getQueryCache().getAll().map((q) => q.state.data))).not.toMatch(/Carrera 15|3157654321/);
    const van = nuevas();
    await pasar(60);
    expect(nuevas()).toBe(van);
  });

  it('si quedaron más nuevos, los trae seguidos', async () => {
    await abrirChat();
    borde
      .cuando(desde('m1'), conMensajes(deBusca(), [mensaje('m2', false)], { hay_mas_nuevos: true }))
      .cuando(desde('m2'), conMensajes(deBusca(), [mensaje('m3', false)]));
    await pasar(9);
    expect(borde.hechas(desde('m2')).length).toBeGreaterThanOrEqual(1);
  });
});

describe('leer', () => {
  it('abre al final, dice de quién es cada uno y marca hasta el último visto, una vez', async () => {
    const leida = jest.fn((_: PeticionBorde) => deArrienda({ toca: 'RESPONDER' }));
    borde
      .cuando(`GET ${ARRIENDA}`, conMensajes(deArrienda({ sin_leer: 2, toca: 'RESPONDER' }), [mensaje('m1', false, 'Hola'), mensaje('m2', false, '¿Está libre?', { creado_en: '2026-10-01T15:00:00Z' })]))
      .cuando(`GET ${ARRIENDA}?despues_de=m2`, conMensajes(deArrienda({ toca: 'RESPONDER' }), []))
      .cuando(`POST ${ARRIENDA}/leida`, leida);
    const { raiz } = await abrirChat('arrendador');
    expect(leida).toHaveBeenCalledTimes(1);
    expect(leida.mock.calls[0][0].cuerpo).toEqual({ hasta: 'm2' });
    expect(dice(raiz)).toContain('2 personas, con un gato. Se quiere mudar el 1 de noviembre. Tiene codeudor.');
    const etiquetas = raiz.root.findAll((n) => n.props.testID === 'mensaje-suyo' && typeof n.type === 'string').map((n) => String(n.props.accessibilityLabel).replace(/\u00a0/g, ' '));
    expect(etiquetas).toEqual(['Marta, hoy a las 10:00 a. m.: Hola', 'Marta, ayer a las 10:00 a. m.: ¿Está libre?']);
    await pasar(30);
    expect(leida).toHaveBeenCalledTimes(1);
    expect(borde.peticiones.filter((p) => p.ruta.includes('conversaciones')).length).toBeLessThanOrEqual(5);
  });

  it('leyendo arriba no salta: dice cuántos hay nuevos, no los marca leídos, y al bajar sí', async () => {
    const leida = jest.fn((_: PeticionBorde) => deBusca());
    borde
      .cuando(`GET ${BUSCA}`, conMensajes(deBusca(), [mensaje('m1', true), mensaje('m2', false)]))
      .cuando(desde('m2'), conMensajes(deBusca({ sin_leer: 1, toca: 'RESPONDER' }), [mensaje('m3', false, 'Nuevo')]))
      .cuando(desde('m3'), conMensajes(deBusca({ sin_leer: 1, toca: 'RESPONDER' }), []))
      .cuando(`POST ${BUSCA}/leida`, leida);
    const { raiz } = await abrirChat();
    await medir(raiz);
    await mover(raiz, 1500);
    await mover(raiz, 700);
    await pasar(10);
    expect(dice(raiz)).toContain('1 mensaje nuevo');
    expect(leida).not.toHaveBeenCalled();
    await tocar(raiz, 'hay-nuevos');
    expect(leida.mock.calls[0][0].cuerpo).toEqual({ hasta: 'm3' });
    expect(dice(raiz)).not.toContain('1 mensaje nuevo');
  });

  it('los de atrás llegan al subir, una sola vez por subida', async () => {
    borde
      .cuando(`GET ${BUSCA}`, conMensajes(deBusca(), [mensaje('m9', true)], { siguiente_cursor: 'm9' }))
      .cuando(`GET ${BUSCA}?cursor=m9`, conMensajes(deBusca(), [mensaje('m8', false, 'Viejo')], { siguiente_cursor: 'm8' }));
    const { raiz } = await abrirChat();
    await medir(raiz);
    await mover(raiz, 1500);
    await mover(raiz, 100);
    await mover(raiz, 90);
    await pasar(1);
    await mover(raiz, 80, 2000);
    await pasar(1);
    expect(dice(raiz)).toContain('Viejo');
    expect(borde.peticiones.filter((p) => p.ruta.includes('cursor='))).toHaveLength(1);
  });
});

describe('escribir', () => {
  beforeEach(() => {
    borde.cuando(`GET ${BUSCA}`, conMensajes(deBusca(), [mensaje('m1', true, 'Hola')])).cuando(desde('m1'), conMensajes(deBusca(), []));
  });

  it('se ve de inmediato como «Enviando…»; si falla queda con «Reintentar», aunque salga del chat, y nunca en disco', async () => {
    const app = await abrirChat();
    borde.cuando(`POST ${BUSCA}/mensajes`, errorDelServidor(500, 'ERROR_INTERNO'));
    await mandar(app.raiz, '¿Tiene parqueadero?');
    expect(dice(app.raiz)).toContain('¿Tiene parqueadero? | Enviando…');
    await pasar(2);
    expect(dice(app.raiz)).toContain('No salió');
    await escribirEn(app.raiz, 'Escribe un mensaje', 'a medias');
    await app.ir({ ...destino('inquilino', '(inquilino)/mi-perfil'), params: {} });
    await pasar(1);
    await app.ir(destino('inquilino', CHAT.inquilino));
    await pasar(1);
    expect(campoDe(app.raiz, 'Escribe un mensaje')?.props.value).toBe('a medias');
    borde.cuando(`POST ${BUSCA}/mensajes`, mensaje('m2', true, '¿Tiene parqueadero?'));
    await pulsar(app.raiz, 'Reintentar');
    await pasar(2);
    const claves = borde.hechas(`POST ${BUSCA}/mensajes`).map((p) => p.clave);
    expect(claves).toHaveLength(2);
    expect(claves[0]).toBe(claves[1]);
    expect(dice(app.raiz)).not.toContain('Reintentar');
    expect([...mockLlavero.values()].join()).not.toMatch(/parqueadero|a medias/);
    await act(async () => app.controlador.cerrarSesion());
    expect(leerEnEspera('inquilino', 'c1')).toEqual({ escrito: '', porEnviar: [], soloLeer: false });
  });

  it('la respuesta se perdió y el refresco ya lo trajo: queda uno solo', async () => {
    const { raiz } = await abrirChat();
    borde.cuando(`POST ${BUSCA}/mensajes`, mensaje('m2', true, '¿Cuándo?')).tropezar('cortada-atendida');
    borde.cuando(desde('m1'), conMensajes(deBusca(), [mensaje('m2', true, '¿Cuándo?')])).cuando(desde('m2'), conMensajes(deBusca(), []));
    await mandar(raiz, '¿Cuándo?');
    await pasar(12);
    expect(dice(raiz).split('¿Cuándo?')).toHaveLength(2);
    expect(dice(raiz)).not.toContain('Reintentar');
    expect(borde.hechas(`POST ${BUSCA}/mensajes`)).toHaveLength(1);
  });

  it('si ya no se puede escribir queda solo para leer y no dice por qué', async () => {
    const { raiz } = await abrirChat();
    borde.cuando(`POST ${BUSCA}/mensajes`, errorDelServidor(409, 'NO_PUEDES_ESCRIBIR'));
    await mandar(raiz, 'Hola otra vez');
    await pasar(2);
    expect(dice(raiz)).toContain('Ya no se puede escribir en esta conversación');
    expect(dice(raiz)).not.toMatch(/bloque|Reintentar/i);
    expect(campoDe(raiz, 'Escribe un mensaje')).toBeUndefined();
  });
});

describe('lo que toca', () => {
  const abrirCon = async (rol: RolSesion, datos: object, extra: object = {}) => {
    const base = rol === 'arrendador' ? deArrienda(datos) : deBusca(datos);
    borde.cuando(`GET ${rol === 'arrendador' ? ARRIENDA : BUSCA}`, conMensajes(base, [mensaje('m1', rol !== 'arrendador')], extra));
    borde.cuando(`GET ${rol === 'arrendador' ? ARRIENDA : BUSCA}?despues_de=m1`, conMensajes(base, [], extra));
    return (await abrirChat(rol)).raiz;
  };

  it('cada paso lleva a su lugar, también el contrato', async () => {
    const raiz = await abrirCon('inquilino', { toca: 'ACEPTAR_CONTRATO', contrato: { id: 'k1', estado: 'PROGRAMADO', aceptado_en: null } });
    expect(dice(raiz)).toContain('Tu contrato está listo');
    await pulsar(raiz, 'Ver el contrato');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/charla/[id]/contrato', params: { id: 'c1' } });
    await tocar(raiz, 'paso-contrato');
    expect(navegacion.push).toHaveBeenCalledTimes(2);
  });

  it('quien arrienda ve el contrato ya hecho con los demás, y después de la visita puede arrendarle', async () => {
    const visita = { id: 'v1', estado: 'CONFIRMADA', horarios: [], escogido: '2026-10-02T15:00:00Z', cancelada_por_ti: null, recibe: 'Yo', con_otra_visita: [] };
    const raiz = await abrirCon('arrendador', { visita });
    await pulsar(raiz, 'Arrendarle a Marta');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/interesado/[id]/contrato', params: { id: 'c1' } });
  });

  it('el aviso de la plata sale cuando el servidor lo pide; cerrada se lee y dice por qué sin culpar', async () => {
    const raiz = await abrirCon('inquilino', { estado: 'CERRADA', motivo_cierre: 'LA_CERRO_QUIEN_ARRIENDA', toca: 'NADA' }, { aviso_no_pagues: true });
    expect(dice(raiz)).toContain('No pagues antes de ver el lugar y firmar');
    expect(dice(raiz)).toContain('La cerró quien arrienda');
    expect(hayBoton(raiz, 'Compartirle mi WhatsApp')).toBe(false);
    expect(campoDe(raiz, 'Escribe un mensaje')).toBeUndefined();
  });

  it('con el WhatsApp de la otra persona lo abre; el propio pide confirmar y dice cuál', async () => {
    const abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(true as never);
    borde.cuando(`POST ${BUSCA}/whatsapp`, deBusca({ compartiste_whatsapp: true, whatsapp: '3001234567' }));
    const raiz = await abrirCon('inquilino', { whatsapp: '3001234567' });
    await pulsar(raiz, 'Escribir');
    expect(abrir).toHaveBeenCalledWith('https://wa.me/573001234567');
    await tocar(raiz, 'compartir-whatsapp');
    expect(borde.hechas(`POST ${BUSCA}/whatsapp`)).toHaveLength(0);
    await tocar(raiz, 'casilla-entiendo');
    borde.cuando(desde('m1'), conMensajes(deBusca({ compartiste_whatsapp: true }), []));
    await tocar(raiz, 'boton-decision');
    expect(borde.hechas(`POST ${BUSCA}/whatsapp`)).toHaveLength(1);
    expect(dice(raiz)).toContain('Ya compartiste tu WhatsApp con Rodrigo.');
  });

  it('SIN_CELULAR lleva al perfil', async () => {
    borde.cuando(`POST ${BUSCA}/whatsapp`, errorDelServidor(409, 'SIN_CELULAR'));
    const raiz = await abrirCon('inquilino', {});
    await tocar(raiz, 'compartir-whatsapp');
    if (nodo(raiz, 'casilla-entiendo')) {
      await tocar(raiz, 'casilla-entiendo');
      await tocar(raiz, 'boton-decision');
    }
    await pulsar(raiz, 'Agregar mi celular');
    expect(navegacion.push).toHaveBeenCalledWith('/mi-perfil');
  });
});

describe('el menú', () => {
  it('quien arrienda le puede arrendar aunque no haya visita; al preguntar por el bloqueo lo demás se esconde', async () => {
    const poner = (cabeza: object) =>
      borde.cuando(`GET ${ARRIENDA}`, conMensajes(cabeza, [mensaje('m1', false, 'Hola')])).cuando(`GET ${ARRIENDA}?despues_de=m1`, conMensajes(cabeza, []));
    poner(deArrienda());
    const { raiz } = await abrirChat('arrendador');
    await tocar(raiz, 'menu-charla');
    await tocar(raiz, 'pedir-bloqueo');
    expect(dice(raiz)).toContain('¿Bloquear a Marta?');
    for (const otro of ['Arrendarle a Marta', 'Ver el anuncio', 'Cerrar la conversación', 'Volver al chat']) expect(hayBoton(raiz, otro)).toBe(false);
    await pulsar(raiz, 'No bloquear');
    await tocar(raiz, 'arrendarle-desde-el-menu');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/interesado/[id]/contrato', params: { id: 'c1' } });
  });

  it.each([
    ['cerrada', { estado: 'CERRADA', motivo_cierre: 'ANUNCIO_QUITADO', toca: 'NADA' }],
    ['ya con contrato', { contrato: { id: 'k1', aceptado_en: null } }],
    ['bloqueada', { la_bloqueaste: true }],
  ])('%s: no ofrece arrendarle', async (_, datos) => {
    const cabeza = deArrienda(datos);
    borde.cuando(`GET ${ARRIENDA}`, conMensajes(cabeza, [mensaje('m1', false, 'Hola')])).cuando(`GET ${ARRIENDA}?despues_de=m1`, conMensajes(cabeza, []));
    const { raiz } = await abrirChat('arrendador');
    await tocar(raiz, 'menu-charla');
    expect(hayBoton(raiz, 'Arrendarle a Marta')).toBe(false);
  });
});

describe('las listas', () => {
  it('de a 30: «Ver más» pide la siguiente una vez y no repite a nadie', async () => {
    borde
      .cuando('GET /conversaciones', { items: [deArrienda({ id: 'a', toca: 'RESPONDER' })], siguiente_cursor: 'a' })
      .cuando('GET /conversaciones?cursor=a', { items: [deArrienda({ id: 'a', toca: 'RESPONDER' }), deArrienda({ id: 'b', toca: 'RESPONDER' })], siguiente_cursor: null });
    const { raiz } = await abrirApp(destino('arrendador', '(arrendador)/interesados', {}), { despierto: true });
    await pasar(2);
    expect(dice(raiz)).toContain('Más de 1 personas preguntaron');
    await pulsar(raiz, 'Ver más personas');
    await pasar(1);
    expect(dice(raiz)).toContain('2 personas preguntaron');
    expect(hayBoton(raiz, 'Ver más personas')).toBe(false);
  });

  it('un cursor dañado empieza la lista otra vez, sin decir nada', async () => {
    borde
      .cuando('GET /conversaciones?anuncio_id=an1', { items: [deArrienda({ id: 'a' })], siguiente_cursor: 'a' })
      .cuando('GET /conversaciones?cursor=a&anuncio_id=an1', errorDelServidor(400, 'CURSOR_INVALIDO'));
    const { raiz } = await abrirApp(destino('arrendador', '(arrendador)/interesados', { anuncio: 'an1' }), { despierto: true });
    await pasar(2);
    await pulsar(raiz, 'Ver más personas');
    await pasar(2);
    expect(borde.hechas('GET /conversaciones?anuncio_id=an1')).toHaveLength(2);
    expect(dice(raiz)).toContain('Marta');
    expect(dice(raiz)).not.toContain('La lista cambió');
  });
});
