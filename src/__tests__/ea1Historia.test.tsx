// EA1 A10: la historia del arriendo y el cierre de un mes, para los dos roles.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import AlDia from '../../app/(arrendador)/contrato/[id]/al-dia';
import CierreArrendador from '../../app/(arrendador)/contrato/[id]/cierre';
import HistoriaArrendador from '../../app/(arrendador)/contrato/[id]/historia';
import CierreInquilino from '../../app/(inquilino)/mi-contrato/[id]/cierre';
import HistoriaInquilino from '../../app/(inquilino)/mi-contrato/[id]/historia';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import type { CierreMes, EntradaHistoria } from '../api/historia';
import { destinoDeEntrada, dibujoDeEntrada, SIN_REGISTRO, todoPagado } from '../historia/textos';
import { crearToken } from '../pruebas/crearToken';
import { alDiaEjemplo, contratoDeServicios, servicioEjemplo } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { hayBoton, pulsar, renderizarPantalla, textosDe } from '../pruebas/pantallas';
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
const cierreEjemplo = (extra: Partial<CierreMes> = {}): CierreMes => ({
  contrato_id: 'c1',
  mes: '2026-09',
  arriendo: alDiaEjemplo().arriendo,
  pagos: [
    {
      id: 'g1',
      monto_centavos: 130_000_000,
      fecha: '2026-09-04',
      estado: 'APROBADO',
      medio: 'TRANSFERENCIA',
      registrado_por: 'INQUILINO',
      con_comprobante: true,
      recibo: 12,
    },
  ],
  servicios: [servicioEjemplo({ estado: 'PAGADO', valor_centavos: 5_130_000, con_comprobante: true })],
  arreglos: [],
  desacuerdos: [],
  huella: 'k1',
  conformes: {
    arrendador: { estado: 'SIN_RESPONDER', aceptado_en: null },
    inquilino: { estado: 'VIGENTE', aceptado_en: '2026-10-01T15:00:00.000Z' },
  },
  aviso: null,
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
      .cuando(`GET ${DE[rol]}/historia?limite=20&grupo=ARREGLOS`, { items: [], siguiente_cursor: null })
      .cuando(`GET ${DE[rol]}/meses/2026-09/cierre`, cierreEjemplo());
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
      pathname: '/mi-contrato/[id]/cierre',
      params: { id: 'c1', mes: '2026-09' },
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

describe('el cierre del mes', () => {
  const ACEPTAR = `POST ${DE.arrendador}/meses/2026-09/cierre/conforme`;

  it('dice cómo quedó cada cosa y quién está de acuerdo', async () => {
    const { raiz } = await montar(<CierreArrendador />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Así cerró septiembre',
        'Pagado el 4 de septiembre de 2026, recibo 12',
        'Pagado, con comprobante',
        'Ese mes no se pidió ninguno',
        'Todo pagado',
        'Falta tu respuesta',
        'De acuerdo, 1 de octubre de 2026',
      ]),
    );
    const conforme = cierreEjemplo({
      conformes: {
        arrendador: { estado: 'VIGENTE', aceptado_en: '2026-10-02T15:00:00.000Z' },
        inquilino: { estado: 'VIGENTE', aceptado_en: '2026-10-01T15:00:00.000Z' },
      },
    });
    servidor.cuando(ACEPTAR, () => {
      servidor.cuando(`GET ${DE.arrendador}/meses/2026-09/cierre`, conforme);
      return conforme;
    });
    await act(async () => {
      nodo(raiz, 'de-acuerdo').props.onPress();
      nodo(raiz, 'de-acuerdo').props.onPress();
    });
    await espera();
    expect(servidor.hechas(ACEPTAR).map((l) => l.cuerpo)).toEqual([{ huella: 'k1' }]);
    expect(existe(raiz, 'de-acuerdo')).toBe(false);
  });

  it('CIERRE_CAMBIO: vuelve a mostrarlo y solo acepta lo que se vio', async () => {
    servidor.cuando(ACEPTAR, (l: { cuerpo: { huella: string } }) =>
      l.cuerpo.huella === 'k2' ? cierreEjemplo() : fallo(409, 'CIERRE_CAMBIO'),
    );
    const { raiz } = await montar(<CierreArrendador />);
    await espera();
    servidor.cuando(
      `GET ${DE.arrendador}/meses/2026-09/cierre`,
      cierreEjemplo({
        huella: 'k2',
        arriendo: { ...alDiaEjemplo().arriendo, estado: 'FALTA', pagado_centavos: 0 },
      }),
    );
    await tocar(raiz, 'de-acuerdo');
    expect(textos(raiz)).toContain('Míralo otra vez');
    expect(textos(raiz)).toContain('Sin pagar');
    expect(existe(raiz, 'sello-cierre')).toBe(false);
    await tocar(raiz, 'de-acuerdo');
    expect(servidor.hechas(ACEPTAR).map((l) => l.cuerpo)).toEqual([{ huella: 'k1' }, { huella: 'k2' }]);
  });

  it('si cambió después de aceptarlo, lo dice y se puede volver a responder', async () => {
    servidor.cuando(
      `GET ${DE.inquilino}/meses/2026-09/cierre`,
      cierreEjemplo({
        aviso: 'Cambió después de que lo aceptaron.',
        conformes: {
          arrendador: { estado: 'SIN_RESPONDER', aceptado_en: null },
          inquilino: { estado: 'CAMBIO', aceptado_en: '2026-10-01T15:00:00.000Z' },
        },
      }),
    );
    const { raiz } = await montar(<CierreInquilino />, 'inquilino');
    await espera();
    expect(textos(raiz)).toContain('Cambió después de que lo aceptaron.');
    expect(textos(raiz)).toContain('Estuviste de acuerdo el 1 de octubre de 2026, pero después algo cambió');
    expect(textos(raiz)).toContain('Estoy de acuerdo con el cambio');
    await pulsar(raiz, 'Algo no está bien');
    await tocar(raiz, 'corregir-LUZ');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/servicio',
      params: { id: 'c1', servicio: 'LUZ', mes: '2026-09' },
    });
  });

  it('el sello solo sale si todo está pagado y nada quedó por aclarar', () => {
    const desacuerdo = { id: 'd1', tipo: 'NO_LO_RECIBI' as const, pago_id: 'g1', servicio: null };
    expect(todoPagado(cierreEjemplo())).toBe(true);
    expect(todoPagado(cierreEjemplo({ desacuerdos: [{ ...desacuerdo, abierto: true }] }))).toBe(false);
    expect(todoPagado(cierreEjemplo({ servicios: [servicioEjemplo()] }))).toBe(false);
    expect(
      todoPagado(cierreEjemplo({ servicios: [servicioEjemplo({ estado: 'POR_CONFIRMAR' })] })),
    ).toBe(false);
  });

  it('un mes que no ha terminado lo explica', async () => {
    servidor.cuando(`GET ${DE.arrendador}/meses/2026-09/cierre`, fallo(400, 'MES_SIN_TERMINAR'));
    const { raiz } = await montar(<CierreArrendador />);
    await espera();
    expect(textos(raiz)).toContain('El mes todavía no termina');
  });

  it('el PDF que falla lo dice y se puede reintentar', async () => {
    (descargarConSesionYCompartir as jest.Mock).mockRejectedValueOnce(new ErrorTimeout());
    const { raiz } = await montar(<CierreArrendador />);
    await espera();
    await tocar(raiz, 'descargar-pdf');
    await tocar(raiz, 'descargar-pdf');
    expect(descargarConSesionYCompartir).toHaveBeenCalledTimes(2);
    expect(descargarConSesionYCompartir).toHaveBeenLastCalledWith(
      '/contratos/c1/meses/2026-09/cierre/pdf',
      'cierre-2026-09.pdf',
      'Descargar en PDF',
    );
  });

  it('desde el tablero, el cierre es el del último mes terminado', async () => {
    navegacion.reiniciar({ id: 'c1' });
    servidor.cuando('GET /contratos/c1/al-dia', alDiaEjemplo());
    const { raiz } = await montar(<AlDia />);
    await espera();
    expect(textos(raiz)).toContain('Cómo cerró septiembre');
    await tocar(raiz, 'cierre-mes');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/cierre',
      params: { id: 'c1', mes: '2026-09' },
    });
  });
});
