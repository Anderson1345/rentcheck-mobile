import type { ReactElement } from 'react';
import { StyleSheet, Text, type TextStyle, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { v5 } from '../../../tema';
import { PESTANAS_ARRENDADOR, PESTANAS_INQUILINO } from '../../navegacion/configuracion';
import { BarraInferiorTexto } from '../../v2/BarraInferiorTexto';
import { PESTANAS_V5_ARRENDADOR, PESTANAS_V5_INQUILINO } from '../pestanas';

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

describe('pestañas v5', () => {
  it('arrendador: etiquetas nuevas, mismas rutas', () => {
    expect(PESTANAS_V5_ARRENDADOR.map((p) => p.etiqueta)).toEqual([
      'Inicio',
      'Inmuebles',
      'Contratos',
      'Pagos',
      'Cuenta',
    ]);
    expect(PESTANAS_V5_ARRENDADOR.map((p) => p.clave)).toEqual(
      PESTANAS_ARRENDADOR.map((p) => p.clave),
    );
  });

  it('inquilino: etiquetas nuevas, mismas rutas', () => {
    expect(PESTANAS_V5_INQUILINO.map((p) => p.etiqueta)).toEqual([
      'Inicio',
      'Mis pagos',
      'Arreglos',
      'Cuenta',
    ]);
    expect(PESTANAS_V5_INQUILINO.map((p) => p.clave)).toEqual(
      PESTANAS_INQUILINO.map((p) => p.clave),
    );
  });
});

describe('barra inferior v5', () => {
  const barra = (props: Partial<Parameters<typeof BarraInferiorTexto>[0]> = {}) => (
    <BarraInferiorTexto
      pestanas={PESTANAS_V5_ARRENDADOR}
      activa="pagos-arrendador"
      onSeleccionar={jest.fn()}
      {...props}
    />
  );

  it('fondo tinta y respeta el área segura de abajo', () => {
    const raiz = montar(barra());
    expect(estiloDe(raiz, 'barra-inferior')).toMatchObject({
      backgroundColor: v5.colores.tinta,
      paddingBottom: 24,
      height: 80 + 24,
    });
  });

  it('cada ítem lleva ícono y texto, y mide al menos 48 dp', () => {
    const raiz = montar(barra());
    expect(textos(raiz)).toEqual(['Inicio', 'Inmuebles', 'Contratos', 'Pagos', 'Cuenta']);
    for (const { clave } of PESTANAS_V5_ARRENDADOR) {
      expect(nativo(raiz, `icono-${clave}`)).toHaveLength(1);
      expect(estiloDe(raiz, `pestana-${clave}`).minHeight).toBeGreaterThanOrEqual(48);
    }
  });

  it('solo la ruta actual va en píldora ámbar con texto en tinta', () => {
    const raiz = montar(barra());
    expect(estiloDe(raiz, 'pildora-pagos-arrendador').backgroundColor).toBe(v5.colores.ambar);
    expect(estiloDe(raiz, 'pildora-panel').backgroundColor).toBeUndefined();
    const color = (texto: string) =>
      (
        StyleSheet.flatten(
          raiz.root.findAllByType(Text).find((t) => t.props.children === texto)?.props.style,
        ) as TextStyle
      ).color;
    expect(color('Pagos')).toBe(v5.colores.tinta);
    expect(color('Inicio')).toBe(v5.colores.navTexto);
    expect(pestanas(raiz).map((p) => p.props.accessibilityState.selected)).toEqual([
      false,
      false,
      false,
      true,
      false,
    ]);
  });

  it('la insignia es un contador aparte y la etiqueta accesible dice «Pagos, N pendientes»', () => {
    const raiz = montar(barra({ activa: 'panel', insignias: { 'pagos-arrendador': 2 } }));
    expect(pestanas(raiz)[3].props.accessibilityLabel).toBe('Pagos, 2 pendientes');
    expect(textos(raiz)).toEqual(['Inicio', 'Inmuebles', 'Contratos', '2', 'Pagos', 'Cuenta']);
    expect(estiloDe(raiz, 'insignia-pagos-arrendador').backgroundColor).toBe(v5.colores.insignia);
  });

  it('con 12 pendientes escribe «9+» y con 0 no hay insignia', () => {
    const muchos = montar(barra({ insignias: { 'pagos-arrendador': 12 } }));
    expect(textos(muchos)).toContain('9+');
    const ninguno = montar(barra({ insignias: { 'pagos-arrendador': 0 } }));
    expect(nativo(ninguno, 'insignia-pagos-arrendador')).toHaveLength(0);
    expect(pestanas(ninguno)[3].props.accessibilityLabel).toBe('Pagos');
  });
});
