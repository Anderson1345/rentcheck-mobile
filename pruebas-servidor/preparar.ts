// Antes de cada archivo de pruebas: los módulos nativos sobre esta máquina, la red de verdad y todo limpio entre pruebas.
import { direccionLocal } from './direccion';
import { red } from './red';
import { volverAlPresente } from './tiempo';
import { limpiarPrueba } from '../src/pruebas/limpieza';

direccionLocal();

jest.mock('expo-file-system/legacy', () => jest.requireActual('./archivos').sistemaDeArchivos());
jest.mock('expo-file-system', () => jest.requireActual('./archivos').archivosNuevos());
jest.mock('expo-sharing', () => jest.requireActual('./archivos').compartir());
jest.mock('expo-image-picker', () => jest.requireActual('./archivos').selectorDeFotos());
jest.mock('expo-document-picker', () => jest.requireActual('./archivos').selectorDeArchivos());
jest.mock('expo-image-manipulator', () => jest.requireActual('./archivos').reductor());
jest.mock('expo-secure-store', () => jest.requireActual('./llavero').llavero);
jest.mock('expo-router', () => jest.requireActual('./navegador').routerDePrueba);
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../src/componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
jest.mock('../src/componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));

globalThis.fetch = red.pedir as typeof fetch;

afterEach(async () => {
  red.normal();
  await limpiarPrueba();
});
afterAll(() => volverAlPresente());
