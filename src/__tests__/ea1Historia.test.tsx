// EA1 A10: la historia del arriendo, para los dos roles. El cierre de un mes está en ea1cMes.test.tsx.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import HistoriaArrendador from '../../app/(arrendador)/contrato/[id]/historia';
import HistoriaInquilino from '../../app/(inquilino)/mi-contrato/[id]/historia';
import { ErrorApi } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import type { EntradaHistoria } from '../api/historia';
import { destinoDeEntrada, dibujoDeEntrada, SIN_REGISTRO } from '../historia/textos';
import { crearToken } from '../pruebas/crearToken';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';
import type { DatosSesion } from '../sesion/tipos';
import { descargarConSesionYCompartir } from '../utilidades/documentos';

jest.mock('../utilidades/documentos', () => ({
  ...jest.requireActual('../utilidades/documentos'),
  descargarConSesionYCompartir: jest.fn(async () => undefined),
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
jest.mock('../componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

const sesionDe = (rol: 'arrendador' | 'inquilino'): DatosSesion => ({
  token: crearToken({ id: 'x1', exp: 4_102_444_800 }),
  rol,
  usuario: { id: 'x1', nombre: 'Quien Mira', correo: 'mira@ejemplo.com' },
});
const montar = (pantalla: React.ReactElement, rol: 'arrendador' | 'inquilino' = 'arrendador') =>
  renderizarPantalla(pantalla, sesionDe(rol));
const fallo = (status: number, codigo: string | null, mensaje = 'x', detalles?: object) =>
  new ErrorApi({ status, codigo, mensaje, detalles } as ConstructorParameters<typeof ErrorApi>[0]);
const espera = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
const nodo = (raiz: ReactTestRenderer, testID: string, prop = 'onPress') =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof n.props[prop] === 'function')[0];
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => nodo(raiz, testID).props.onPress());
  await espera();
};
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;
const textos = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');

const DE = { arrendador: '/contratos/c1', inquilino: '/inquilino/contratos/c1' };
const entrada = (extra: Partial<EntradaHistoria> = {}): EntradaHistoria => ({
  id: 'h1',
  tipo: 'PAGO_REPORTADO',
  grupo: 'PAGOS',
  reconstruido: false,
  dia: '2026-10-01',
  ocurrido_en: '2026-10-01T15:00:00.000Z',
  actor: 'INQUILINO',
  medio: 'APP',
  texto: 'Se reportó un pago de $1.300.000 de octubre de 2026.',
  pago_id: 'g1',
  solicitud_id: null,
  antes: null,
  despues: null,
  agrupados: null,
  ...extra,
});
beforeEach(() => {
  fijarReloj();
  jest.clearAllMocks();
  servidor.reiniciar();
  navegacion.reiniciar({ id: 'c1', mes: '2026-09' });
  for (const rol of ['arrendador', 'inquilino'] as const) {
    servidor
      .cuando(`GET ${DE[rol]}`, contratoDeServicios[rol])
      .cuando(`GET ${DE[rol]}/historia?limite=20`, {
        items: [
          entrada(),
          entrada({
            id: 'h2',
            tipo: 'CONTRATO_CREADO',
            grupo: 'CONTRATO',
            reconstruido: true,
            ocurrido_en: null,
            actor: null,
            medio: null,
            dia: '2026-08-15',
            texto: 'Se guardó el arriendo.',
            pago_id: null,
          }),
        ],
        siguiente_cursor: 'z 1',
      })
      .cuando(`GET ${DE[rol]}/historia?limite=20&cursor=z%201`, {
        items: [entrada({ id: 'h3', texto: 'Empezó el arriendo.', actor: 'SISTEMA', pago_id: null })],
        siguiente_cursor: null,
      })
      .cuando(`GET ${DE[rol]}/historia?limite=20&grupo=ARREGLOS`, { items: [], siguiente_cursor: null });
  }
});
afterEach(restaurarReloj);

describe('la historia', () => {
  it('quien arrienda: quién lo hizo, lo que no se sabe se dice, y tocar abre esa cosa', async () => {
    const { raiz } = await montar(<HistoriaArrendador />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Tu arriendo con Julián', 'Apto 202. Julián ve esta misma historia', 'Julián', SIN_REGISTRO]),
    );
    await tocar(raiz, 'entrada-h1');
    expect(navegacion.push).toHaveBeenCalledWith({ pathname: '/pago/[id]', params: { id: 'g1' } });
  });

  it('quien vive ahí ve la misma, y su pago abre su pantalla', async () => {
    const { raiz } = await montar(<HistoriaInquilino />, 'inquilino');
    await espera();
    expect(textos(raiz)).toContain('Rodrigo ve esta misma historia');
    expect(textosDe(raiz)).toContain('Tú');
    await tocar(raiz, 'entrada-h1');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/enviado/[id]',
      params: { id: 'g1', contratoId: 'c1' },
    });
  });

  it('de a páginas y con filtro; el PDF es de lo que se está viendo', async () => {
    const { raiz } = await montar(<HistoriaArrendador />);
    await espera();
    await tocar(raiz, 'ver-mas-historia');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Se guardó el arriendo.', 'Empezó el arriendo.']),
    );
    expect(existe(raiz, 'ver-mas-historia')).toBe(false);
    await tocar(raiz, 'descargar-pdf');
    expect(descargarConSesionYCompartir).toHaveBeenLastCalledWith(
      '/contratos/c1/historia/pdf',
      'historia-del-arriendo.pdf',
      'Descargar en PDF',
    );
    await act(async () => nodo(raiz, 'filtro-historia', 'onCambiar').props.onCambiar('ARREGLOS'));
    await espera();
    expect(textos(raiz)).toContain('De esto no hay nada todavía');
  });

  it('si falla la página siguiente, lo que ya se veía sigue ahí', async () => {
    servidor.cuando(`GET ${DE.arrendador}/historia?limite=20&cursor=z%201`, fallo(500, null));
    const { raiz } = await montar(<HistoriaArrendador />);
    await espera();
    await tocar(raiz, 'ver-mas-historia');
    expect(textosDe(raiz)).toContain('Se guardó el arriendo.');
    expect(hayBoton(raiz, 'Reintentar')).toBe(true);
  });

  it('un servidor viejo lo dice claro', async () => {
    servidor.cuando(`GET ${DE.arrendador}/historia?limite=20`, fallo(404, null, 'Cannot GET /x'));
    const { raiz } = await montar(<HistoriaArrendador />);
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });

  it('a dónde lleva cada cosa, y una que la app no conoce no lleva a ninguna parte', () => {
    const arriendo = { rol: 'inquilino' as const, contratoId: 'c1', inmuebleId: null, unidadId: 'u1' };
    const de = (extra: Partial<EntradaHistoria>) =>
      destinoDeEntrada(entrada({ pago_id: null, ...extra }), arriendo);
    expect(de({ tipo: 'CIERRE_ACEPTADO', despues: { mes: '2026-09' } })).toEqual({
      pathname: '/mi-contrato/[id]/mes/[periodo]',
      params: { id: 'c1', periodo: '2026-09' },
    });
    expect(de({ tipo: 'PARTE_DADA', despues: { factura: 'r1', servicio: 'AGUA', mes: '2026-09' } })).toEqual({
      pathname: '/mi-contrato/[id]/parte',
      params: { id: 'c1', facturaId: 'r1' },
    });
    expect(de({ tipo: 'FACTURA_SUBIDA', despues: { servicio: 'LUZ', mes: '2026-09' } })).toEqual({
      pathname: '/mi-contrato/[id]/servicio',
      params: { id: 'c1', servicio: 'LUZ', mes: '2026-09' },
    });
    // Los enlaces y la ficha son de quien arrienda.
    expect(de({ tipo: 'ENLACE_CREADO' })).toBeNull();
    expect(de({ tipo: 'FICHA_CAMBIADA' })).toBeNull();
    expect(de({ tipo: 'COSA_NUEVA' as never })).toBeNull();
    expect(dibujoDeEntrada('COSA_NUEVA' as never)).toBe('cuaderno');
  });
});
