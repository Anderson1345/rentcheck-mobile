// EA1C C1: el cliente de la API cuando el servidor de Render está dormido. Corre el cliente real contra un borde de
// mentira (src/pruebas/borde.ts): tres 429 de texto con `x-render-routing`, un 502 con HTML y después el servidor.
import { crearClienteApi, pudoLlegar } from '../api/cliente';
import { crearConexion } from '../api/conexion';
import { mensajeDeError } from '../api/errores';
import { borde, errorDelServidor } from '../pruebas/borde';

const crear = () =>
  crearClienteApi({
    baseUrl: 'https://api.prueba.test',
    fetchImpl: borde.fetch,
    obtenerToken: () => 'token-de-prueba',
    conexion: crearConexion(),
  });

const pasar = (segundos: number) => jest.advanceTimersByTimeAsync(segundos * 1000);

/** Cómo terminó una promesa, sin dejarla suelta. */
function seguir<T>(promesa: Promise<T>) {
  const fin: { valor?: T; error?: unknown; listo: boolean } = { listo: false };
  promesa.then(
    (valor) => Object.assign(fin, { valor, listo: true }),
    (error: unknown) => Object.assign(fin, { error, listo: true }),
  );
  return fin;
}

beforeEach(() => {
  jest.useFakeTimers();
  borde.reiniciar();
});
afterEach(() => jest.useRealTimers());

describe('el servidor dormido', () => {
  it('tres 429 del borde y un 502 con HTML: la lectura espera y llega con los datos', async () => {
    borde.cuando('GET /contratos', [{ id: 'c1' }]).tropezar(429, 429, 429, 502);
    const contratos = seguir(crear().get('/contratos'));
    await pasar(120);
    expect(contratos).toEqual({ listo: true, valor: [{ id: 'c1' }] });
  });

  it('un 429 del borde no se cuenta como «demasiados intentos»', async () => {
    borde.caer(429);
    const contratos = seguir(crear().get('/contratos'));
    await pasar(130);
    expect(contratos.listo).toBe(true);
    expect(mensajeDeError(contratos.error)).not.toMatch(/Demasiados intentos/);
  });

  it('«Demasiados intentos seguidos» sale con el código del servidor', async () => {
    borde.cuando('GET /contratos', errorDelServidor(429, 'DEMASIADAS_SOLICITUDES'));
    const contratos = seguir(crear().get('/contratos'));
    await pasar(1);
    expect(mensajeDeError(contratos.error)).toMatch(/Demasiados intentos/);
  });
});

describe('una sola llamada para despertarlo', () => {
  const PREGUNTA = 'GET /legal/politica/version';

  it('diez pantallas piden a la vez: pregunta una, sin token, con las pausas acordadas; las demás esperan', async () => {
    const inicio = Date.now();
    borde.caer(429);
    const cliente = crear();
    const rutas = Array.from({ length: 10 }, (_, i) => `/r${i}`);
    rutas.forEach((r, i) => borde.cuando(`GET ${r}`, i));
    const todas = rutas.map((r) => seguir(cliente.get(r)));
    await pasar(80);
    expect(borde.peticiones.map((p) => `${p.metodo} ${p.ruta}`)).toEqual(Array(6).fill(PREGUNTA));
    expect(borde.peticiones.every((p) => p.token === null)).toBe(true);
    // 0, +5, +10, +15, +20, +25 s, más lo que tarda cada respuesta.
    expect(borde.peticiones.map((p) => Math.round((p.en - inicio) / 1000))).toEqual([
      0, 5, 15, 30, 50, 75,
    ]);
    borde.despertar();
    await pasar(25);
    expect(todas.map((t) => t.valor)).toEqual(rutas.map((_, i) => i));
    expect(borde.maximo).toBe(6);
  });

  it('a los 2 minutos se cansa, y lo siguiente vuelve a preguntar', async () => {
    borde.caer(503).cuando('GET /contratos', []);
    const cliente = crear();
    const primera = seguir(cliente.get('/contratos'));
    await pasar(119);
    expect(primera.listo).toBe(false);
    await pasar(1);
    expect(primera.error).toMatchObject({ status: 503, pudoLlegar: false });
    borde.despertar();
    const segunda = seguir(cliente.get('/contratos'));
    await pasar(1);
    expect(segunda.valor).toEqual([]);
  });

  it('despierto: ni pregunta ni espera; tras 10 minutos sin respuesta vuelve a preguntar', async () => {
    borde.cuando('GET /contratos', []);
    const cliente = crear();
    seguir(cliente.get('/contratos'));
    await pasar(1);
    borde.olvidar();
    seguir(cliente.get('/contratos'));
    await pasar(9 * 60);
    seguir(cliente.get('/contratos'));
    await pasar(1);
    expect(borde.hechas(PREGUNTA)).toHaveLength(0);
    expect(borde.hechas('GET /contratos')).toHaveLength(2);
    await pasar(10 * 60 + 1);
    seguir(cliente.get('/contratos'));
    await pasar(1);
    expect(borde.hechas(PREGUNTA)).toHaveLength(1);
  });

  it('nunca van más de 6 a la vez, y todas llegan', async () => {
    const cliente = crear();
    seguir(cliente.get('/legal/politica/version'));
    await pasar(1);
    const rutas = Array.from({ length: 20 }, (_, i) => `/r${i}`);
    rutas.forEach((r, i) => borde.cuando(`GET ${r}`, i));
    const todas = rutas.map((r) => seguir(cliente.get(r)));
    await pasar(2);
    expect(borde.maximo).toBe(6);
    expect(todas.every((t) => t.listo && t.error === undefined)).toBe(true);
  });
});

describe('qué se reenvía solo', () => {
  const despierto = async () => {
    const cliente = crear();
    seguir(cliente.get('/legal/politica/version'));
    await pasar(1);
    return cliente;
  };

  it.each([429, 502, 503, 504, 'sin-red', 'cuelga'] as const)('una lectura, con «%s»', async (t) => {
    borde.cuando('GET /contratos', ['c1']);
    const cliente = await despierto();
    borde.tropezar(t);
    const r = seguir(cliente.get('/contratos'));
    await pasar(90);
    expect(r).toEqual({ listo: true, valor: ['c1'] });
  });

  it('una escritura con el 429 del borde: llega una vez', async () => {
    borde.cuando('POST /pagos', { id: 'p1' });
    const cliente = await despierto();
    borde.tropezar(429, 429);
    const r = seguir(cliente.post('/pagos', { a: 1 }));
    await pasar(30);
    expect(r.valor).toEqual({ id: 'p1' });
    expect(borde.recibidas('POST /pagos')).toHaveLength(1);
  });

  it.each([502, 503, 504, 'sin-red', 'cuelga', '502-atendida', 'cortada-atendida'] as const)(
    'una escritura con «%s»: sale una sola vez y se dice que pudo quedar',
    async (t) => {
      borde.cuando('POST /pagos', { id: 'p1' });
      const cliente = await despierto();
      borde.tropezar(t);
      const r = seguir(cliente.post('/pagos', { a: 1 }));
      await pasar(150);
      expect(borde.hechas('POST /pagos')).toHaveLength(1);
      expect(pudoLlegar(r.error)).toBe(true);
    },
  );
});
