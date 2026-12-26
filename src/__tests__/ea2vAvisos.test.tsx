// EA2-V, avisos: con muchos, los que faltan por leer pueden no estar en lo primero que se carga.
import Avisos from '../../app/(arrendador)/alertas-arrendador';
import type { Alerta } from '../api/alertas';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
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

const { abrir, textos, cerrar, espera } = caminos({ '/alertas-arrendador': ['arrendador', Avisos] });
const aviso = (id: string, leida: boolean): Alerta => ({
  id,
  tipo: 'PAGO_REPORTADO',
  mensaje: `Aviso ${id}`,
  leida,
  creado_en: '2026-10-01T15:00:00.000Z',
  factura_id: null,
  recurso: null,
});

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

it('no dice «Estás al día» si los que faltan por leer son de más atrás: los trae', async () => {
  servidor
    .cuando('GET /alertas/feed?limite=20', { items: [aviso('nuevo', true)], siguiente_cursor: 'c2', no_leidas: 1 })
    .cuando('GET /alertas/feed?limite=20&cursor=c2', { items: [aviso('viejo', false)], siguiente_cursor: null, no_leidas: 1 });
  const raiz = await abrir('/alertas-arrendador');
  await espera();
  expect(textos(raiz)).toContain('Aviso viejo');
  expect(textos(raiz)).not.toContain('Estás al día');
});

it('si de verdad no falta ninguno, lo dice sin pedir más', async () => {
  servidor.cuando('GET /alertas/feed?limite=20', { items: [aviso('nuevo', true)], siguiente_cursor: 'c2', no_leidas: 0 });
  const raiz = await abrir('/alertas-arrendador');
  expect(textos(raiz)).toContain('Ya los leíste todos');
  expect(servidor.hechas('GET /alertas/feed?limite=20&cursor=c2')).toHaveLength(0);
});

it('con una página llena de leídos, trae hasta tener varios sin leer', async () => {
  const pagina = (desde: number, leida: (n: number) => boolean) =>
    Array.from({ length: 20 }, (_, n) => aviso(`${desde + n}`, leida(n)));
  servidor
    .cuando('GET /alertas/feed?limite=20', { items: pagina(0, (n) => n > 0), siguiente_cursor: 'c2', no_leidas: 21 })
    .cuando('GET /alertas/feed?limite=20&cursor=c2', { items: pagina(20, () => false), siguiente_cursor: 'c3', no_leidas: 21 });
  const raiz = await abrir('/alertas-arrendador');
  await espera();
  expect(textos(raiz)).toContain('Aviso 39');
  expect(textos(raiz)).toContain('Cargar más');
});
