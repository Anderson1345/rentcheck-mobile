// Piezas de Contratos v6: el plazo, el contrato en papel, la fila de la lista, las opciones y el resultado.
import type { ReactElement } from 'react';
import { act } from 'react-test-renderer';

import { contratoListaEjemplo } from '../../../../pruebas/datosContratos';
import { renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { Opciones } from '../../Opciones';
import { FilasDeContratos } from '../FilaContrato';
import { HojaContrato } from '../HojaContrato';
import { Plazo } from '../Plazo';
import { vibrarExito } from '../../vibrar';
import { LineaResultado, ResultadoAccion } from '../ResultadoAccion';

const mockBack = jest.fn();
jest.mock('../../vibrar', () => ({ vibrarExito: jest.fn() }));
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: mockBack, canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'c1' }),
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const montar = async (pieza: ReactElement) => (await renderizarPantalla(pieza)).raiz;
type Raiz = Awaited<ReturnType<typeof montar>>;
const nativo = (raiz: Raiz, testID: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === testID);

it('Plazo: se lee completo en voz alta y las rayas se explican con palabras', async () => {
  const raiz = await montar(<Plazo inicio="2026-01-01" fin="2026-12-31" hoy="2026-07-02" />);
  const [plazo] = nativo(raiz, 'plazo-contrato');
  expect(plazo.props.accessibilityLabel).toBe(
    'Faltan 5 meses. Empezó el 1 de enero de 2026 y termina el 31 de diciembre de 2026',
  );
  expect(plazo.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 50 });
  expect(textosDe(raiz)).toContain('En los últimos 3 meses puedes alargarlo.');
});

it('HojaContrato: título, una cláusula por dato y quiénes firman', async () => {
  const raiz = await montar(
    <HojaContrato
      titulo="Contrato de arrendamiento de vivienda urbana"
      clausulas={[
        { nombre: 'Arriendo', texto: '$2.550.000 cada mes.' },
        { nombre: 'Reglas', texto: 'Las normales de la plantilla.' },
      ]}
      partes={[{ nombre: 'Marta Ríos', calidad: 'Arrendador' }]}
    />,
  );
  expect(nativo(raiz, 'clausula')).toHaveLength(2);
  expect(textosDe(raiz)).toEqual(expect.arrayContaining(['$2.550.000 cada mes.', 'Marta Ríos']));
});

it('FilasDeContratos: con un nombre largo dice todo, incluido el arriendo, y se toca una vez', async () => {
  const onPress = jest.fn();
  const nombre = 'María de los Ángeles Fernández de Castro Villamizar';
  const raiz = await montar(
    <FilasDeContratos
      casas={[]}
      renovar={async () => null}
      contratos={[
        contratoListaEjemplo({
        vinculado: true,
        estado: 'VENCIDO',
        estado_pago: 'EN_MORA',
        inquilino: { id: 'q1', nombre },
        }),
      ]}
      onElegir={onPress}
    />,
  );
  const fila = raiz.root.findAll((n) => n.props.testID === 'fila-contrato' && n.props.onPress)[0];
  expect(fila.props.accessibilityLabel).toContain(nombre);
  expect(fila.props.accessibilityLabel).toContain('con saldo vencido');
  expect(fila.props.accessibilityLabel).toMatch(/\$[\d.]+ al mes$/);
  await act(async () => fila.props.onPress());
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('Opciones: una marcada, anunciada como tal, y avisa cuál se tocó', async () => {
  const onElegir = jest.fn();
  const raiz = await montar(
    <Opciones
      accessibilityLabel="¿Cuánto?"
      opciones={[
        { clave: 'a', etiqueta: '6 meses' },
        { clave: 'b', etiqueta: 'Otro', detalle: 'Los escribes tú' },
      ]}
      elegida="a"
      onElegir={onElegir}
    />,
  );
  const radios = raiz.root.findAll((n) => n.props.accessibilityRole === 'radio' && n.props.onPress);
  const de = (etiqueta: string) => radios.find((n) => n.props.accessibilityLabel === etiqueta)!;
  expect(de('6 meses').props.accessibilityState).toMatchObject({ checked: true });
  expect(de('Otro').props.accessibilityState).toMatchObject({ checked: false });
  await act(async () => de('Otro').props.onPress());
  expect(onElegir).toHaveBeenCalledWith('b');
});

it('ResultadoAccion: vibra una vez, dice qué quedó y vuelve al contrato', async () => {
  const raiz = await montar(
    <ResultadoAccion dibujo="subir" titulo="Quedó la subida">
      <LineaResultado>Subió 4 %.</LineaResultado>
    </ResultadoAccion>,
  );
  expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Quedó la subida', 'Subió 4 %.']));
  expect(vibrarExito).toHaveBeenCalledTimes(1);
  const boton = raiz.root.findAll(
    (n) => n.props.accessibilityLabel === 'Volver al contrato' && n.props.onPress,
  )[0];
  await act(async () => boton.props.onPress());
  expect(mockBack).toHaveBeenCalledTimes(1);
});
