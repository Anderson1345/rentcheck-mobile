import type { ReactElement } from 'react';
import { ActivityIndicator, StyleSheet, Text, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { v6 } from '../../../tema';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Segmento } from '../Segmento';

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const porRol = (raiz: ReactTestRenderer, rol: string) =>
  raiz.root.findAll(
    (n) => n.props.accessibilityRole === rol && typeof n.props.onPress === 'function',
  );
const estiloNativo = (raiz: ReactTestRenderer, id: string) =>
  StyleSheet.flatten(
    raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === id).props.style,
  ) as ViewStyle;

const OPCIONES = [
  { clave: 'revisar', etiqueta: 'Por revisar · 2', etiquetaAccesible: 'Por revisar, 2' },
  { clave: 'inquilino', etiqueta: 'Por inquilino' },
] as const;

describe('Segmento', () => {
  it('como pestañas: marca la activa y cambia al tocar otra', () => {
    const alCambiar = jest.fn();
    const raiz = montar(
      <Segmento
        accessibilityLabel="Ver pagos"
        opciones={OPCIONES}
        activa="revisar"
        onCambiar={alCambiar}
      />,
    );
    const pestanas = porRol(raiz, 'tab');
    expect(pestanas.map((p) => p.props.accessibilityLabel)).toEqual([
      'Por revisar, 2',
      'Por inquilino',
    ]);
    expect(pestanas[0].props.accessibilityState).toMatchObject({ selected: true });
    expect(pestanas[1].props.accessibilityState).toMatchObject({ selected: false });
    expect(
      raiz.root.findAll((n) => n.props.accessibilityRole === 'tablist').length,
    ).toBeGreaterThan(0);
    act(() => pestanas[1].props.onPress());
    expect(alCambiar).toHaveBeenCalledWith('inquilino');
  });

  it('como opciones (radio): usa «checked»', () => {
    const raiz = montar(
      <Segmento
        rol="radio"
        accessibilityLabel="Periodo"
        opciones={OPCIONES}
        activa="inquilino"
        onCambiar={jest.fn()}
      />,
    );
    const radios = porRol(raiz, 'radio');
    expect(radios[1].props.accessibilityState).toMatchObject({ checked: true });
    expect(radios[0].props.accessibilityState).toMatchObject({ checked: false });
    expect(
      raiz.root.findAll((n) => n.props.accessibilityRole === 'radiogroup').length,
    ).toBeGreaterThan(0);
  });

  it('cada opción mide al menos 48 dp y la activa resalta sobre la barra', () => {
    const raiz = montar(
      <Segmento
        testID="seg"
        accessibilityLabel="Ver pagos"
        opciones={OPCIONES}
        activa="revisar"
        onCambiar={jest.fn()}
      />,
    );
    expect(estiloNativo(raiz, 'seg').backgroundColor).toBe(v6.colores.gris);
    expect(estiloNativo(raiz, 'seg-revisar').backgroundColor).toBe(v6.colores.fondo);
    expect(estiloNativo(raiz, 'seg-inquilino').backgroundColor).toBeUndefined();
    expect(estiloNativo(raiz, 'seg-inquilino').minHeight).toBeGreaterThanOrEqual(48);
  });
});

describe('Boton v5', () => {
  it.each([
    ['tinta', v6.colores.tinta],
    ['ambar', v6.colores.tinta],
    ['linea', v6.colores.fondo],
    ['ladrillo', v6.colores.rojo],
  ] as const)('variante %s: 64 px de alto y su fondo', (variante, fondo) => {
    const raiz = montar(
      <Boton testID="boton" titulo="Aprobar pago" variante={variante} onPress={jest.fn()} />,
    );
    expect(estiloNativo(raiz, 'boton')).toMatchObject({ minHeight: 64, backgroundColor: fondo });
    expect(porRol(raiz, 'button')[0].props.accessibilityLabel).toBe('Aprobar pago');
  });

  it('cargando: muestra su propio texto, avisa «ocupado» y no se puede pulsar', () => {
    const alPulsar = jest.fn();
    const raiz = montar(
      <Boton titulo="Aprobar pago" tituloCargando="Aprobando…" cargando onPress={alPulsar} />,
    );
    expect(textos(raiz)).toEqual(['Aprobando…']);
    expect(raiz.root.findAllByType(ActivityIndicator)).toHaveLength(1);
    const boton = porRol(raiz, 'button')[0];
    expect(boton.props.accessibilityLabel).toBe('Aprobando…');
    expect(boton.props.accessibilityState).toEqual({ disabled: true, busy: true });
    expect(boton.props.disabled).toBe(true);
  });

  it('deshabilitado: no se puede pulsar', () => {
    const raiz = montar(<Boton titulo="Aprobar" deshabilitado onPress={jest.fn()} />);
    const boton = porRol(raiz, 'button')[0];
    expect(boton.props.disabled).toBe(true);
    expect(boton.props.accessibilityState).toEqual({ disabled: true, busy: false });
  });

  it('normal: se pulsa', () => {
    const alPulsar = jest.fn();
    const raiz = montar(<Boton titulo="Aprobar" onPress={alPulsar} />);
    act(() => porRol(raiz, 'button')[0].props.onPress());
    expect(alPulsar).toHaveBeenCalled();
  });
});

describe('BotonTexto', () => {
  it('mide 48 px, se lee con su texto y responde', () => {
    const alPulsar = jest.fn();
    const raiz = montar(
      <BotonTexto testID="texto" titulo="Ver pagos" icono="flecha" onPress={alPulsar} />,
    );
    expect(estiloNativo(raiz, 'texto').minHeight).toBeGreaterThanOrEqual(48);
    expect(textos(raiz)).toEqual(['Ver pagos']);
    const boton = porRol(raiz, 'button')[0];
    expect(boton.props.accessibilityLabel).toBe('Ver pagos');
    act(() => boton.props.onPress());
    expect(alPulsar).toHaveBeenCalled();
  });
});
