// Con letra grande (130 %) en un teléfono de 360: menos cosas por fila, para que ninguna palabra se parta (LEEME §9).
import type { ReactElement } from 'react';
import { Dimensions, StyleSheet, Text, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { Aviso } from '../../Aviso';
import { BotonDoble } from '../Acciones';
import { cabenLasPalabras } from '../cabenEnBarra';
import { CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { Fachada } from '../Escena';
import { Cuadricula } from '../Listas';
import { Opciones } from '../Opciones';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const original = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
const conLetra = (fontScale: number) => {
  const medidas = { width: 360, height: 740, scale: 3, fontScale };
  Dimensions.set({ window: medidas, screen: medidas });
};
afterEach(() => Dimensions.set(original));

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
const estiloDe = (raiz: ReactTestRenderer, etiqueta: string) =>
  StyleSheet.flatten(
    raiz.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === etiqueta)[0]
      .props.style,
  ) as ViewStyle;

it('cabenLasPalabras: mira la palabra más larga, no la frase', () => {
  expect(cabenLasPalabras(['1 de noviembre'], 90, 1)).toBe(true);
  expect(cabenLasPalabras(['1 de noviembre'], 90, 1.3)).toBe(false);
  expect(cabenLasPalabras([], 90, 1)).toBe(true);
});

it.each([
  [1, 3],
  [1.3, 2],
])('los meses en ventanas, con letra %s: %d por piso', (letra, porPiso) => {
  conLetra(letra);
  const raiz = montar(
    <Fachada ventanas={[{ clave: '2026-09', nombre: 'septiembre', clase: 'pago' }]} />,
  );
  const fachada = raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'fachada')[0];
  const [piso] = fachada.findAll(
    (n) => typeof n.type === 'string' && StyleSheet.flatten(n.props.style)?.flexDirection === 'row',
  );
  // La ventana y los huecos que completan el piso.
  expect(piso.children).toHaveLength(porPiso);
});

it.each([
  [1, '30%'],
  [1.3, '45%'],
])('tres opciones por fila, con letra %s: base %s', (letra, base) => {
  conLetra(letra);
  const raiz = montar(
    <Opciones
      columnas={3}
      accessibilityLabel="Desde cuándo"
      elegida={null}
      onElegir={jest.fn()}
      opciones={[{ clave: 'nov', etiqueta: '1 de noviembre' }]}
    />,
  );
  expect(estiloDe(raiz, '1 de noviembre').flexBasis).toBe(base);
});

it.each([
  [1, 'Apartamento', '45%'],
  [1.6, 'Apartamento', '100%'],
  [1.6, 'Casa', '45%'],
])('dos opciones por fila, con letra %s y «%s»: base %s', (letra, etiqueta, base) => {
  conLetra(letra);
  const raiz = montar(
    <Opciones accessibilityLabel="¿Qué es?" elegida={null} onElegir={jest.fn()} opciones={[{ clave: 'a', etiqueta }]} />,
  );
  expect(estiloDe(raiz, etiqueta).flexBasis).toBe(base);
});

it.each([
  [1, '33.333333333333336%'],
  [1.3, '50%'],
])('la cuadrícula de tres, con letra %s: %s cada una', (letra, ancho) => {
  conLetra(letra);
  const raiz = montar(<Cuadricula columnas={3}>{[<Text key="a">Habitación</Text>]}</Cuadricula>);
  const celda = raiz.root.findByType(Text).parent!;
  expect(StyleSheet.flatten(celda.props.style).width).toBe(ancho);
});

it('con letra grande, el botón doble son dos botones enteros, uno debajo del otro y con 8 entre los dos', () => {
  const mitad = (titulo: string) => ({ titulo, icono: 'ver' as const, onPress: jest.fn() });
  const boton = <BotonDoble mitades={[mitad('Enviar'), mitad('Comprobar')]} />;
  conLetra(1);
  expect(estiloDe(montar(boton), 'Comprobar').flex).toBe(1);
  conLetra(1.3);
  const raiz = montar(boton);
  expect(estiloDe(raiz, 'Comprobar')).toMatchObject({ borderWidth: 2 });
  expect(estiloDe(raiz, 'Comprobar').flex).toBeUndefined();
  expect(StyleSheet.flatten((raiz.toJSON() as unknown as { props: { style: ViewStyle } }).props.style)).toEqual({ gap: 8 });
});

it('un título con «administración» crece menos, para que no se parta; los demás crecen como siempre', () => {
  const crece = (raiz: ReactTestRenderer) =>
    raiz.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header')[0].props
      .maxFontSizeMultiplier;
  expect(crece(montar(<CabeceraTitulo titulo="Administración" />))).toBe(1.4);
  expect(crece(montar(<CabeceraTitulo titulo="Luz" />))).toBeUndefined();
  expect(crece(montar(<CabeceraMomento tema="durazno" titulo="¿Quién paga la administración?" />))).toBe(1);
  expect(crece(montar(<CabeceraMomento tema="durazno" titulo="¿Quién paga la luz?" />))).toBe(1.3);
});

it('un aviso dentro de algo centrado ocupa el ancho: si no, su texto quedaría en cero', () => {
  const raiz = montar(<Aviso tono="exito" mensaje="Se generó una versión nueva del contrato." />);
  const caja = raiz.root.findAll(
    (n) => typeof n.type === 'string' && n.props.accessibilityRole === 'alert',
  )[0];
  expect(StyleSheet.flatten(caja.props.style).alignSelf).toBe('stretch');
});
