import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { vibrarAdvertencia, vibrarExito, vibrarSeleccion } from '../vibrar';

jest.mock('expo-haptics', () => ({
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  notificationAsync: jest.fn(),
  selectionAsync: jest.fn(),
}));

const notificar = Haptics.notificationAsync as jest.Mock;
const seleccionar = Haptics.selectionAsync as jest.Mock;
const WORKER = process.env.JEST_WORKER_ID;
const SISTEMA = Platform.OS;

const todas = () => {
  vibrarExito();
  vibrarAdvertencia();
  vibrarSeleccion();
};

/** vibrar.ts no hace nada en pruebas: para probar el teléfono se quita la marca de Jest. */
function comoEnElTelefono() {
  delete process.env.JEST_WORKER_ID;
}

beforeEach(() => {
  notificar.mockReset().mockResolvedValue(undefined);
  seleccionar.mockReset().mockResolvedValue(undefined);
});

afterEach(() => {
  process.env.JEST_WORKER_ID = WORKER;
  Platform.OS = SISTEMA;
});

describe('vibrar', () => {
  it('no hace nada en pruebas', () => {
    todas();
    expect(notificar).not.toHaveBeenCalled();
    expect(seleccionar).not.toHaveBeenCalled();
  });

  it('no hace nada en web', () => {
    comoEnElTelefono();
    Platform.OS = 'web';
    todas();
    expect(notificar).not.toHaveBeenCalled();
    expect(seleccionar).not.toHaveBeenCalled();
  });

  it('en el teléfono pide éxito, advertencia y selección', () => {
    comoEnElTelefono();
    todas();
    expect(notificar.mock.calls).toEqual([['success'], ['warning']]);
    expect(seleccionar).toHaveBeenCalledTimes(1);
  });

  it('no lanza si expo-haptics rechaza la promesa', async () => {
    comoEnElTelefono();
    notificar.mockRejectedValue(new Error('sin motor de vibración'));
    seleccionar.mockRejectedValue(new Error('sin motor de vibración'));
    expect(todas).not.toThrow();
    await new Promise<void>((resolver) => setImmediate(() => resolver()));
  });

  it('no lanza si expo-haptics falla al llamarlo', () => {
    comoEnElTelefono();
    const romper = () => {
      throw new Error('módulo nativo ausente');
    };
    notificar.mockImplementation(romper);
    seleccionar.mockImplementation(romper);
    expect(todas).not.toThrow();
  });
});
