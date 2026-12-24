// Borrador del contrato nuevo (RD5-5, decisión 6): uno solo, en el llavero cifrado, de un solo usuario.
import * as SecureStore from 'expo-secure-store';

import {
  borrarBorrador,
  CLAVE_BORRADOR,
  guardarBorrador,
  leerBorrador,
  MAX_BYTES_BORRADOR,
  suscribirBorrador,
} from '../borrador';
import { borradorInicial } from '../esquemas';

jest.mock('expo-secure-store', () => {
  const datos = new Map<string, string>();
  return {
    __datos: datos,
    getItemAsync: jest.fn(async (c: string) => datos.get(c) ?? null),
    setItemAsync: jest.fn(async (c: string, v: string) => void datos.set(c, v)),
    deleteItemAsync: jest.fn(async (c: string) => void datos.delete(c)),
  };
});

const llavero = (SecureStore as unknown as { __datos: Map<string, string> }).__datos;

const DATOS = {
  ...borradorInicial('2026-10-02'),
  inmuebleId: 'i1',
  unidadId: 'u1',
  plantilla: 'VIVIENDA_URBANA_LEY_820' as const,
  nombre: 'Camilo Pardo',
  documento: '1020304050',
  telefono: '3001234567',
  canonCentavos: 180_000_000,
  diaPago: '5',
  formaPago: 'Transferencia',
  datosRecaudo: 'Llave Bre-B: 3105550101',
  fechaFin: '2027-10-01',
};
const BORRADOR = { paso: 2, datos: DATOS, canonEditado: true, inicioManual: false };

beforeEach(() => {
  llavero.clear();
  jest.clearAllMocks();
});

describe('borrador del contrato', () => {
  it('guarda y lee el mismo borrador, con versión e id del arrendador, en la clave v1', async () => {
    expect(await guardarBorrador('a1', BORRADOR)).toBe('GUARDADO');
    expect(CLAVE_BORRADOR).toBe('borrador_contrato_v1');
    const crudo = JSON.parse(llavero.get(CLAVE_BORRADOR) as string);
    expect(crudo).toMatchObject({ version: 2, arrendadorId: 'a1', paso: 2 });
    expect(await leerBorrador('a1')).toEqual(BORRADOR);
  });

  it('sin borrador no hay nada', async () => {
    expect(await leerBorrador('a1')).toBeNull();
  });

  it('pesa menos de 2 KB; si no cabe, no se guarda y el anterior se conserva', async () => {
    await guardarBorrador('a1', BORRADOR);
    const antes = llavero.get(CLAVE_BORRADOR) as string;
    const bytes = encodeURIComponent(antes).replace(/%[0-9A-F]{2}/g, '_').length;
    expect(bytes).toBeLessThan(MAX_BYTES_BORRADOR);
    const enorme = { ...BORRADOR, datos: { ...DATOS, condiciones: 'ñ'.repeat(1100) } };
    expect(await guardarBorrador('a1', enorme)).toBe('DEMASIADO_GRANDE');
    expect(llavero.get(CLAVE_BORRADOR)).toBe(antes);
  });

  it('el de otro usuario se ignora y se borra', async () => {
    await guardarBorrador('a1', BORRADOR);
    expect(await leerBorrador('a2')).toBeNull();
    expect(llavero.has(CLAVE_BORRADOR)).toBe(false);
  });

  it.each([
    ['de otra versión', JSON.stringify({ version: 3, arrendadorId: 'a1', paso: 1, datos: DATOS, canonEditado: false, inicioManual: false })],
    ['ilegible', '{no es json'],
    ['con un paso imposible', JSON.stringify({ version: 1, arrendadorId: 'a1', paso: 9, datos: DATOS, canonEditado: false, inicioManual: false })],
    ['de seis pasos con un paso que no existía', JSON.stringify({ version: 1, arrendadorId: 'a1', paso: 6, datos: DATOS, canonEditado: false, inicioManual: false })],
    ['sin datos', JSON.stringify({ version: 1, arrendadorId: 'a1', paso: 1 })],
  ])('uno %s se ignora y se borra', async (_nombre, texto) => {
    llavero.set(CLAVE_BORRADOR, texto);
    expect(await leerBorrador('a1')).toBeNull();
    expect(llavero.has(CLAVE_BORRADOR)).toBe(false);
  });

  it.each([
    [0, 0],
    [1, 1],
    [2, 2],
    [3, 3],
    [4, 4],
    // «Revisar» era el sexto; ahora es el octavo.
    [5, 7],
  ])('uno guardado con seis pasos en el paso %i abre en el %i, con todos sus datos', async (paso, destino) => {
    const datos = {
      ...DATOS,
      depositoCentavos: 90_000_000,
      datosFiador: 'Pedro Ruiz, C.C. 10.202, firma como codeudor solidario',
      condiciones: 'Se aceptan mascotas pequeñas.\nNo se fuma adentro.',
    };
    llavero.set(
      CLAVE_BORRADOR,
      JSON.stringify({ version: 1, arrendadorId: 'a1', paso, datos, canonEditado: true, inicioManual: true, delAsistente: 'k' }),
    );
    expect(await leerBorrador('a1')).toEqual({
      paso: destino, datos, canonEditado: true, inicioManual: true, delAsistente: 'k',
    });
    expect(llavero.has(CLAVE_BORRADOR)).toBe(true);
  });

  it('borrar lo quita y avisa a quien esté mirando; guardar también', async () => {
    const oyente = jest.fn();
    const baja = suscribirBorrador(oyente);
    await guardarBorrador('a1', BORRADOR);
    expect(oyente).toHaveBeenCalledTimes(1);
    await borrarBorrador();
    expect(oyente).toHaveBeenCalledTimes(2);
    expect(llavero.has(CLAVE_BORRADOR)).toBe(false);
    baja();
    await borrarBorrador();
    expect(oyente).toHaveBeenCalledTimes(2);
  });

  it('si el llavero falla, ni revienta ni escribe en los logs', async () => {
    const espias = (['log', 'warn', 'error'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => undefined),
    );
    jest.mocked(SecureStore.setItemAsync).mockRejectedValueOnce(new Error('x'));
    expect(await guardarBorrador('a1', BORRADOR)).toBe('FALLO');
    jest.mocked(SecureStore.getItemAsync).mockRejectedValueOnce(new Error('x'));
    expect(await leerBorrador('a1')).toBeNull();
    jest.mocked(SecureStore.deleteItemAsync).mockRejectedValueOnce(new Error('x'));
    await expect(borrarBorrador()).resolves.toBeUndefined();
    for (const espia of espias) expect(espia).not.toHaveBeenCalled();
  });
});
