// «Leer comprobantes con IA» (decisión 7 del LEEME v5): en el teléfono, por defecto sí.
import * as SecureStore from 'expo-secure-store';

import { CLAVE_LECTOR_IA, guardarLectorIa, leerLectorIa } from '../lectorIa';

jest.mock('expo-secure-store', () => {
  const llavero = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (clave: string) => llavero.get(clave) ?? null),
    setItemAsync: jest.fn(async (clave: string, valor: string) => void llavero.set(clave, valor)),
    deleteItemAsync: jest.fn(async (clave: string) => void llavero.delete(clave)),
  };
});

beforeEach(async () => {
  await SecureStore.deleteItemAsync(CLAVE_LECTOR_IA);
});

it('usa la clave pref_lector_ia', () => {
  expect(CLAVE_LECTOR_IA).toBe('pref_lector_ia');
});

it('por defecto es sí', async () => {
  await expect(leerLectorIa()).resolves.toBe(true);
});

it('guarda y vuelve a leer', async () => {
  await expect(guardarLectorIa(false)).resolves.toBe(true);
  await expect(leerLectorIa()).resolves.toBe(false);
  await guardarLectorIa(true);
  await expect(leerLectorIa()).resolves.toBe(true);
});

it('un error de lectura es «sí» y no se propaga', async () => {
  (SecureStore.getItemAsync as jest.Mock).mockRejectedValueOnce(new Error('llavero'));
  await expect(leerLectorIa()).resolves.toBe(true);
});

it('un error al guardar no se propaga', async () => {
  (SecureStore.setItemAsync as jest.Mock).mockRejectedValueOnce(new Error('llavero'));
  await expect(guardarLectorIa(false)).resolves.toBe(false);
});
