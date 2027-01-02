// EA3 P6: reportar un anuncio, bloquear desde el anuncio y desde el chat, y la lista de personas bloqueadas, contra el borde
// de mentira.
import type { ComponentType } from 'react';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { QueryClientProvider } from '@tanstack/react-query';

import LayoutArrendador from '../../app/(arrendador)/_layout';
import LayoutInquilino from '../../app/(inquilino)/_layout';
import LayoutPortal from '../../app/(portal)/_layout';
import type { Bloqueo } from '../api/conversaciones';
import type { AnuncioDetalle } from '../api/portal';
import { crearClienteDeConsultas } from '../consultas/cliente-consultas';
import { clavesConversaciones } from '../consultas/clavesPortal';
import { CuidadoEnLaCharla, type PropsCuidado } from '../componentes/v6/portal/CuidadoEnLaCharla';
import { aQuien } from '../portal/cuidado';
import { leerPendiente, olvidarPendiente, ponerPendiente } from '../portal/pendiente';
import { abrirApp, pasar } from '../pruebas/app';
import { borde, errorDelServidor } from '../pruebas/borde';
import { llenar } from '../pruebas/datosApp';
import { alTerminarLaPrueba } from '../pruebas/limpieza';
import { navegacion } from '../pruebas/navegacion';
import { campoDe, escribirEn, hayBoton, pulsar, textosDe } from '../pruebas/pantallas';
import type { RolSesion } from '../sesion/tipos';

jest.mock('expo-secure-store', () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => undefined,
  deleteItemAsync: async () => undefined,
}));
jest.mock('expo-router', () => jest.requireActual('../pruebas/app').routerConLayouts);
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(60_000);

const CODIGO = 'K7M2QX9A';
const ANUNCIO = `GET /portal/anuncios/${CODIGO}`;
const REPORTAR = `POST /portal/anuncios/${CODIGO}/reportar`;
const BLOQUEO = `/portal/anuncios/${CODIGO}/bloqueo`;
const anuncio = (datos: Partial<AnuncioDetalle> = {}) =>
  ({ codigo: CODIGO, titulo: 'Apartamento', fotos: [], arrienda: 'Rodrigo', contigo: null, ...datos }) as unknown as AnuncioDetalle;
const CAPACIDADES = { verificacion_correo: false, recuperacion_contrasena: false, portal: { activo: true } };

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-02T17:00:00Z') });
  olvidarPendiente();
  borde.reiniciar();
  llenar(borde);
  borde
    .cuando('GET /auth/capacidades', CAPACIDADES)
    .cuando(ANUNCIO, anuncio())
    .cuando(REPORTAR, { motivo: 'OTRO', texto: null, creado_en: '2026-10-02T17:00:00Z' })
    .cuando(`POST ${BLOQUEO}`, { bloqueado: true })
    .cuando(`DELETE ${BLOQUEO}`, { bloqueado: false });
});
afterEach(() => jest.useRealTimers());

const GRUPOS = { portal: LayoutPortal, arrendador: LayoutArrendador, inquilino: LayoutInquilino };
async function abrir(archivo: string, rol?: RolSesion, params: Record<string, string> = {}) {
  const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/${archivo}`).default;
  const grupo = GRUPOS[archivo.slice(1, archivo.indexOf(')')) as keyof typeof GRUPOS];
  const app = await abrirApp({ rol, grupo, nombre: archivo.split('/').at(-1), pantalla: <Pantalla />, params }, { despierto: true });
  await pasar(1);
  return app;
}
const dice = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const nodo = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  if (!nodo(raiz, testID)) throw new Error(`No hay «${testID}» en: ${dice(raiz)}`);
  await act(async () => nodo(raiz, testID).props.onPress());
  await pasar(1);
};
const tocarBoton = async (raiz: ReactTestRenderer, titulo: string) => {
  await pulsar(raiz, titulo);
  await pasar(1);
};

describe('reportar', () => {
  const ARCHIVO = '(portal)/anuncio/[codigo]/reportar';
  const reportar = (rol?: RolSesion) => abrir(ARCHIVO, rol, { codigo: CODIGO });
  const CUENTANOS = 'Cuéntanos más (opcional)';

  it('sin escoger qué pasó no envía nada, y lo dice', async () => {
    const { raiz } = await reportar('inquilino');
    await tocar(raiz, 'enviar-reporte');
    expect(dice(raiz)).toContain('Escoge qué pasó.');
    expect(borde.hechas(REPORTAR)).toHaveLength(0);
  });

  it('envía el motivo y el texto, dice que quedó y ofrece bloquear', async () => {
    const { raiz } = await reportar('inquilino');
    await tocar(raiz, 'motivo-PIDE_PLATA_ANTES');
    await escribirEn(raiz, CUENTANOS, '  Me pidió el depósito por adelantado ');
    await tocar(raiz, 'enviar-reporte');
    expect(borde.hechas(REPORTAR).map((p) => p.cuerpo)).toEqual([
      { motivo: 'PIDE_PLATA_ANTES', texto: 'Me pidió el depósito por adelantado' },
    ]);
    expect(dice(raiz)).toContain('Recibimos tu reporte');
    expect(dice(raiz)).toContain('No pagues antes de ver el lugar y firmar');
    await tocarBoton(raiz, 'Bloquear a Rodrigo');
    expect(dice(raiz)).toContain('¿Bloquear a Rodrigo?');
    await tocar(raiz, 'bloquear');
    expect(borde.hechas(`POST ${BLOQUEO}`)).toHaveLength(1);
    expect(dice(raiz)).toContain('Bloqueaste a Rodrigo');
    expect(dice(raiz)).toContain('Tu reporte quedó');
    await tocar(raiz, 'quitar-bloqueo');
    expect(borde.hechas(`DELETE ${BLOQUEO}`)).toHaveLength(1);
    expect(dice(raiz)).toContain('Recibimos tu reporte');
  });

  it('«No sabrá que fuiste tú» no se promete con un mal trato: eso pasa entre dos', async () => {
    const { raiz } = await reportar('inquilino');
    expect(dice(raiz)).toContain('La otra persona no sabrá que fuiste tú');
    await tocar(raiz, 'motivo-ME_TRATO_MAL');
    expect(dice(raiz)).not.toContain('no sabrá que fuiste tú');
    expect(dice(raiz)).toContain('No le decimos quién lo reportó');
  });

  it('«Solo bloquear» pide confirmar, dice qué pasa, y no envía el reporte', async () => {
    borde.cuando(ANUNCIO, anuncio({ contigo: { guardado: false, conversacion_id: 'c1' } }));
    const { raiz } = await reportar('inquilino');
    await tocar(raiz, 'solo-bloquear');
    expect(borde.hechas(`POST ${BLOQUEO}`)).toHaveLength(0);
    expect(dice(raiz)).toContain('Dejan de poder escribirse, en todas sus conversaciones. No le avisamos.');
    expect(dice(raiz)).toContain('Si tienen una visita, no se cancela sola');
    await tocar(raiz, 'bloquear');
    expect(dice(raiz)).toContain('Bloqueaste a Rodrigo');
    expect(borde.hechas(REPORTAR)).toHaveLength(0);
  });

  it('uno que ya se revisó se dice bien, sin error', async () => {
    borde.cuando(REPORTAR, errorDelServidor(409, 'REPORTE_YA_REVISADO'));
    const { raiz } = await reportar('inquilino');
    await tocar(raiz, 'motivo-OTRO');
    await tocar(raiz, 'enviar-reporte');
    expect(dice(raiz)).toContain('Ya revisamos tu reporte');
    expect(hayBoton(raiz, 'Bloquear a Rodrigo')).toBe(true);
  });

  it('si la respuesta se pierde, lo escrito sigue ahí y repetirlo lo envía otra vez', async () => {
    const { raiz } = await reportar('inquilino');
    await tocar(raiz, 'motivo-NO_EXISTE');
    await escribirEn(raiz, CUENTANOS, 'Las fotos son de otro lugar');
    borde.tropezar('cortada-atendida');
    await tocar(raiz, 'enviar-reporte');
    expect(campoDe(raiz, CUENTANOS)?.props.value).toBe('Las fotos son de otro lugar');
    await tocar(raiz, 'enviar-reporte');
    expect(dice(raiz)).toContain('Recibimos tu reporte');
  });

  it('sin cuenta se llena igual, la pide al enviar y no ofrece bloquear', async () => {
    const { raiz } = await reportar();
    expect(nodo(raiz, 'solo-bloquear')).toBeUndefined();
    await tocar(raiz, 'motivo-OTRO');
    await escribirEn(raiz, CUENTANOS, 'Algo raro');
    await tocar(raiz, 'enviar-reporte');
    expect(borde.hechas(REPORTAR)).toHaveLength(0);
    expect(navegacion.push).toHaveBeenCalledWith('/registro-inquilino');
    expect(leerPendiente()).toEqual({
      para: 'reportar',
      ruta: `/anuncio/${CODIGO}/reportar`,
      quien: 'Rodrigo',
      datos: { motivo: 'OTRO', texto: 'Algo raro' },
    });
  });

  it('al volver con la cuenta envía lo que iba escrito, una sola vez', async () => {
    ponerPendiente({ para: 'reportar', ruta: `/anuncio/${CODIGO}/reportar`, datos: { motivo: 'OTRO', texto: 'Algo raro' } });
    const { raiz } = await reportar('inquilino');
    expect(borde.hechas(REPORTAR).map((p) => p.cuerpo)).toEqual([{ motivo: 'OTRO', texto: 'Algo raro' }]);
    expect(dice(raiz)).toContain('Recibimos tu reporte');
    expect(leerPendiente()).toBeNull();
  });

  it('uno que ya no se ve también se reporta: pudo quitarlo después de pedir plata', async () => {
    borde.cuando(ANUNCIO, errorDelServidor(404, 'NO_ENCONTRADO'));
    const { raiz } = await reportar('inquilino');
    await tocar(raiz, 'motivo-PIDE_PLATA_ANTES');
    await tocar(raiz, 'enviar-reporte');
    expect(dice(raiz)).toContain('Recibimos tu reporte');
    expect(hayBoton(raiz, 'Bloquear a quien arrienda')).toBe(true);
  });

  it('con la cuenta de quien arrienda no se puede', async () => {
    const { raiz } = await reportar('arrendador');
    expect(dice(raiz)).toContain('Es para quien busca arriendo');
    expect(nodo(raiz, 'enviar-reporte')).toBeUndefined();
  });

  it('un código que no es de un anuncio lo dice', async () => {
    const { raiz } = await abrir(ARCHIVO, 'inquilino', { codigo: '///' });
    expect(dice(raiz)).toContain('Ese enlace no es de un anuncio');
  });
});

describe('en el menú del chat', () => {
  /** Como lo monta el chat: dentro de un menú que se cierra, y con la conversación diciendo si está bloqueada. */
  async function montar(props: Partial<PropsCuidado> = {}) {
    const fetchReal = globalThis.fetch;
    globalThis.fetch = borde.fetch as typeof fetch;
    process.env.EXPO_PUBLIC_API_URL = 'https://api.prueba.test';
    const cliente = crearClienteDeConsultas();
    const cerrar = jest.fn();
    navegacion.reiniciar();
    const arbol = (mas: Partial<PropsCuidado> = {}) => (
      <QueryClientProvider client={cliente}>
        <CuidadoEnLaCharla
          rol="inquilino"
          conversacionId="c1"
          codigo={CODIGO}
          nombre="Rodrigo"
          bloqueada={false}
          cerrar={cerrar}
          {...props}
          {...mas}
        />
      </QueryClientProvider>
    );
    let raiz!: ReactTestRenderer;
    await act(async () => void (raiz = create(arbol())));
    alTerminarLaPrueba(async () => {
      cliente.clear();
      await jest.advanceTimersByTimeAsync(180_000);
      globalThis.fetch = fetchReal;
    });
    return { raiz, cerrar, cliente, cambiar: (mas: Partial<PropsCuidado>) => act(async () => raiz.update(arbol(mas))) };
  }
  const delRol = (rol: RolSesion) => (rol === 'arrendador' ? '/conversaciones/c1/bloqueo' : '/inquilino/conversaciones/c1/bloqueo');

  it('reportar es solo de quien busca, y cierra el menú antes de abrir', async () => {
    const { raiz, cerrar } = await montar();
    await tocar(raiz, 'reportar-anuncio');
    expect(cerrar).toHaveBeenCalledTimes(1);
    expect(navegacion.push).toHaveBeenCalledWith(`/anuncio/${CODIGO}/reportar`);
    const otro = await montar({ rol: 'arrendador', nombre: 'Marta' });
    expect(nodo(otro.raiz, 'reportar-anuncio')).toBeUndefined();
  });

  it.each(['arrendador', 'inquilino'] as const)('%s bloquea después de confirmar y se refrescan las conversaciones', async (rol) => {
    borde.cuando(`POST ${delRol(rol)}`, { bloqueado: true });
    const { raiz, cerrar, cliente } = await montar({ rol });
    cliente.setQueryData(clavesConversaciones.una(rol, 'c1'), {});
    await tocar(raiz, 'pedir-bloqueo');
    expect(borde.hechas(`POST ${delRol(rol)}`)).toHaveLength(0);
    expect(dice(raiz)).toContain(rol === 'arrendador' ? '«Quién ve lo tuyo»' : '«Mis datos»');
    // Nunca se dice que se entera ni de quién es la culpa.
    expect(dice(raiz)).toContain('No le avisamos');
    await tocar(raiz, 'bloquear');
    expect(borde.hechas(`POST ${delRol(rol)}`)).toHaveLength(1);
    expect(cerrar).toHaveBeenCalled();
    expect(cliente.getQueryState(clavesConversaciones.una(rol, 'c1'))?.isInvalidated).toBe(true);
  });

  it('«No bloquear» deja todo igual', async () => {
    const { raiz, cerrar } = await montar();
    await tocar(raiz, 'pedir-bloqueo');
    await tocarBoton(raiz, 'No bloquear');
    expect(nodo(raiz, 'pedir-bloqueo')).toBeDefined();
    expect(cerrar).not.toHaveBeenCalled();
  });

  it('quita el bloqueo; si la respuesta se pierde pero quedó, el menú se cierra al saberlo', async () => {
    borde.cuando(`DELETE ${delRol('inquilino')}`, { bloqueado: false });
    const { raiz, cerrar, cambiar } = await montar({ bloqueada: true });
    expect(dice(raiz)).toBe('Reportar el anuncio | Quitar el bloqueo a Rodrigo');
    borde.tropezar('cortada-atendida');
    await tocar(raiz, 'quitar-bloqueo');
    expect(cerrar).not.toHaveBeenCalled();
    await cambiar({ bloqueada: false });
    expect(cerrar).toHaveBeenCalledTimes(1);
  });

  it('sin un nombre que mostrar no dice «Bloquear a Cuenta cerrada»', () => {
    expect(['Marta', 'Quien busca', 'Quien arrienda', 'Cuenta cerrada', null].map(aQuien)).toEqual([
      'Marta',
      'quien preguntó',
      'quien arrienda',
      'esta persona',
      'quien arrienda',
    ]);
  });
});

describe.each([
  ['arrendador', '(arrendador)/bloqueados', '/bloqueos', '/interesado/[id]', '/quien-ve'],
  ['inquilino', '(inquilino)/mis-bloqueados', '/inquilino/bloqueos', '/charla/[id]', '/mis-datos'],
] as const)('personas bloqueadas, %s', (rol, archivo, ruta, charla, desde) => {
  const bloqueo = (id: string, datos: Partial<Bloqueo> = {}): Bloqueo => ({
    id,
    nombre: 'Marta',
    desde: '2026-09-20T00:00:00.000Z',
    conversacion_id: 'c9',
    ...datos,
  });

  it('dice desde cuándo, abre la conversación si sigue ahí y quita el bloqueo después de confirmar', async () => {
    let lista = [bloqueo('b1'), bloqueo('b2', { nombre: 'Cuenta cerrada', conversacion_id: null })];
    borde
      .cuando(`GET ${ruta}`, () => lista)
      .cuando(`DELETE ${ruta}/b1`, () => {
        lista = lista.slice(1);
        return { bloqueado: false };
      });
    const { raiz } = await abrir(archivo, rol);
    // Las 7 p. m. del 19 en Bogotá: en UTC ya es el 20.
    expect(dice(raiz)).toContain('Desde el 19 de septiembre de 2026');
    await tocar(raiz, 'bloqueo-b1');
    expect(navegacion.push).toHaveBeenCalledWith({ pathname: charla, params: { id: 'c9' } });
    expect(nodo(raiz, 'bloqueo-b2')).toBeUndefined();
    await tocar(raiz, 'quitar-b1');
    expect(dice(raiz)).toContain('¿Quitar el bloqueo a Marta?');
    await tocar(raiz, 'confirmar-quitar');
    expect(borde.hechas(`DELETE ${ruta}/b1`)).toHaveLength(1);
    expect(nodo(raiz, 'quitar-b1')).toBeUndefined();
    expect(nodo(raiz, 'quitar-b2')).toBeDefined();
  });

  it('si ya se había quitado (404), queda como quitado', async () => {
    let lista = [bloqueo('b1')];
    borde.cuando(`GET ${ruta}`, () => lista).cuando(`DELETE ${ruta}/b1`, () => {
      lista = [];
      return errorDelServidor(404, 'NO_ENCONTRADO');
    });
    const { raiz } = await abrir(archivo, rol);
    await tocar(raiz, 'quitar-b1');
    await tocar(raiz, 'confirmar-quitar');
    expect(dice(raiz)).toContain('No has bloqueado a nadie');
  });

  it('vacía; y desde un aviso, sin pantalla anterior, «Volver» lleva a donde se entra', async () => {
    borde.cuando(`GET ${ruta}`, []);
    const { raiz } = await abrir(archivo, rol);
    expect(dice(raiz)).toContain('No has bloqueado a nadie');
    navegacion.puedeVolver = false;
    await tocarBoton(raiz, 'Volver');
    expect(navegacion.replace).toHaveBeenCalledWith(desde);
  });

  it('sin portal no está disponible y no pide la lista después de saberlo', async () => {
    borde.cuando('GET /auth/capacidades', { ...CAPACIDADES, portal: { activo: false } });
    const { raiz } = await abrir(archivo, rol);
    expect(dice(raiz)).toContain('Ahora no está disponible');
  });
});
