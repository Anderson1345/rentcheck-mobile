import { Linking } from 'react-native';

import { botonDe, hayBoton, pulsar, renderizarPantalla, textosDe } from '../../../pruebas/pantallas';
import { Contacto } from '../Contacto';

let abrir: jest.SpyInstance;
beforeEach(() => {
  abrir = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
});
afterEach(() => abrir.mockRestore());

it('llama y abre WhatsApp sin ningún mensaje escrito', async () => {
  const { raiz } = await renderizarPantalla(<Contacto nombre="Ana" telefono="300 123 4567" />);
  await pulsar(raiz, 'Llamar');
  expect(abrir).toHaveBeenLastCalledWith('tel:3001234567');
  await pulsar(raiz, 'Escribir');
  expect(abrir).toHaveBeenLastCalledWith('https://wa.me/573001234567');
  expect(botonDe(raiz, 'Llamar').props.accessibilityLabel).toBe('Llamar a Ana');
});

it('si quien lo usa pide otra cosa para escribir (Cobrar), no abre WhatsApp', async () => {
  const escribir = jest.fn();
  const { raiz } = await renderizarPantalla(
    <Contacto nombre="Ana" telefono="3001234567" onEscribir={escribir} />,
  );
  await pulsar(raiz, 'Escribir');
  expect(escribir).toHaveBeenCalledTimes(1);
  expect(abrir).not.toHaveBeenCalled();
});

it.each([null, undefined, '', 'no tiene'])('sin número (%s) no se ve', async (telefono) => {
  const { raiz } = await renderizarPantalla(<Contacto nombre="Ana" telefono={telefono} />);
  expect(raiz.toJSON()).toBeNull();
});

it('con un fijo solo ofrece llamar', async () => {
  const { raiz } = await renderizarPantalla(<Contacto nombre="Ana" telefono="6012345" />);
  expect(hayBoton(raiz, 'Llamar')).toBe(true);
  expect(hayBoton(raiz, 'Escribir')).toBe(false);
});

it('si el teléfono no lo puede abrir, lo dice', async () => {
  abrir.mockRejectedValue(new Error('sin app'));
  const { raiz } = await renderizarPantalla(<Contacto nombre="Ana" telefono="3001234567" />);
  await pulsar(raiz, 'Llamar');
  expect(textosDe(raiz)).toContain('No se pudo abrir el contacto.');
});
