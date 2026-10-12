// Registro de cortesía "un recordatorio al día por contrato" (P1-A2): solo la fecha (día de Bogotá) del
// último recordatorio, en el llavero del teléfono (expo-secure-store). No es una garantía legal.
import * as SecureStore from 'expo-secure-store';

import {
  guardarRecordatorio,
  leerRecordatorio,
  reiniciarRegistroEnMemoria,
  yaSeRecordoHoy,
} from '../registro';

jest.mock('expo-secure-store', () => {
  const datos = new Map<string, string>();
  return {
    __datos: datos,
    getItemAsync: jest.fn(async (clave: string) => datos.get(clave) ?? null),
    setItemAsync: jest.fn(async (clave: string, valor: string) => {
      datos.set(clave, valor);
    }),
  };
});

const almacen = SecureStore as unknown as {
  __datos: Map<string, string>;
  getItemAsync: jest.Mock;
  setItemAsync: jest.Mock;
};

beforeEach(() => {
  almacen.__datos.clear();
  almacen.getItemAsync.mockClear();
  almacen.setItemAsync.mockClear();
  reiniciarRegistroEnMemoria();
});

it('sin registro previo no hay recordatorio', async () => {
  expect(await leerRecordatorio('c1')).toBeNull();
  expect(await yaSeRecordoHoy('c1', '2026-10-02')).toBe(false);
});

it('guarda el día y lo lee de vuelta, por contrato', async () => {
  await guardarRecordatorio('c1', '2026-10-02');
  expect(await leerRecordatorio('c1')).toBe('2026-10-02');
  expect(await leerRecordatorio('c2')).toBeNull();
  expect(await yaSeRecordoHoy('c1', '2026-10-02')).toBe(true);
  expect(await yaSeRecordoHoy('c2', '2026-10-02')).toBe(false);
});

it('al día siguiente se puede volver a recordar', async () => {
  await guardarRecordatorio('c1', '2026-10-02');
  expect(await yaSeRecordoHoy('c1', '2026-10-03')).toBe(false);
});

it('la clave del llavero solo usa caracteres permitidos y guarda solo la fecha', async () => {
  await guardarRecordatorio('c1/ñ 2', '2026-10-02');
  const [clave, valor] = almacen.setItemAsync.mock.calls[0] as [string, string];
  expect(clave).toMatch(/^[A-Za-z0-9._-]+$/);
  expect(valor).toBe('2026-10-02');
});

it('si el llavero falla, se recuerda en memoria durante la sesión', async () => {
  almacen.setItemAsync.mockRejectedValueOnce(new Error('sin llavero'));
  almacen.getItemAsync.mockRejectedValueOnce(new Error('sin llavero'));
  await guardarRecordatorio('c1', '2026-10-02');
  expect(await leerRecordatorio('c1')).toBe('2026-10-02');
});

it('un valor corrupto en el llavero se ignora', async () => {
  almacen.__datos.set('rentcheck_recordatorio_c1', 'basura');
  expect(await leerRecordatorio('c1')).toBeNull();
});
