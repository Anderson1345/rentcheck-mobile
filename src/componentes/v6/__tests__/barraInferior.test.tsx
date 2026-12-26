import type { ReactElement } from 'react';
import { StyleSheet, Text, type TextStyle, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { v6 } from '../../../tema';
import { PESTANAS_ARRENDADOR, PESTANAS_INQUILINO } from '../../navegacion/configuracion';
import { BarraInferior } from '../BarraInferior';
import { PESTANAS_V6_ARRENDADOR, PESTANAS_V6_INQUILINO } from '../pestanas';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 24, left: 0, right: 0 }),
}));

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
const pestanas = (raiz: ReactTestRenderer) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'tab');

describe('pestañas', () => {
  it('arrendador: sus etiquetas y las mismas rutas de siempre', () => {
    expect(PESTANAS_V6_ARRENDADOR.map((p) => p.etiqueta)).toEqual([
      'Inicio',
      'Inmuebles',
      'Pagos',
      'Contratos',
      'Cuenta',
    ]);
    // El orden es el de la v6 (Pagos antes que Contratos); las rutas son las mismas.
    expect(PESTANAS_V6_ARRENDADOR.map((p) => p.clave).sort()).toEqual(
      PESTANAS_ARRENDADOR.map((p) => p.clave).sort(),
    );
  });

  it('inquilino: sus etiquetas y las mismas rutas de siempre', () => {
    expect(PESTANAS_V6_INQUILINO.map((p) => p.etiqueta)).toEqual([
      'Inicio',
      'Mis pagos',
      'Arreglos',
      'Cuenta',
    ]);
    expect(PESTANAS_V6_INQUILINO.map((p) => p.clave)).toEqual(
      PESTANAS_INQUILINO.map((p) => p.clave),
    );
  });
});

describe('barra inferior', () => {
  const barra = (props: Partial<Parameters<typeof BarraInferior>[0]> = {}) => (
    <BarraInferior
      pestanas={PESTANAS_V6_ARRENDADOR}
      activa="pagos-arrendador"
      onSeleccionar={jest.fn()}
      {...props}
    />
  );

  it('fondo blanco y respeta el área segura de abajo', () => {
    const raiz = montar(barra());
    const estilo = estiloDe(raiz, 'barra-inferior');
    expect(estilo.backgroundColor).toBe(v6.colores.fondo);
    expect(Number(estilo.paddingBottom)).toBeGreaterThanOrEqual(24);
  });

  it('cada ítem lleva dibujo y texto, y mide al menos 48 dp', () => {
    const raiz = montar(barra());
    expect(textos(raiz)).toEqual(['Inicio', 'Inmuebles', 'Pagos', 'Contratos', 'Cuenta']);
    for (const { clave } of PESTANAS_V6_ARRENDADOR) {
      expect(nativo(raiz, `icono-${clave}`)).toHaveLength(1);
      expect(estiloDe(raiz, `pestana-${clave}`).minHeight).toBeGreaterThanOrEqual(48);
    }
  });

  it('solo la ruta actual lleva la píldora ámbar y la palabra en tinta', () => {
    const raiz = montar(barra());
    expect(estiloDe(raiz, 'icono-pagos-arrendador').backgroundColor).toBe(v6.colores.ambar);
    expect(estiloDe(raiz, 'icono-panel').backgroundColor).toBeUndefined();
    const color = (texto: string) =>
      (
        StyleSheet.flatten(
          raiz.root.findAllByType(Text).find((t) => t.props.children === texto)?.props.style,
        ) as TextStyle
      ).color;
    expect(color('Pagos')).toBe(v6.colores.tinta);
    expect(color('Inicio')).toBe(v6.colores.apoyo);
    expect(pestanas(raiz).map((p) => p.props.accessibilityState.selected)).toEqual([
      false,
      false,
      true,
      false,
      false,
    ]);
  });

  it('al tocar una pestaña avisa su ruta', () => {
    const alSeleccionar = jest.fn();
    const raiz = montar(barra({ onSeleccionar: alSeleccionar }));
    const contratos = raiz.root.find(
      (n) => n.props.accessibilityLabel === 'Contratos' && typeof n.props.onPress === 'function',
    );
    act(() => contratos.props.onPress());
    expect(alSeleccionar).toHaveBeenCalledWith('contratos-arrendador');
  });

  it('la insignia es un contador aparte y la etiqueta accesible dice «Pagos, N pendientes»', () => {
    const raiz = montar(barra({ activa: 'panel', insignias: { 'pagos-arrendador': 2 } }));
    expect(pestanas(raiz)[2].props.accessibilityLabel).toBe('Pagos, 2 pendientes');
    expect(textos(raiz)).toEqual(['Inicio', 'Inmuebles', '2', 'Pagos', 'Contratos', 'Cuenta']);
    expect(estiloDe(raiz, 'insignia-pagos-arrendador').backgroundColor).toBe(v6.colores.rojo);
  });

  it('con 12 pendientes escribe «9+» y con 0 no hay insignia', () => {
    const muchos = montar(barra({ insignias: { 'pagos-arrendador': 12 } }));
    expect(textos(muchos)).toContain('9+');
    const ninguno = montar(barra({ insignias: { 'pagos-arrendador': 0 } }));
    expect(nativo(ninguno, 'insignia-pagos-arrendador')).toHaveLength(0);
    expect(pestanas(ninguno)[2].props.accessibilityLabel).toBe('Pagos');
  });
});
