// EA1C C1: entrar mientras el servidor despierta, que se caiga a mitad de uso, pagar o anotar un pago durante la caída,
// que no vuelva en 2 minutos y el límite de verdad. Pantallas, cliente y consultas reales; el borde es de mentira.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import LayoutArrendador from '../../app/(arrendador)/_layout';
import MePago from '../../app/(arrendador)/me-pago';
import Bienvenida from '../../app/(auth)/index';
import LayoutInquilino from '../../app/(inquilino)/_layout';
import ReportarPago from '../../app/(inquilino)/reportar-pago';
import { SelectorComprobante } from '../componentes/pagos/SelectorComprobante';
import { PantallaEntrar } from '../componentes/v6/acceso/PantallaEntrar';
import { clavesContratos } from '../consultas/contratos';
import { abrirApp, pasar, sesionDe } from '../pruebas/app';
import { borde, errorDelServidor, type PeticionBorde, type Tropiezo } from '../pruebas/borde';
import { llenar } from '../pruebas/datosApp';
import { cuentaDelMes, pagoEjemplo } from '../pruebas/datosPagos';
import { DESTINOS } from '../pruebas/destinos';
import { campoDe, hayBoton, pulsar, textosDe } from '../pruebas/pantallas';
import type { RolSesion } from '../sesion/tipos';

jest.mock('expo-router', () => jest.requireActual('../pruebas/app').routerConLayouts);
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-file-system/legacy', () => ({
  FileSystemUploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
  getInfoAsync: async () => ({ exists: true, size: 120_000 }),
  createUploadTask: (...a: unknown[]) =>
    jest.requireActual('../pruebas/borde').borde.tareaDeSubida(...a),
}));
jest.mock('../componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

jest.setTimeout(60_000);

const CONECTANDO = 'Estamos conectando';
const veces = (raiz: ReactTestRenderer, texto: string | RegExp) =>
  textosDe(raiz).filter((t) => (typeof texto === 'string' ? t.startsWith(texto) : texto.test(t))).length;
const hay = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID).length;
const ERRORES = /Demasiados intentos|Reintentar|Ocurrió un error|No hay conexión|tuvo un problema|No pudimos/;

/** Un servidor que cumple su palabra: la misma clave es el mismo pago. */
function cajaDePagos() {
  const pagos = new Map<string, unknown>();
  return {
    pagos,
    recibir: (p: PeticionBorde) => {
      const clave = p.clave ?? `sin-clave-${pagos.size}`;
      if (!pagos.has(clave)) {
        pagos.set(
          clave,
          pagoEjemplo(`n${pagos.size + 1}`, {
            estado: 'APROBADO',
            periodo: '2026-10-01T00:00:00.000Z',
            periodo_cuenta: cuentaDelMes('PAGADO'),
          }),
        );
      }
      return pagos.get(clave);
    },
  };
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-02T17:00:00Z') });
  borde.reiniciar();
  llenar(borde);
});
afterEach(() => jest.useRealTimers());

describe('sin sesión, con el servidor dormido', () => {
  it('la bienvenida no espera a nadie: ni mensaje ni error', async () => {
    borde.caer(429);
    const { raiz } = await abrirApp({ pantalla: <Bienvenida /> });
    await pasar(130);
    expect({ mensajes: veces(raiz, CONECTANDO), errores: veces(raiz, ERRORES) }).toEqual({
      mensajes: 0,
      errores: 0,
    });
  });

  it.each(['arrendador', 'inquilino'] as RolSesion[])(
    '%s: entrar espera, lo dice una vez bajo el botón y entra al despertar',
    async (rol) => {
      const ruta = `POST /auth/${rol}/login`;
      const { token, usuario } = sesionDe(rol);
      borde
        .cuando(ruta, { access_token: token, [rol]: usuario })
        .tropezar(429, 429, 429, 502);
      const { raiz, controlador } = await abrirApp({ pantalla: <PantallaEntrar rol={rol} /> });
      await act(async () => campoDe(raiz, 'Correo')?.props.onChangeText('marta@ejemplo.com'));
      await act(async () => campoDe(raiz, 'Contraseña')?.props.onChangeText('Clave12345'));
      await pulsar(raiz, 'Entrar');
      await pasar(3);
      expect(textosDe(raiz)).toContain('Conectando…');
      expect({ mensajes: veces(raiz, CONECTANDO), errores: veces(raiz, ERRORES) }).toEqual({
        mensajes: 1,
        errores: 0,
      });
      await pasar(60);
      expect(borde.hechas(ruta)).toHaveLength(1);
      expect(controlador.obtener()).toMatchObject({ estado: rol });
    },
  );
});

describe('se cae a mitad de uso', () => {
  it('los datos se quedan, una barra lo dice una vez y se va sola al volver', async () => {
    const { raiz, cliente } = await abrirApp(DESTINOS.pagosArrendador, { despierto: true });
    await pasar(1);
    expect(textosDe(raiz)).toContain('Zoe');
    borde.caer(502);
    await act(async () => void cliente.invalidateQueries({ queryKey: clavesContratos.todos }));
    await pasar(10);
    expect(textosDe(raiz)).toContain('Zoe');
    expect({ barras: hay(raiz, 'barra-conectando'), mensajes: veces(raiz, CONECTANDO) }).toEqual({
      barras: 1,
      mensajes: 1,
    });
    expect(veces(raiz, ERRORES)).toBe(0);
    borde.despertar();
    await pasar(40);
    expect({ mensajes: veces(raiz, CONECTANDO), errores: veces(raiz, ERRORES) }).toEqual({
      mensajes: 0,
      errores: 0,
    });
  });
});

const ANOTAR = 'POST /contratos/c1/pagos';
const REPORTAR = 'POST /pagos';

const flujos = {
  'anotar un pago': {
    ruta: ANOTAR,
    boton: 'Anotar el pago',
    listo: /quedó pagado$/,
    abrir: async () => {
      const app = await abrirApp(
        { rol: 'arrendador', grupo: LayoutArrendador, nombre: 'me-pago', pantalla: <MePago />, params: { contratoId: 'c1' } },
        { despierto: true },
      );
      await pasar(1);
      const medio = app.raiz.root.findAll(
        (n) => typeof n.props.onPress === 'function' && n.props.accessibilityLabel === 'Transferencia',
      )[0];
      await act(async () => medio.props.onPress());
      return app;
    },
  },
  'reportar un pago': {
    ruta: REPORTAR,
    boton: 'Enviar a tu arrendador',
    listo: /Listo, ya lo enviaste/,
    abrir: async () => {
      const app = await abrirApp(
        { rol: 'inquilino', grupo: LayoutInquilino, nombre: 'reportar-pago', pantalla: <ReportarPago />, params: { contratoId: 'c1' } },
        { despierto: true },
      );
      await pasar(1);
      await act(async () =>
        app.raiz.root.findByType(SelectorComprobante).props.onCambio({
          uri: 'file:///comprobante.jpg',
          name: 'comprobante.jpg',
          type: 'image/jpeg',
          nombreVisible: 'Foto',
        }),
      );
      return app;
    },
  },
};

describe.each(Object.entries(flujos))('%s durante la caída', (_nombre, { ruta, boton, listo, abrir }) => {
  it('con el 429 del borde se envía solo al despertar, una vez', async () => {
    const caja = cajaDePagos();
    borde.cuando(ruta, caja.recibir);
    const { raiz } = await abrir();
    borde.tropezar(429, 429, 429);
    await pulsar(raiz, boton);
    await pasar(3);
    expect(textosDe(raiz)).toContain('Conectando…');
    expect(veces(raiz, CONECTANDO)).toBe(1);
    await pasar(60);
    expect(veces(raiz, listo)).toBeGreaterThan(0);
    expect(borde.recibidas(ruta)).toHaveLength(1);
    expect(caja.pagos.size).toBe(1);
  });

  it.each(['502-atendida', 'cortada-atendida', 502, 503, 504, 'sin-red', 'cuelga'] as Tropiezo[])(
    'con «%s» no se reenvía solo; repetirlo lleva la misma clave y queda un pago',
    async (tropiezo) => {
      const caja = cajaDePagos();
      borde.cuando(ruta, caja.recibir);
      const { raiz } = await abrir();
      borde.tropezar(tropiezo);
      await pulsar(raiz, boton);
      await pasar(90);
      expect(borde.hechas(ruta)).toHaveLength(1);
      expect(veces(raiz, listo)).toBe(0);
      expect(hayBoton(raiz, boton)).toBe(true);

      await pulsar(raiz, boton);
      await pasar(10);
      const claves = borde.hechas(ruta).map((p) => p.clave);
      expect(claves).toHaveLength(2);
      expect(claves[0]).toBeTruthy();
      expect(claves[1]).toBe(claves[0]);
      expect(caja.pagos.size).toBe(1);
      expect(veces(raiz, listo)).toBeGreaterThan(0);
    },
  );
});

describe('no vuelve en 2 minutos', () => {
  it.each([
    ['sin nada a la vista: el mensaje del centro', DESTINOS.contratos, 'No pudimos traer tus contratos'],
    ['varios bloques fallan a la vez: un solo mensaje', DESTINOS.pagosArrendador, 'No pudimos traer'],
    ['quien vive ahí', DESTINOS.misPagos, 'No pudimos traer'],
  ])('%s', async (_caso, destino, mensaje) => {
    borde.caer(429);
    const { raiz } = await abrirApp(destino);
    await pasar(125);
    expect({
      noCargo: veces(raiz, mensaje),
      conectando: veces(raiz, CONECTANDO),
      botones: veces(raiz, 'Probar otra vez'),
      reintentar: veces(raiz, 'Reintentar'),
    }).toEqual({ noCargo: 1, conectando: 0, botones: 1, reintentar: 0 });

    borde.despertar().olvidar();
    await pulsar(raiz, 'Probar otra vez');
    await pasar(5);
    expect(textosDe(raiz)).toContain(destino.cargada);
    expect(veces(raiz, 'No pudimos')).toBe(0);
    // Todo lo que falló se pidió, y una sola vez cada cosa.
    const rutas = borde.peticiones.map((p) => `${p.metodo} ${p.ruta}`);
    expect(new Set(rutas).size).toBe(rutas.length);
    expect(rutas.length).toBeGreaterThan(2);
  });

  it('con datos a la vista: se quedan, con una barra y «Probar otra vez»', async () => {
    const { raiz, cliente } = await abrirApp(DESTINOS.pagosArrendador, { despierto: true });
    await pasar(1);
    borde.caer('sin-red');
    await act(async () => void cliente.invalidateQueries({ queryKey: clavesContratos.todos }));
    await pasar(130);
    expect(textosDe(raiz)).toContain('Zoe');
    expect({ barras: hay(raiz, 'barra-sin-conexion'), botones: veces(raiz, 'Probar otra vez') }).toEqual({
      barras: 1,
      botones: 1,
    });
    borde.despertar();
    await pulsar(raiz, 'Probar otra vez');
    await pasar(5);
    expect(hay(raiz, 'barra-sin-conexion')).toBe(0);
  });
});

describe('el límite de verdad', () => {
  it('«Demasiados intentos seguidos» sale con DEMASIADAS_SOLICITUDES, y no se insiste', async () => {
    borde.cuando('GET /contratos', errorDelServidor(429, 'DEMASIADAS_SOLICITUDES'));
    const { raiz } = await abrirApp(DESTINOS.contratos, { despierto: true });
    await pasar(30);
    expect(veces(raiz, 'Demasiados intentos seguidos')).toBe(1);
    expect(veces(raiz, CONECTANDO)).toBe(0);
    expect(borde.hechas('GET /contratos')).toHaveLength(1);
  });
});

describe('con el servidor despierto', () => {
  // Antes, Pagos pedía además un estado de cuenta por persona (hasta 12).
  it.each([
    // Los inmuebles solo se piden si todavía no hay unidades (EA2-V).
    // Y desde EA3, si hay portal: sin él no se pide nada más.
    ['panel', 4],
    ['inmuebles', 5],
    ['pagosArrendador', 4],
    ['contratos', 4],
    ['cuentaArrendador', 2],
    // Una más desde EA2: si alguien tomó su invitación, también espera su respuesta aquí.
    // Y una más en las cuatro desde EA3: las pestañas preguntan si hay portal (GET /auth/capacidades, cada 5 minutos).
    ['miPanel', 10],
    ['misPagos', 6],
    ['arreglos', 4],
    ['cuentaInquilino', 3],
  ] as const)('%s: %d peticiones, sin preguntar ni esperar', async (destino, cuantas) => {
    const { raiz } = await abrirApp(DESTINOS[destino], { despierto: true });
    await pasar(1);
    const rutas = borde.peticiones.map((p) => `${p.metodo} ${p.ruta}`);
    if (process.env.VER_PETICIONES) console.log(destino, rutas);
    expect(rutas).toHaveLength(cuantas);
    expect(rutas).not.toContain('GET /legal/politica/version');
    expect(rutas.filter((r) => /^GET \/contratos\/.*estado-cuenta/.test(r))).toEqual([]);
    expect(borde.maximo).toBeLessThanOrEqual(6);
    expect(textosDe(raiz)).toContain(DESTINOS[destino].cargada);
  });
});
