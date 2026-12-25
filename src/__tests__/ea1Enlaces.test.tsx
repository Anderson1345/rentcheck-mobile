// EA1 A4: los enlaces privados, de la pantalla al servidor (de mentira): crearlos, verlos y anularlos.
import { Alert, Share } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Enlaces from '../../app/(arrendador)/enlaces';
import PagoDetalle from '../../app/(arrendador)/pago/[id]';
import ReciboDelPago from '../../app/(arrendador)/pago/[id]/recibo';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import type { Enlace } from '../api/enlaces';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import { crearToken } from '../pruebas/crearToken';
import { desacuerdoEjemplo, pagoEjemplo } from '../pruebas/datosPagos';
import { navegacion } from '../pruebas/navegacion';
import { hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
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
jest.mock('../componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

const fallo = (status: number, codigo: string | null, mensaje: string, detalles?: unknown) =>
  new ErrorApi({ status, codigo, mensaje, detalles });

const URL_PRIVADA = 'https://ejemplo.com/e/SECRETO123';
const enlace = (id: string, extra: Partial<Enlace> = {}): Enlace => ({
  id,
  proposito: 'VER_RECIBO',
  estado: 'VIGENTE',
  contrato: { id: 'c1', inquilino_nombre: 'Camilo Pardo', unidad_nombre: 'Apto 302' },
  pago: {
    id: 'p1',
    monto_centavos: 100_000_000,
    periodo: '2026-10-01T00:00:00.000Z',
    concepto: 'CANON',
  },
  creado_en: '2026-10-02T15:00:00.000Z',
  vence_en: '2026-10-09T15:00:00.000Z',
  anulado_en: null,
  respondido_en: null,
  respuesta: null,
  ...extra,
});
const anotado = (extra: object = {}) =>
  pagoEjemplo('p1', {
    estado: 'APROBADO',
    situacion: 'CONFIRMADO',
    quien_anoto: 'ARRENDADOR',
    ...extra,
  });
const CREAR = 'POST /pagos/p1/enlaces';

let compartir: jest.SpyInstance;
beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  navegacion.reiniciar({ id: 'p1' });
  compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  servidor
    .cuando('GET /pagos/p1', anotado())
    .cuando('GET /pagos?estado=PENDIENTE', [])
    .cuando('GET /pagos/p1/recibo', {
      etiqueta: 'R-000042',
      numero: 42,
      emitido_en: '2026-10-02T15:00:00.000Z',
      hash_sha256: 'a'.repeat(64),
      url_verificacion: 'https://ejemplo.com/v/1',
      url_firmada: null,
    })
    .cuando(CREAR, { ...enlace('e1'), url: URL_PRIVADA });
});
afterEach(() => {
  compartir.mockRestore();
  restaurarReloj();
});

const montar = (pantalla: React.ReactElement) => renderizarPantalla(pantalla, sesion);
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => {
    raiz.root.find((n) => n.props.testID === testID && typeof n.props.onPress === 'function').props.onPress();
  });
};
const espera = () => act(async () => void (await new Promise((r) => setTimeout(r, 10))));
const existe = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID).length > 0;

describe('enviar por enlace', () => {
  it('crea uno, abre compartir de una vez y la dirección se olvida al cerrar', async () => {
    const { raiz, cliente } = await montar(<ReciboDelPago />);
    await espera();
    await tocar(raiz, 'enviar-por-enlace');
    await tocar(raiz, 'enlace-VER_RECIBO');
    await espera();
    expect(servidor.hechas(CREAR)[0].cuerpo).toEqual({ proposito: 'VER_RECIBO' });
    expect(compartir).toHaveBeenCalledTimes(1);
    expect(compartir.mock.calls[0][0].message).toContain(URL_PRIVADA);
    expect(compartir.mock.calls[0][0].message).toContain('Hola, Camilo. Aquí está el recibo de octubre');
    // No se ve, no se navega con ella y no queda en la caché.
    expect(textosDe(raiz).join('|')).not.toContain('SECRETO123');
    expect(JSON.stringify(cliente.getQueryCache().getAll().map((q) => q.state.data))).not.toContain('SECRETO123');
    expect(JSON.stringify(navegacion.push.mock.calls)).not.toContain('SECRETO123');
    await tocar(raiz, 'compartir-enlace');
    expect(compartir).toHaveBeenCalledTimes(2);
    expect(servidor.hechas(CREAR)).toHaveLength(1);
  });

  it('pedir que responda solo se ofrece si falta su respuesta', async () => {
    const { raiz } = await montar(<ReciboDelPago />);
    await espera();
    await tocar(raiz, 'enviar-por-enlace');
    expect(existe(raiz, 'enlace-RESPONDER_PAGO')).toBe(true);
    await act(async () => raiz.unmount());

    servidor.cuando('GET /pagos/p1', anotado({ quien_anoto: 'INQUILINO' }));
    const otra = await montar(<ReciboDelPago />);
    await espera();
    await tocar(otra.raiz, 'enviar-por-enlace');
    expect(existe(otra.raiz, 'enlace-VER_RECIBO')).toBe(true);
    expect(existe(otra.raiz, 'enlace-RESPONDER_PAGO')).toBe(false);
  });

  it('sin respuesta no se crea otro a ciegas; con un servidor viejo lo dice', async () => {
    servidor.cuando(CREAR, new ErrorTimeout());
    const { raiz } = await montar(<ReciboDelPago />);
    await espera();
    await tocar(raiz, 'enviar-por-enlace');
    const fila = raiz.root.find(
      (n) => n.props.testID === 'enlace-VER_RECIBO' && typeof n.props.onPress === 'function',
    );
    await act(async () => {
      fila.props.onPress();
      fila.props.onPress();
    });
    await espera();
    expect(servidor.hechas(CREAR)).toHaveLength(1);
    expect(compartir).not.toHaveBeenCalled();
    servidor.cuando(CREAR, fallo(404, null, 'Cannot POST /pagos/p1/enlaces'));
    await tocar(raiz, 'enlace-VER_RECIBO');
    await espera();
    expect(textosDe(raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });
});

describe('los enlaces que enviaste', () => {
  it('por estado, con quién, para qué, cuándo vence y qué respondieron; uno desconocido no tumba la lista', async () => {
    servidor.cuando('GET /enlaces', [
      enlace('e1'),
      enlace('e2', { proposito: 'RESPONDER_PAGO', estado: 'RESPONDIDO', respuesta: 'NO_FUE_ASI' }),
      enlace('e3', { estado: 'VENCIDO' }),
      enlace('e4', { estado: 'ALGO_NUEVO' as never, proposito: 'OTRO' as never, pago: null }),
    ]);
    const { raiz } = await montar(<Enlaces />);
    await espera();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Todavía abren',
        'Recibo de octubre',
        'Para Camilo, Apto 302. Vence el 9 de octubre de 2026',
        '¿Está bien el pago de octubre?',
        'Para Camilo, Apto 302. Se respondió desde el enlace: no fue así',
        'Ya no abren',
        'Enlace',
      ]),
    );
  });

  it('anular pide confirmación y se quita de los que abren', async () => {
    let anulado = false;
    servidor
      .cuando('GET /enlaces', () => [enlace('e1', anulado ? { estado: 'ANULADO' } : {})])
      .cuando('POST /enlaces/e1/anular', () => {
        anulado = true;
        return enlace('e1', { estado: 'ANULADO' });
      });
    const alerta = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    const { raiz } = await montar(<Enlaces />);
    await espera();
    const boton = raiz.root.find(
      (n) =>
        n.props.accessibilityLabel === 'Anular el enlace. Recibo de octubre' &&
        typeof n.props.onPress === 'function' &&
        n.props.titulo === 'Anular',
    );
    await act(async () => boton.props.onPress());
    expect(servidor.hechas('POST /enlaces/e1/anular')).toHaveLength(0);
    await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
    await espera();
    expect(servidor.hechas('POST /enlaces/e1/anular')).toHaveLength(1);
    expect(existe(raiz, 'enlaces-abiertos')).toBe(false);
    expect(textosDe(raiz)).toContain('Para Camilo, Apto 302. Lo anulaste, ya no abre');
    alerta.mockRestore();
  });

  it('vacío y servidor viejo', async () => {
    servidor.cuando('GET /enlaces', []);
    const { raiz } = await montar(<Enlaces />);
    await espera();
    expect(textosDe(raiz)).toContain('Aún no has enviado enlaces');
    await act(async () => raiz.unmount());
    servidor.cuando('GET /enlaces', fallo(404, null, 'Cannot GET /enlaces'));
    const vieja = await montar(<Enlaces />);
    await espera();
    expect(textosDe(vieja.raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });
});

describe('una respuesta desde el enlace no lleva nombre', () => {
  it('en el pago', async () => {
    servidor.cuando(
      'GET /pagos/p1',
      anotado({ respuesta_inquilino: 'CONFIRMO', respondido_medio: 'ENLACE' }),
    );
    const { raiz } = await montar(<PagoDetalle />);
    await espera();
    expect(textosDe(raiz)).toContain('Se respondió desde el enlace que está bien.');
    expect(textosDe(raiz).join('|')).not.toContain('Camilo dijo');
    expect(hayBoton(raiz, 'Ver el recibo')).toBe(true);
  });

  it('en un desacuerdo', async () => {
    const base = desacuerdoEjemplo({ tipo: 'NO_LO_ENTREGUE', abierto_por: 'INQUILINO' });
    servidor.cuando(
      'GET /pagos/p1',
      anotado({
        situacion: 'EN_DESACUERDO',
        respuesta_inquilino: 'NO_FUE_ASI',
        respondido_medio: 'ENLACE',
        desacuerdo: {
          ...base,
          versiones: base.versiones.map((v) => (v.autor === 'INQUILINO' ? { ...v, medio: 'ENLACE' } : v)),
        },
      }),
    );
    const { raiz } = await montar(<PagoDetalle />);
    await espera();
    expect(textosDe(raiz)).toContain('Se respondió desde el enlace');
    expect(textosDe(raiz)).not.toContain('Camilo dice');
  });
});
