// EA2-V, arreglos: decir que sigue dañado con mala señal.
import Detalle from '../../app/(arrendador)/mantenimiento/[id]';
import Sigue from '../../app/(inquilino)/solicitud/[id]/sigue';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { arregloEa2 } from '../pruebas/datosEa2';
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

const { abrir, textos, cerrar, espera } = caminos({
  '/solicitud/[id]/sigue': ['inquilino', Sigue],
  '/mantenimiento/[id]': ['arrendador', Detalle],
});
const RESPONDER = 'POST /inquilino/solicitudes/s1/respuesta';
const falta = new ErrorApi({ status: 409, codigo: 'ARREGLO_NO_RESUELTO', mensaje: 'x' });

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
  servidor.cuando('GET /inquilino/solicitudes/s1', {
    id: 's1',
    descripcion: 'Se tapó el sifón',
    urgencia: 'MEDIO',
    estado: 'RESUELTO',
    adjunto_url: null,
    adjunto_tipo: null,
    contrato_id: 'c1',
    creado_en: '2026-09-20T15:00:00.000Z',
    actualizado_en: '2026-09-21T15:00:00.000Z',
    seguimientos: [],
    cobros: [],
  });
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

async function decirlo() {
  const raiz = await abrir({ pathname: '/solicitud/[id]/sigue', params: { id: 's1' } });
  await escribirEn(raiz, 'Cuenta qué pasa', 'Volvió a taparse');
  const boton = () => raiz.root.findAll((n) => typeof n.props.titulo === 'string' && n.props.titulo.startsWith('Decírselo a') && n.props.onPress)[0].props.titulo as string;
  return { raiz, tocar: async () => (await pulsar(raiz, boton()), await espera()) };
}

it('llegó pero la respuesta se perdió: al repetir no dice que todavía no está listo, vuelve', async () => {
  servidor.cuando(RESPONDER, new ErrorSinConexion());
  const { raiz, tocar } = await decirlo();
  await tocar();
  expect(textos(raiz)).toContain('No sabemos si quedó guardado');
  servidor.cuando(RESPONDER, falta);
  await tocar();
  expect(navegacion.back).toHaveBeenCalledTimes(1);
});
it('si de verdad no está listo, lo dice', async () => {
  servidor.cuando(RESPONDER, falta);
  const { raiz, tocar } = await decirlo();
  await tocar();
  expect(textos(raiz)).toContain('Todavía no han dicho que el arreglo quedó listo.');
  expect(navegacion.back).not.toHaveBeenCalled();
});

describe('el arreglo de quien arrienda dice desde cuándo', () => {
  const ver = async (cambios: object) => {
    const base = { creado_en: new Date().toISOString(), estado: 'PENDIENTE' as const };
    servidor.cuando('GET /solicitudes-mantenimiento/s1', arregloEa2({ ...base, ...cambios }));
    return textos(await abrir({ pathname: '/mantenimiento/[id]', params: { id: 's1' } }));
  };
  it('empieza con mayúscula', async () => {
    expect(await ver({ urgencia: 'MEDIO' })).toMatch(/(^|[^,] )Hoy( |$)/);
  });
  it('después de «Urgente» sigue en minúscula', async () => {
    const dice = await ver({ urgencia: 'ALTO' });
    expect(dice).toContain('Urgente');
    expect(dice).toContain(', hoy');
  });
});
