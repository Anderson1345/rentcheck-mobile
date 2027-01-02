import { ErrorApi, ErrorDespertando, ErrorSinConexion } from '../../api/cliente';
import { escribirMensaje, type Mensaje } from '../../api/conversaciones';
import { mandarMensaje, reintentarMensajes } from '../enviar';
import { empezarMensaje, escribirEnCharla, leerEnEspera, olvidarCharlas, ponerSoloLeer, quitarPorEnviar, reconocerEnviados } from '../memoria';

jest.mock('../../api/conversaciones', () => ({ escribirMensaje: jest.fn() }));
const escribir = escribirMensaje as jest.MockedFunction<typeof escribirMensaje>;

const ROL = 'inquilino' as const;
const ID = 'c1';
const mensaje = (texto: string, id = texto): Mensaje => ({ id, mio: true, texto, borrado: false, creado_en: '2026-10-02T15:00:00Z' });
const error = (status: number, codigo: string) => new ErrorApi({ status, codigo, mensaje: codigo });
const llegaron: string[] = [];
const alTerminar = jest.fn();
const al = { alLlegar: (m: Mensaje) => void llegaron.push(m.texto), alTerminar };
const espera = () => leerEnEspera(ROL, ID);
const textos = () => espera().porEnviar.map((m) => `${m.texto}:${m.estado}`);
const correr = () => jest.advanceTimersByTimeAsync(0);
const claves = () => escribir.mock.calls.map(([, , texto, clave]) => [texto, clave]);

beforeEach(() => {
  jest.useFakeTimers();
  olvidarCharlas();
  llegaron.length = 0;
  alTerminar.mockReset();
  escribir.mockReset();
  escribir.mockImplementation(async (_r, _i, texto) => mensaje(texto));
});
afterEach(() => jest.useRealTimers());

it('sale de inmediato como «enviando», vacía la caja y termina quitándolo', async () => {
  escribirEnCharla(ROL, ID, 'Hola');
  mandarMensaje(ROL, ID, ' Hola ', al);
  expect(textos()).toEqual(['Hola:enviando']);
  expect(espera().escrito).toBe('');
  await correr();
  expect(llegaron).toEqual(['Hola']);
  expect(textos()).toEqual([]);
  expect(alTerminar).toHaveBeenCalledTimes(1);
});

it('varios seguidos salen de a uno y en orden', async () => {
  const sueltas: (() => void)[] = [];
  escribir.mockImplementation((_r, _i, texto) => new Promise((listo) => sueltas.push(() => listo(mensaje(texto)))));
  mandarMensaje(ROL, ID, 'Uno', al);
  mandarMensaje(ROL, ID, 'Dos', al);
  expect(escribir).toHaveBeenCalledTimes(1);
  sueltas[0]();
  await correr();
  expect(escribir).toHaveBeenCalledTimes(2);
  sueltas[1]();
  await correr();
  expect(llegaron).toEqual(['Uno', 'Dos']);
});

it('si falla, los de atrás esperan con él; al reintentar cada uno va con su misma clave', async () => {
  escribir.mockRejectedValueOnce(new ErrorSinConexion());
  mandarMensaje(ROL, ID, 'Uno', al);
  mandarMensaje(ROL, ID, 'Dos', al);
  await correr();
  expect(textos()).toEqual(['Uno:fallo', 'Dos:fallo']);
  expect(espera().porEnviar.map((m) => m.incierto)).toEqual([true, false]);
  reintentarMensajes(ROL, ID, al);
  await correr();
  expect(llegaron).toEqual(['Uno', 'Dos']);
  const [[, primera], [, otraVez], [, deDos]] = claves();
  expect(otraVez).toBe(primera);
  expect(deDos).not.toBe(primera);
});

it('escribir otro también reintenta el que faltaba, primero', async () => {
  escribir.mockRejectedValueOnce(new ErrorDespertando({ status: 429, pudoLlegar: false }));
  mandarMensaje(ROL, ID, 'Uno', al);
  await correr();
  expect(espera().porEnviar[0].incierto).toBe(false);
  mandarMensaje(ROL, ID, 'Dos', al);
  await correr();
  expect(llegaron).toEqual(['Uno', 'Dos']);
});

it('la misma clave en proceso: espera y repite, sin decir nada', async () => {
  escribir.mockRejectedValueOnce(error(409, 'SOLICITUD_EN_PROCESO'));
  mandarMensaje(ROL, ID, 'Uno', al);
  await correr();
  expect(textos()).toEqual(['Uno:enviando']);
  await jest.advanceTimersByTimeAsync(2_000);
  expect(llegaron).toEqual(['Uno']);
});

it('NO_PUEDES_ESCRIBIR deja todo sin salir y solo para leer', async () => {
  escribir.mockRejectedValue(error(409, 'NO_PUEDES_ESCRIBIR'));
  mandarMensaje(ROL, ID, 'Uno', al);
  mandarMensaje(ROL, ID, 'Dos', al);
  await correr();
  expect(textos()).toEqual(['Uno:rechazado', 'Dos:rechazado']);
  expect(espera().soloLeer).toBe(true);
  reintentarMensajes(ROL, ID, al);
  await correr();
  expect(escribir).toHaveBeenCalledTimes(1);
  ponerSoloLeer(ROL, ID, false);
  expect(espera().soloLeer).toBe(false);
});

it('uno que el servidor no acepta no detiene a los demás y se puede quitar', async () => {
  escribir.mockRejectedValueOnce(error(400, 'VALIDACION'));
  mandarMensaje(ROL, ID, 'Mal', al);
  mandarMensaje(ROL, ID, 'Bien', al);
  await correr();
  expect(llegaron).toEqual(['Bien']);
  expect(textos()).toEqual(['Mal:rechazado']);
  quitarPorEnviar(ROL, ID, espera().porEnviar[0].clave);
  expect(textos()).toEqual([]);
});

describe('el refresco ya lo trajo', () => {
  it('quita el primero que dice lo mismo, y solo si ya se había intentado', async () => {
    escribir.mockRejectedValueOnce(new ErrorSinConexion());
    mandarMensaje(ROL, ID, 'Ok', al);
    await correr();
    mandarMensaje(ROL, ID, 'Ok', { ...al, alLlegar: () => undefined });
    await correr();
    expect(textos()).toEqual([]);
    escribir.mockReturnValue(new Promise(() => undefined));
    mandarMensaje(ROL, ID, 'Va', al);
    mandarMensaje(ROL, ID, 'Va', al);
    // El segundo no ha salido: no puede ser el que llegó.
    reconocerEnviados(ROL, ID, [mensaje('Va', 'a'), mensaje('Va', 'b')]);
    expect(textos()).toEqual(['Va:enviando']);
    reconocerEnviados(ROL, ID, [{ ...mensaje('Va', 'c'), mio: false }]);
    expect(textos()).toEqual(['Va:enviando']);
  });
});

it('al cerrar la sesión no queda nada, y lo que respondan después ya no es de nadie', async () => {
  let soltar = (_: Mensaje) => undefined as void;
  escribir.mockImplementation(() => new Promise((listo) => (soltar = listo)));
  escribirEnCharla(ROL, 'otra', 'a medias');
  mandarMensaje(ROL, ID, 'Uno', al);
  mandarMensaje(ROL, ID, 'Dos', al);
  olvidarCharlas();
  soltar(mensaje('Uno'));
  await correr();
  expect(escribir).toHaveBeenCalledTimes(1);
  expect(llegaron).toEqual([]);
  expect(alTerminar).not.toHaveBeenCalled();
  expect(leerEnEspera(ROL, 'otra').escrito).toBe('');
});

it('un texto empezado no borra lo que ya había, ni se repite', () => {
  empezarMensaje(ROL, ID, 'Hay algo mal:');
  expect(espera().escrito).toBe('Hay algo mal:');
  escribirEnCharla(ROL, ID, 'Estaba diciendo que');
  empezarMensaje(ROL, ID, 'Hay algo mal:');
  empezarMensaje(ROL, ID, 'Hay algo mal:');
  expect(espera().escrito).toBe('Estaba diciendo que\nHay algo mal:');
});
