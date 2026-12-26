// EA1 A5: crear la cuenta sin código, aceptar la política, tus datos y cerrar la cuenta.
import { Alert, Linking, Text } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Bienvenida from '../../app/(auth)/index';
import RegistroArrendador from '../../app/(auth)/registro-arrendador';
import RegistroInquilino from '../../app/(auth)/registro-inquilino';
import MisDatosInquilino from '../../app/(inquilino)/mis-datos';
import TusDatosArrendador from '../../app/(arrendador)/tus-datos';
import { ErrorApi } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE, MENSAJES_ERROR } from '../api/errores';
import { guardarRecordatorio } from '../cobro/registro';
import { PuertaPolitica } from '../componentes/v6/cuenta/PuertaPolitica';
import { guardarLectorIa } from '../preferencias/lectorIa';
import { crearToken } from '../pruebas/crearToken';
import { navegacion } from '../pruebas/navegacion';
import { campoDe, escribirEn, pulsar, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { servidor } from '../pruebas/servidor';
import { crearControladorSesion } from '../sesion/controlador';
import type { DatosSesion } from '../sesion/tipos';

const mockLlavero = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockLlavero.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockLlavero.set(k, v),
  deleteItemAsync: async (k: string) => void mockLlavero.delete(k),
}));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'cache/',
  writeAsStringAsync: jest.fn(async () => undefined),
  deleteAsync: jest.fn(async () => undefined),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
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

const EXP = 4_102_444_800;
const arrendador: DatosSesion = {
  token: crearToken({ id: 'a1', exp: EXP }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};
const inquilino: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: EXP }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Gloria Peña', correo: 'gloria@ejemplo.com' },
};
const fallo = (status: number, codigo: string | null, mensaje: string, detalles?: unknown) =>
  new ErrorApi({ status, codigo, mensaje, detalles });
const espera = () => act(async () => void (await new Promise((r) => setTimeout(r, 15))));
const nodo = (raiz: ReactTestRenderer, testID: string, prop = 'onPress') =>
  raiz.root.find((n) => n.props.testID === testID && typeof n.props[prop] === 'function');
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => nodo(raiz, testID).props.onPress());
  await espera();
};

const POLITICA = {
  version: 'v2',
  vigente_desde: '2026-10-01',
  borrador: true,
  url: 'https://ejemplo.com/legal/politica',
};
const respuestaInquilino = {
  access_token: inquilino.token,
  inquilino: { ...inquilino.usuario, telefono: null, creado_en: '2026-10-02T00:00:00.000Z' },
  requiere_aceptar_politica: false,
};
let abrir: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  mockLlavero.clear();
  servidor.reiniciar();
  navegacion.reiniciar({});
  abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  servidor.cuando('GET /legal/politica/version', POLITICA);
});
afterEach(() => abrir.mockRestore());

describe('vivo en arriendo', () => {
  it('sin código lleva a crear la cuenta', async () => {
    const { raiz } = await renderizarPantalla(<Bienvenida />);
    await tocar(raiz, 'entrada-inquilino');
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Tengo un código', 'No tengo código']));
    await tocar(raiz, 'no-tengo-codigo');
    expect(navegacion.push).toHaveBeenCalledWith('/registro-inquilino');
  });

  async function llenar(raiz: ReactTestRenderer) {
    await escribirEn(raiz, 'Tu nombre completo', 'Gloria Peña');
    await escribirEn(raiz, 'Correo', 'Gloria@ejemplo.com');
    await escribirEn(raiz, 'Contraseña', 'clave1234');
  }

  it('sin aceptar la política no se manda nada; aceptándola, entra', async () => {
    servidor.cuando('POST /auth/inquilino/registro', respuestaInquilino);
    const { raiz, controlador } = await renderizarPantalla(<RegistroInquilino />);
    await espera();
    await llenar(raiz);
    await pulsar(raiz, 'Crear mi cuenta');
    await espera();
    expect(servidor.hechas('POST /auth/inquilino/registro')).toHaveLength(0);
    expect(textosDe(raiz)).toContain(
      'Para crear tu cuenta hace falta que aceptes la política de datos.',
    );
    await pulsar(raiz, 'Leer la política');
    expect(abrir).toHaveBeenCalledWith(POLITICA.url);
    await tocar(raiz, 'casilla-politica');
    await pulsar(raiz, 'Crear mi cuenta');
    await espera();
    expect(servidor.hechas('POST /auth/inquilino/registro')[0].cuerpo).toEqual({
      nombre: 'Gloria Peña',
      correo: 'gloria@ejemplo.com',
      contrasena: 'clave1234',
      acepta_politica: true,
      politica_version: 'v2',
    });
    expect(controlador.obtener().estado).toBe('inquilino');
  });

  it('si la política cambió mientras tanto se vuelve a preguntar, sin perder lo escrito', async () => {
    servidor.cuando(
      'POST /auth/inquilino/registro',
      fallo(409, 'POLITICA_DESACTUALIZADA', 'x', { version: 'v3' }),
    );
    const { raiz } = await renderizarPantalla(<RegistroInquilino />);
    await espera();
    await llenar(raiz);
    await tocar(raiz, 'casilla-politica');
    servidor.cuando('GET /legal/politica/version', { ...POLITICA, version: 'v3' });
    await pulsar(raiz, 'Crear mi cuenta');
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJES_ERROR.POLITICA_DESACTUALIZADA);
    expect(campoDe(raiz, 'Tu nombre completo')?.props.value).toBe('Gloria Peña');
    expect(nodo(raiz, 'casilla-politica', 'onCambiar').props.valor).toBe(false);
  });

  it('con un servidor viejo lo dice y deja entrar con código', async () => {
    servidor.cuando(
      'GET /legal/politica/version',
      fallo(404, null, 'Cannot GET /legal/politica/version'),
    );
    const { raiz } = await renderizarPantalla(<RegistroInquilino />);
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
    await pulsar(raiz, 'Tengo un código');
    expect(navegacion.replace).toHaveBeenCalledWith('/activar');
  });
});

describe('quien arrienda', () => {
  it('acepta al crear la cuenta y va en esa misma petición, sin volver a preguntar', async () => {
    servidor
      .cuando('POST /auth/arrendador/registro', {
        access_token: arrendador.token,
        arrendador: {
          ...arrendador.usuario,
          telefono: '3001234567',
          foto_cedula_nit_url: null,
          creado_en: '2026-10-02T00:00:00.000Z',
        },
      })
      .cuando('POST /cuenta/politica/aceptar', { version: 'v2', requiere_aceptar_politica: false });
    const { raiz } = await renderizarPantalla(<RegistroArrendador />);
    await espera();
    await escribirEn(raiz, 'Tu nombre completo', 'Marta Ríos');
    await escribirEn(raiz, 'Correo', 'marta@ejemplo.com');
    await escribirEn(raiz, 'Celular', '3001234567');
    await escribirEn(raiz, 'Contraseña', 'clave1234');
    await pulsar(raiz, 'Crear mi cuenta');
    await espera();
    expect(servidor.hechas('POST /auth/arrendador/registro')).toHaveLength(0);
    await tocar(raiz, 'casilla-politica');
    await pulsar(raiz, 'Crear mi cuenta');
    await espera();
    const enviados = servidor.hechas('POST /auth/arrendador/registro');
    expect(enviados).toHaveLength(1);
    expect(enviados[0].cuerpo).toMatchObject({ acepta_politica: true, politica_version: 'v2' });
    expect(servidor.hechas('POST /cuenta/politica/aceptar')).toHaveLength(0);
  });

  it('si la política cambió mientras tanto se vuelve a preguntar', async () => {
    servidor.cuando('POST /auth/arrendador/registro', fallo(409, 'POLITICA_DESACTUALIZADA', 'x'));
    const { raiz } = await renderizarPantalla(<RegistroArrendador />);
    await espera();
    await escribirEn(raiz, 'Tu nombre completo', 'Marta Ríos');
    await escribirEn(raiz, 'Correo', 'marta@ejemplo.com');
    await escribirEn(raiz, 'Celular', '3001234567');
    await escribirEn(raiz, 'Contraseña', 'clave1234');
    await tocar(raiz, 'casilla-politica');
    await pulsar(raiz, 'Crear mi cuenta');
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJES_ERROR.POLITICA_DESACTUALIZADA);
    await pulsar(raiz, 'Crear mi cuenta');
    await espera();
    expect(servidor.hechas('POST /auth/arrendador/registro')).toHaveLength(1);
  });

  it('con un servidor viejo no aparece la política y crea la cuenta como siempre', async () => {
    servidor
      .cuando('GET /legal/politica/version', fallo(404, null, 'Cannot GET /legal/politica/version'))
      .cuando('POST /auth/arrendador/registro', fallo(409, 'CONFLICTO', 'x'));
    const { raiz } = await renderizarPantalla(<RegistroArrendador />);
    await espera();
    expect(existe(raiz, 'casilla-politica')).toBe(false);
    await escribirEn(raiz, 'Tu nombre completo', 'Marta Ríos');
    await escribirEn(raiz, 'Correo', 'marta@ejemplo.com');
    await escribirEn(raiz, 'Celular', '3001234567');
    await escribirEn(raiz, 'Contraseña', 'clave1234');
    await pulsar(raiz, 'Crear mi cuenta');
    await espera();
    expect(servidor.hechas('POST /auth/arrendador/registro')).toHaveLength(1);
  });
});

const puerta = (rol: 'arrendador' | 'inquilino', requiere: boolean | undefined) => (
  <PuertaPolitica rol={rol} requiere={requiere} clavePerfil={['perfil']}>
    <Text>ADENTRO</Text>
  </PuertaPolitica>
);

describe('la puerta de la política', () => {
  it.each([false, undefined])('no aparece si el perfil dice %s', async (requiere) => {
    const { raiz } = await renderizarPantalla(puerta('inquilino', requiere), inquilino);
    await espera();
    expect(textosDe(raiz)).toEqual(['ADENTRO']);
  });

  it('se puede leer, aceptar con la casilla, o ir a tus datos y salir', async () => {
    servidor.cuando('POST /cuenta/politica/aceptar', {
      version: 'v2',
      requiere_aceptar_politica: false,
    });
    const { raiz, cliente, controlador } = await renderizarPantalla(
      puerta('inquilino', true),
      inquilino,
    );
    cliente.setQueryData(['perfil'], { nombre: 'Gloria', requiere_aceptar_politica: true });
    await espera();
    await pulsar(raiz, 'Leerla completa');
    expect(abrir).toHaveBeenCalledWith(POLITICA.url);
    expect(nodo(raiz, 'boton-decision').props.deshabilitado).toBe(true);
    await tocar(raiz, 'puerta-tus-datos');
    expect(existe(raiz, 'descargar-mis-datos')).toBe(true);
    await pulsar(raiz, 'Volver');
    await tocar(raiz, 'casilla-entiendo');
    await tocar(raiz, 'boton-decision');
    expect(servidor.hechas('POST /cuenta/politica/aceptar')[0].cuerpo).toEqual({ version: 'v2' });
    expect(cliente.getQueryData(['perfil'])).toEqual({
      nombre: 'Gloria',
      requiere_aceptar_politica: false,
    });
    await pulsar(raiz, 'Cerrar sesión');
    expect(controlador.obtener().estado).toBe('anonimo');
  });
});

describe('tus datos', () => {
  it('descarga: comparte el archivo y no deja copia', async () => {
    servidor.cuando('GET /cuenta/mis-datos', { rol: 'INQUILINO', cuenta: { nombre: 'Gloria' } });
    const { raiz, cliente } = await renderizarPantalla(<MisDatosInquilino />, inquilino);
    await tocar(raiz, 'descargar-mis-datos');
    expect(FileSystem.writeAsStringAsync).toHaveBeenCalledWith(
      'cache/mis-datos-rentcheck.json',
      expect.stringContaining('Gloria'),
    );
    expect(Sharing.shareAsync).toHaveBeenCalledTimes(1);
    expect(FileSystem.deleteAsync).toHaveBeenCalledWith('cache/mis-datos-rentcheck.json', {
      idempotent: true,
    });
    expect(JSON.stringify(cliente.getQueryCache().getAll().map((q) => q.state.data))).not.toContain('Gloria');
  });

  it('salir de los otros celulares pide confirmar y sigue aquí con la sesión nueva', async () => {
    const nuevo = crearToken({ inquilinoId: 'i1', exp: EXP - 1 });
    servidor.cuando('POST /cuenta/cerrar-sesiones', { access_token: nuevo });
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { raiz, controlador } = await renderizarPantalla(<MisDatosInquilino />, inquilino);
    await tocar(raiz, 'cerrar-otras-sesiones');
    expect(servidor.hechas('POST /cuenta/cerrar-sesiones')).toHaveLength(0);
    await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
    await espera();
    expect(controlador.obtenerToken()).toBe(nuevo);
    expect(controlador.obtener().estado).toBe('inquilino');
    expect(textosDe(raiz)).toContain('Listo. Tu sesión solo sigue abierta aquí.');
    alerta.mockRestore();
  });

  it('cerrar la cuenta: contraseña y casilla; una equivocada no cierra la sesión; al final no queda nada', async () => {
    await guardarRecordatorio('c1', '2026-10-02');
    await guardarLectorIa(false);
    mockLlavero.set('borrador_contrato_v1', '{}');
    mockLlavero.set('borrador_existente_v1', '{}');
    servidor.cuando('POST /cuenta/baja', fallo(403, 'CONTRASENA_INCORRECTA', 'x'));
    const { raiz, controlador } = await renderizarPantalla(<MisDatosInquilino />, inquilino);
    expect(campoDe(raiz, 'Tu contraseña')).toBeUndefined();
    await tocar(raiz, 'casilla-entiendo');
    expect(nodo(raiz, 'boton-decision').props.deshabilitado).toBe(true);
    await escribirEn(raiz, 'Tu contraseña', 'mala');
    await tocar(raiz, 'boton-decision');
    expect(textosDe(raiz)).toContain(MENSAJES_ERROR.CONTRASENA_INCORRECTA);
    expect(controlador.obtener().estado).toBe('inquilino');

    servidor.cuando('POST /cuenta/baja', { cuenta_cerrada: true });
    await escribirEn(raiz, 'Tu contraseña', 'buena123');
    await tocar(raiz, 'boton-decision');
    expect(servidor.hechas('POST /cuenta/baja')[1].cuerpo).toEqual({
      contrasena: 'buena123',
      entiendo: true,
    });
    expect(controlador.obtener()).toMatchObject({ estado: 'anonimo', aviso: 'CUENTA_CERRADA' });
    expect([...mockLlavero.keys()]).toEqual([]);
  });

  it('quien arrienda ve qué arriendos se lo impiden y puede abrirlos', async () => {
    servidor.cuando(
      'POST /cuenta/baja',
      fallo(409, 'TIENE_CONTRATOS_VIGENTES', 'x', {
        contratos: [
          { id: 'c1', unidad: 'Apto 302', estado: 'ACTIVO' },
          { id: 'c2', unidad: 'Local 1', estado: 'PROGRAMADO' },
        ],
      }),
    );
    const { raiz, controlador } = await renderizarPantalla(<TusDatosArrendador />, arrendador);
    await tocar(raiz, 'casilla-entiendo');
    await escribirEn(raiz, 'Tu contraseña', 'buena123');
    await tocar(raiz, 'boton-decision');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Apto 302', 'En curso', 'Local 1', 'Por empezar']),
    );
    expect(controlador.obtener().estado).toBe('arrendador');
    await tocar(raiz, 'vigente-c1');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/contrato/[id]',
      params: { id: 'c1' },
    });
  });
});

describe('cambiar de token sin cerrar la sesión', () => {
  const armar = async () => {
    const guardar = jest.fn(async () => undefined);
    const controlador = crearControladorSesion({
      almacen: { guardar, leer: async () => inquilino, borrar: async () => undefined },
      limpiarCache: () => undefined,
    });
    await controlador.arrancar();
    return { controlador, guardar };
  };

  it('un 401 del token viejo mientras llega el nuevo no la cierra, y el nuevo queda guardado', async () => {
    const { controlador, guardar } = await armar();
    const nuevo = crearToken({ inquilinoId: 'i1', exp: EXP - 1 });
    await controlador.renovarToken(async () => {
      controlador.alRecibir401(inquilino.token);
      return nuevo;
    });
    expect(controlador.obtener().estado).toBe('inquilino');
    expect(controlador.obtenerToken()).toBe(nuevo);
    expect(guardar).toHaveBeenCalledWith({ ...inquilino, token: nuevo });
  });

  it('si no llegó el nuevo y el viejo ya no sirve, la sesión se cierra', async () => {
    const { controlador } = await armar();
    await expect(
      controlador.renovarToken(async () => {
        controlador.alRecibir401(inquilino.token);
        throw new Error('sin red');
      }),
    ).rejects.toThrow('sin red');
    expect(controlador.obtener()).toMatchObject({ estado: 'anonimo', aviso: 'SESION_VENCIDA' });
  });

  it('si la sesión se cerró mientras tanto, el nuevo no la revive', async () => {
    const { controlador } = await armar();
    await controlador.renovarToken(async () => {
      await controlador.cerrarSesion();
      return crearToken({ inquilinoId: 'i1', exp: EXP - 1 });
    });
    expect(controlador.obtenerToken()).toBeNull();
  });
});
