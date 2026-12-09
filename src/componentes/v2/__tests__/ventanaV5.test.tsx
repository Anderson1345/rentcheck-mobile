import type { ReactElement } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { v2, v5 } from '../../../tema';
import { MEDIDAS_VENTANA, Ventana } from '../Ventana';

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const nativo = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const estiloDe = (raiz: ReactTestRenderer, id: string) =>
  StyleSheet.flatten(nativo(raiz, id)[0].props.style) as ViewStyle;

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('Ventana: los estados que ya existían no cambian', () => {
  const forma = {
    flexShrink: 0,
    width: 12,
    height: 15,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  };

  it.each([
    ['pagado', { backgroundColor: v2.colores.ambar }],
    ['sinReportar', { borderWidth: 1.5, borderColor: v2.colores.tinta }],
    ['mora', { backgroundColor: v2.colores.ladrillo }],
    ['libre', { borderWidth: 1.5, borderColor: v2.colores.contornoSuave }],
  ] as const)('%s: mismo estilo y sin nada dentro', (estado, relleno) => {
    const raiz = montar(<Ventana estado={estado} />);
    expect(estiloDe(raiz, `ventana-${estado}`)).toEqual({ ...forma, ...relleno });
    expect(nativo(raiz, `ventana-${estado}`)[0].children).toHaveLength(0);
  });

  it('las medidas que ya existían siguen igual', () => {
    expect(MEDIDAS_VENTANA).toMatchObject({
      lista: { ancho: 12, alto: 15 },
      barra: { ancho: 10, alto: 13 },
      encabezado: { ancho: 14, alto: 18 },
      seleccion: { ancho: 22, alto: 28 },
    });
  });
});

describe('Ventana v5', () => {
  it('parcial: mitad inferior ámbar con contorno de sello', () => {
    const raiz = montar(<Ventana estado="parcial" tamano="libro" />);
    expect(estiloDe(raiz, 'ventana-parcial')).toMatchObject({
      borderColor: v5.colores.sello,
      borderWidth: 1.5,
      width: 34,
      height: 46,
    });
    expect(estiloDe(raiz, 'ventana-parcial').backgroundColor).toBeUndefined();
    expect(estiloDe(raiz, 'ventana-mitad')).toMatchObject({
      height: '50%',
      bottom: 0,
      backgroundColor: v5.colores.ambar,
    });
  });

  it('fuera: borde punteado', () => {
    const raiz = montar(<Ventana estado="fuera" />);
    expect(estiloDe(raiz, 'ventana-fuera')).toMatchObject({
      borderStyle: 'dashed',
      borderColor: v5.colores.bordeFuera,
    });
    expect(v5.colores.bordeFuera).toBe('#B9AE9C');
  });

  it('rechazado: contorno ladrillo con «×»', () => {
    const raiz = montar(<Ventana estado="rechazado" />);
    expect(estiloDe(raiz, 'ventana-rechazado').borderColor).toBe(v5.colores.ladrillo);
    expect(textos(raiz)).toEqual(['×']);
  });

  it('con «marca», pagado lleva ✓ y mora lleva «!»', () => {
    expect(textos(montar(<Ventana estado="pagado" marca />))).toEqual(['✓']);
    expect(textos(montar(<Ventana estado="mora" marca />))).toEqual(['!']);
    expect(textos(montar(<Ventana estado="sinReportar" marca />))).toEqual([]);
  });

  it.each([
    ['resumen', 22, 29],
    ['estado', 30, 40],
    ['libro', 34, 46],
  ] as const)('tamaño %s: %i × %i', (tamano, ancho, alto) => {
    const raiz = montar(<Ventana estado="pagado" tamano={tamano} />);
    expect(estiloDe(raiz, 'ventana-pagado')).toMatchObject({ width: ancho, height: alto });
  });

  it.each([
    ['pagado', 'Diciembre: pagado'],
    ['revision', 'Diciembre: en revisión'],
    ['parcial', 'Diciembre: pago parcial'],
    ['sinReportar', 'Diciembre: por pagar'],
    ['mora', 'Diciembre: vencido'],
    ['fuera', 'Diciembre: fuera del contrato'],
    ['libre', 'Diciembre: disponible'],
    ['rechazado', 'Diciembre: comprobante rechazado'],
  ] as const)('con «periodo», %s se lee «%s»', (estado, etiqueta) => {
    const raiz = montar(<Ventana estado={estado} periodo="Diciembre" />);
    expect(nativo(raiz, `ventana-${estado}`)[0].props).toMatchObject({
      accessible: true,
      accessibilityRole: 'image',
      accessibilityLabel: etiqueta,
    });
  });
});

describe('Ventana: animarCambio', () => {
  const cambiar = (raiz: ReactTestRenderer, elemento: ReactElement) =>
    act(() => raiz.update(elemento));

  it('al cambiar de estado, el relleno sube de abajo arriba en 600 ms y queda el nuevo', () => {
    jest.useFakeTimers();
    const animar = jest.spyOn(Animated, 'timing');
    const raiz = montar(<Ventana estado="revision" tamano="libro" animarCambio />);
    expect(animar).not.toHaveBeenCalled();

    cambiar(raiz, <Ventana estado="pagado" tamano="libro" animarCambio />);
    expect(animar).toHaveBeenCalledTimes(1);
    expect(animar.mock.calls[0][1]).toMatchObject({
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    });
    expect(nativo(raiz, 'ventana-relleno')).toHaveLength(1);

    act(() => {
      jest.advanceTimersByTime(700);
    });
    expect(nativo(raiz, 'ventana-relleno')).toHaveLength(0);
    expect(nativo(raiz, 'ventana-pagado')).toHaveLength(1);
    expect(nativo(raiz, 'ventana-revision')).toHaveLength(0);
  });

  it('sin la prop, el cambio es inmediato', () => {
    const animar = jest.spyOn(Animated, 'timing');
    const raiz = montar(<Ventana estado="revision" />);
    cambiar(raiz, <Ventana estado="pagado" />);
    expect(animar).not.toHaveBeenCalled();
    expect(nativo(raiz, 'ventana-pagado')).toHaveLength(1);
  });

  it('con «reducir movimiento» no anima nada', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const animar = jest.spyOn(Animated, 'timing');
    const raiz = montar(<Ventana estado="revision" animarCambio />);
    await act(async () => undefined);
    cambiar(raiz, <Ventana estado="pagado" animarCambio />);
    expect(animar).not.toHaveBeenCalled();
    expect(nativo(raiz, 'ventana-pagado')).toHaveLength(1);
  });
});
