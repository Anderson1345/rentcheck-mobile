// EA2-V, la cuenta: lo que falló contra el servidor de verdad con la respuesta perdida, y el perfil de quien no tiene celular.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Activar from '../../app/(auth)/activar';
import RegistroArrendador from '../../app/(auth)/registro-arrendador';
import RegistroInquilino from '../../app/(auth)/registro-inquilino';
import MiPerfil from '../../app/(inquilino)/mi-perfil';
import MisDatos from '../../app/(inquilino)/mis-datos';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { crearToken } from '../pruebas/crearToken';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, pulsar, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { servidor } from '../pruebas/servidor';
import type { DatosSesion } from '../sesion/tipos';

jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../cuenta/borrarLoGuardado', () => ({ borrarLoGuardado: jest.fn(async () => undefined) }));

const EXP = 4_102_444_800;
const usuario = { id: 'u1', nombre: 'Gloria Peña', correo: 'gloria@ejemplo.com' };
const inquilino: DatosSesion = { token: crearToken({ inquilinoId: 'u1', exp: EXP }), rol: 'inquilino', usuario };
const entro = {
  inquilino: { access_token: inquilino.token, inquilino: { ...usuario, telefono: null, creado_en: 'x' } },
  arrendador: {
    access_token: crearToken({ id: 'u1', exp: EXP }),
    arrendador: { ...usuario, telefono: '3', foto_cedula_nit_url: null, creado_en: 'x' },
  },
};
const fallo = (status: number, codigo: string) => new ErrorApi({ status, codigo, mensaje: 'x' });
const calma = () => act(async () => void (await new Promise((r) => setTimeout(r, 15))));
async function tocar(raiz: ReactTestRenderer, que: string) {
  const [nodo] = raiz.root.findAll((n) => n.props.testID === que && typeof n.props.onPress === 'function');
  if (nodo) await act(async () => nodo.props.onPress());
  else await pulsar(raiz, que);
  await calma();
}

beforeEach(() => {
  servidor.reiniciar();
  navegacion.reiniciar({});
  servidor.cuando('GET /legal/politica/version', { version: 'v2', vigente_desde: '2026-10-01', borrador: false, url: 'https://x.co' });
});

describe('crear la cuenta con la respuesta perdida', () => {
  async function llenar(raiz: ReactTestRenderer) {
    await escribirEn(raiz, 'Tu nombre completo', 'Gloria Peña');
    await escribirEn(raiz, 'Correo', 'gloria@ejemplo.com');
    await escribirEn(raiz, 'Contraseña', 'clave1234');
    await tocar(raiz, 'casilla-politica');
  }
  it.each(['arrendador', 'inquilino'] as const)('%s: al tocar otra vez entra a la cuenta que quedó creada', async (rol) => {
    const registro = `POST /auth/${rol}/registro`;
    servidor.cuando(registro, new ErrorSinConexion());
    const { raiz, controlador } = await renderizarPantalla(rol === 'arrendador' ? <RegistroArrendador /> : <RegistroInquilino />);
    await calma();
    await llenar(raiz);
    if (rol === 'arrendador') await escribirEn(raiz, 'Celular', '3001234567');
    await tocar(raiz, 'Crear mi cuenta');
    servidor.cuando(registro, fallo(409, 'CONFLICTO'));
    servidor.cuando(`POST /auth/${rol}/login`, entro[rol]);
    await tocar(raiz, 'Crear mi cuenta');
    expect(controlador.obtener().estado).toBe(rol);
  });
  it('un correo que ya tenía cuenta, sin nada perdido, no intenta entrar', async () => {
    servidor.cuando('POST /auth/inquilino/registro', fallo(409, 'CONFLICTO'));
    servidor.cuando('POST /auth/inquilino/login', entro.inquilino);
    const { raiz, controlador } = await renderizarPantalla(<RegistroInquilino />);
    await calma();
    await llenar(raiz);
    await tocar(raiz, 'Crear mi cuenta');
    expect(servidor.hechas('POST /auth/inquilino/login')).toHaveLength(0);
    expect(controlador.obtener().estado).toBe('anonimo');
  });
  it('con código: no dice que el código no sirve; entra', async () => {
    servidor.cuando('POST /auth/inquilino/validar-codigo', { requiere_inicio_sesion: false, mensaje: 'x', nombreInquilino: 'Gloria Peña' });
    const { raiz, controlador } = await renderizarPantalla(<Activar />);
    await escribirEn(raiz, 'Código que te dio tu arrendador', 'RC-AB3D-9KPX');
    await tocar(raiz, 'Ver mi contrato');
    await escribirEn(raiz, 'Correo', 'gloria@ejemplo.com');
    await escribirEn(raiz, 'Contraseña', 'clave1234');
    await escribirEn(raiz, 'Repite la contraseña', 'clave1234');
    await tocar(raiz, 'casilla-politica');
    servidor.cuando('POST /auth/inquilino/completar-registro', new ErrorSinConexion());
    await tocar(raiz, 'Crear mi cuenta');
    servidor.cuando('POST /auth/inquilino/completar-registro', fallo(404, 'NO_ENCONTRADO'));
    servidor.cuando('POST /auth/inquilino/login', entro.inquilino);
    await tocar(raiz, 'Crear mi cuenta');
    expect(controlador.obtener().estado).toBe('inquilino');
  });
});

describe('cerrar la cuenta con la respuesta perdida', () => {
  async function cerrar() {
    servidor.cuando('POST /cuenta/baja', new ErrorSinConexion());
    const pantalla = await renderizarPantalla(<MisDatos />, inquilino);
    await tocar(pantalla.raiz, 'casilla-entiendo');
    await escribirEn(pantalla.raiz, 'Tu contraseña', 'clave1234');
    await tocar(pantalla.raiz, 'boton-decision');
    return pantalla;
  }
  it('si ya no entra ni con su contraseña, dice que quedó cerrada', async () => {
    servidor.cuando('GET /avisos/preferencias', fallo(401, 'NO_AUTENTICADO'));
    servidor.cuando('POST /auth/inquilino/login', fallo(401, 'NO_AUTENTICADO'));
    const { controlador } = await cerrar();
    expect(controlador.obtener()).toMatchObject({ estado: 'anonimo', aviso: 'CUENTA_CERRADA' });
  });
  it.each([
    ['la sesión sigue sirviendo', {}, fallo(401, 'NO_AUTENTICADO')],
    ['la contraseña todavía entra', fallo(401, 'NO_AUTENTICADO'), entro.inquilino],
  ])('si %s, no dice que se cerró', async (_, sesion, login) => {
    servidor.cuando('GET /avisos/preferencias', sesion);
    servidor.cuando('POST /auth/inquilino/login', login);
    const { raiz, controlador } = await cerrar();
    expect(controlador.obtener().aviso).not.toBe('CUENTA_CERRADA');
    expect(textosDe(raiz).join(' ')).toContain('No sabemos si quedó guardado');
  });
});

it('quien creó su cuenta sin código no tiene celular y puede cambiar solo su nombre', async () => {
  servidor.cuando('GET /inquilino/perfil', { ...usuario, cedula: null, telefono: null, foto_cedula_url: null });
  servidor.cuando('PATCH /inquilino/perfil', { ...usuario, nombre: 'Gloria Inés Peña', cedula: null, telefono: null, foto_cedula_url: null });
  const { raiz } = await renderizarPantalla(<MiPerfil />, inquilino);
  await calma();
  await escribirEn(raiz, 'Nombre completo', 'Gloria Inés Peña');
  await tocar(raiz, 'Guardar cambios');
  expect(servidor.hechas('PATCH /inquilino/perfil')[0]?.cuerpo).toEqual({ nombre: 'Gloria Inés Peña' });
  expect(textosDe(raiz)).toContain('Cambios guardados.');
});
