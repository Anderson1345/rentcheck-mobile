// EA2-V, fotos de la entrega con mala señal: el servidor no reconoce una repetida, así que la app mira si quedó.
import { act } from 'react-test-renderer';

import Inventario from '../../app/(arrendador)/contrato/[id]/inventario';
import { ErrorSinConexion } from '../api/cliente';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { hayBoton, pulsar } from '../pruebas/pantallas';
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
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: async () => ({
    tipo: 'elegida',
    archivo: { uri: 'file:///sala.jpg', name: 'sala.jpg', type: 'image/jpeg' },
  }),
}));
jest.mock('../utilidades/comprobante', () => ({
  ...jest.requireActual('../utilidades/comprobante'),
  prepararFoto: async (foto: object) => foto,
}));

const { abrir, textos, cerrar, espera } = caminos({ '/contrato/[id]/inventario': ['arrendador', Inventario] });
const LISTA = 'GET /contratos/c1/fotos-inventario?momento=ENTREGA';
const SUBIR = 'POST /contratos/c1/fotos-inventario';
const guardada = (id: string, zona = 'Sala') => ({
  id,
  contrato_id: 'c1',
  unidad_id: 'u1',
  momento: 'ENTREGA',
  zona,
  creado_en: '2026-09-01T15:00:00.000Z',
  foto_url: null,
});

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
  servidor.cuando(LISTA, [guardada('vieja')]);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

async function conDos() {
  const raiz = await abrir({ pathname: '/contrato/[id]/inventario', params: { id: 'c1' } });
  await act(async () =>
    raiz.root.find((n) => n.props.accessibilityLabel === 'Sala' && typeof n.props.onPress === 'function' && 'dibujo' in n.props).props.onPress(),
  );
  for (let n = 0; n < 2; n += 1) {
    await pulsar(raiz, 'Elegir de la galería');
    await espera();
  }
  return raiz;
}

it('la respuesta se perdió pero quedó: sale de la cola y no se ofrece mandarla otra vez', async () => {
  let n = 0;
  servidor.cuando(SUBIR, () => {
    n += 1;
    servidor.cuando(LISTA, [guardada('vieja'), ...Array.from({ length: n }, (_, k) => guardada(`nueva${k}`))]);
    return new ErrorSinConexion();
  });
  const raiz = await conDos();
  await pulsar(raiz, 'Subir fotos');
  await espera();
  expect(textos(raiz)).toContain('3 fotos');
  expect(textos(raiz)).not.toContain('Puede haberse subido');
  expect(hayBoton(raiz, 'Reintentar')).toBe(false);
  expect(servidor.hechas(SUBIR)).toHaveLength(2);
});

it('de dos con la respuesta perdida solo quedó una: la otra se puede reintentar', async () => {
  let n = 0;
  servidor.cuando(SUBIR, () => {
    n += 1;
    if (n !== 2) servidor.cuando(LISTA, [guardada('vieja'), guardada('nueva1'), ...(n > 2 ? [guardada('nueva2')] : [])]);
    return new ErrorSinConexion();
  });
  const raiz = await conDos();
  await pulsar(raiz, 'Subir fotos');
  await espera();
  expect(textos(raiz)).toContain('Puede haberse subido');
  await pulsar(raiz, 'Reintentar');
  await espera();
  expect(servidor.hechas(SUBIR)).toHaveLength(3);
  expect(textos(raiz)).not.toContain('Puede haberse subido');
});
