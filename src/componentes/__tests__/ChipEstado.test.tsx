import { StyleSheet } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { v2 } from '../../tema';
import { ChipEstado } from '../ChipEstado';

function textoDe(raiz: ReactTestRenderer) {
  return raiz.root.find((n) => typeof n.type === 'string' && typeof n.props.children === 'string');
}
function montar(elemento: React.ReactElement) {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}

// RD3-4: un color = un significado. Ámbar solo para «al día / aprobado»; ladrillo solo para mora.
describe('ChipEstado v2', () => {
  it('«Al día» va en ámbar', () => {
    const raiz = montar(<ChipEstado tipo="pagoContrato" estado="AL_DIA" />);
    expect(StyleSheet.flatten(textoDe(raiz).props.style).color).toBe(v2.colores.ambarTexto);
  });

  it('«En mora» va en ladrillo', () => {
    const raiz = montar(<ChipEstado tipo="pagoContrato" estado="EN_MORA" />);
    expect(StyleSheet.flatten(textoDe(raiz).props.style).color).toBe(v2.colores.ladrilloTexto);
  });

  it('los demás estados no usan ámbar ni ladrillo, y el nombre es visible en mayúsculas visuales', () => {
    for (const estado of ['PENDIENTE', 'EN_PROCESO'] as const) {
      const raiz = montar(<ChipEstado tipo="mantenimiento" estado={estado} />);
      const nodo = textoDe(raiz);
      const color = StyleSheet.flatten(nodo.props.style).color;
      expect([v2.colores.ambarTexto, v2.colores.ladrilloTexto]).not.toContain(color);
      expect(StyleSheet.flatten(nodo.props.style).textTransform).toBe('uppercase');
    }
  });

  it('conserva la etiqueta accesible del estado', () => {
    const raiz = montar(<ChipEstado tipo="pagoContrato" estado="EN_MORA" />);
    expect(
      raiz.root.findAll((n) => n.props.accessibilityLabel === 'En mora').length,
    ).toBeGreaterThan(0);
  });
});
