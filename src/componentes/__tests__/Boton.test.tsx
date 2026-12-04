// Botones v2 (RD3): la acción principal es la barra de tinta con texto yeso; la secundaria es texto
// subrayado sin fondo ni borde. El texto conserva contraste AA.
import { StyleSheet, Text, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { v2 } from '../../tema';
import { Boton } from '../Boton';

jest.mock('../Indicador', () => {
  const { View: Vista } = jest.requireActual('react-native');
  return { Indicador: () => <Vista accessibilityLabel="Cargando" /> };
});

function renderizar(elemento: React.ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}

/** Estilo del Pressable, resuelto para "sin presionar" o "presionado". */
function estiloDeBoton(raiz: ReactTestRenderer, presionado = false): ViewStyle {
  const boton = raiz.root.findAll((n) => n.props.accessibilityRole === 'button')[0];
  const estilo = boton.props.style as (e: { pressed: boolean }) => unknown;
  return StyleSheet.flatten(estilo({ pressed: presionado }) as ViewStyle) ?? {};
}

function luminancia(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const canal = (v: number) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal((n >> 16) & 255) + 0.7152 * canal((n >> 8) & 255) + 0.0722 * canal(n & 255);
}
const contraste = (a: string, b: string) => {
  const [claro, oscuro] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
};

describe('Boton secundario (v2)', () => {
  it('es texto subrayado: sin borde ni fondo', () => {
    const raiz = renderizar(
      <Boton titulo="Cómo pagar" variante="secundario" onPress={() => undefined} />,
    );
    const e = estiloDeBoton(raiz);
    expect(e.borderWidth).toBeUndefined();
    expect(e.backgroundColor).toBe('transparent');
    const texto = raiz.root.findAllByType(Text)[0];
    expect(StyleSheet.flatten(texto.props.style).textDecorationLine).toBe('underline');
  });

  it('presionado baja un poco la opacidad, sin fondo nuevo', () => {
    const raiz = renderizar(
      <Boton titulo="Cambiar" variante="secundario" onPress={() => undefined} />,
    );
    expect(estiloDeBoton(raiz, true).opacity).toBe(0.8);
    expect(estiloDeBoton(raiz, true).backgroundColor).toBe('transparent');
  });

  it('el texto en tinta sobre yeso cumple contraste AA (4,5:1)', () => {
    expect(contraste(v2.colores.tinta, v2.colores.yeso)).toBeGreaterThanOrEqual(4.5);
    const raiz = renderizar(
      <Boton titulo="Cómo pagar" variante="secundario" onPress={() => undefined} />,
    );
    const texto = raiz.root.findAllByType(Text)[0];
    expect(StyleSheet.flatten(texto.props.style).color).toBe(v2.colores.tinta);
  });

  it('sigue llamando a onPress y respeta cargando y deshabilitado', () => {
    const alTocar = jest.fn();
    const raiz = renderizar(<Boton titulo="Cambiar" variante="secundario" onPress={alTocar} />);
    act(() => raiz.root.findAll((n) => n.props.accessibilityRole === 'button')[0].props.onPress());
    expect(alTocar).toHaveBeenCalledTimes(1);

    const cargando = renderizar(
      <Boton
        titulo="Cambiar"
        tituloCargando="Cambiando…"
        variante="secundario"
        cargando
        onPress={alTocar}
      />,
    );
    expect(cargando.root.findAllByType(Text)[0].props.children).toBe('Cambiando…');
    expect(
      cargando.root.findAll((n) => n.props.accessibilityRole === 'button')[0].props.disabled,
    ).toBe(true);
  });
});

describe('las demás variantes (v2)', () => {
  it('primario: barra de tinta con texto yeso; sin borde propio', () => {
    const raiz = renderizar(<Boton titulo="Entrar" onPress={() => undefined} />);
    expect(estiloDeBoton(raiz).borderWidth).toBeUndefined();
    expect(estiloDeBoton(raiz).backgroundColor).toBe(v2.colores.tinta);
    expect(contraste(v2.colores.yeso, v2.colores.tinta)).toBeGreaterThanOrEqual(4.5);
  });

  it('acento: la misma barra de tinta (el ámbar es solo para «pagado»)', () => {
    const raiz = renderizar(
      <Boton titulo="Reportar" variante="acento" onPress={() => undefined} />,
    );
    expect(estiloDeBoton(raiz).borderWidth).toBeUndefined();
    expect(estiloDeBoton(raiz).backgroundColor).toBe(v2.colores.tinta);
  });

  it('destructivo: texto de ladrillo con borde de ladrillo, sin relleno', () => {
    const raiz = renderizar(
      <Boton titulo="Eliminar" variante="destructivo" onPress={() => undefined} />,
    );
    const e = estiloDeBoton(raiz);
    expect(e.borderColor).toBe(v2.colores.ladrilloTexto);
    expect(e.backgroundColor).toBe('transparent');
  });
});
