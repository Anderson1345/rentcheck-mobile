// EA2-V, listas largas: no se arman todas las filas de una vez, y al final están todas.
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { PorTandas } from '../componentes/v6/PorTandas';
import { textosDe } from '../pruebas/pantallas';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const lista = (cuantas: number) => (
  <PorTandas filas={Array.from({ length: cuantas }, (_, n) => `fila ${n}`)}>
    {(aLaVista) => aLaVista.map((f) => <Text key={f}>{f}</Text>)}
  </PorTandas>
);

it('treinta filas entran de a doce, solas y sin botón', () => {
  let raiz!: ReactTestRenderer;
  act(() => void (raiz = create(lista(30))));
  expect(textosDe(raiz)).toHaveLength(12);
  act(() => jest.advanceTimersByTime(50));
  expect(textosDe(raiz)).toHaveLength(24);
  act(() => jest.advanceTimersByTime(50));
  expect(textosDe(raiz)).toHaveLength(30);
  // Lo que se agrega después sale sin volver a empezar.
  act(() => raiz.update(lista(31)));
  expect(textosDe(raiz)).toContain('fila 30');
  act(() => raiz.unmount());
});

it('una lista corta sale completa de una vez', () => {
  let raiz!: ReactTestRenderer;
  act(() => void (raiz = create(lista(12))));
  expect(textosDe(raiz)).toHaveLength(12);
  act(() => raiz.unmount());
});
