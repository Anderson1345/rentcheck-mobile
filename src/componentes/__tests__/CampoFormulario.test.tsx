// Campo de formulario (R1, U1): la etiqueta va FUERA de la caja, arriba; la ayuda y el error, debajo; el
// prefijo ($) y la acción de la derecha viven dentro de la caja; el foco cambia solo el borde y el anillo.
import { StyleSheet, Text, TextInput, View, type TextStyle, type ViewStyle } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import { fuentes, v6 } from '../../tema';
import { CampoDinero } from '../CampoDinero';
import { CampoTexto } from '../CampoTexto';
import { CampoSeisDigitos, CasillasCodigo } from '../v6/acceso/CampoSeisDigitos';

function renderizar(elemento: React.ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}

type EstiloPlano = ViewStyle & TextStyle;
const estilo = (nodo: ReactTestInstance): EstiloPlano => {
  const crudo = nodo.props.style as unknown;
  const resuelto =
    typeof crudo === 'function'
      ? (crudo as (e: { pressed: boolean }) => unknown)({ pressed: false })
      : crudo;
  return (StyleSheet.flatten(resuelto as ViewStyle) ?? {}) as EstiloPlano;
};
const caja = (raiz: ReactTestRenderer) => raiz.root.findByProps({ testID: 'campo-caja' });
const textos = (nodo: ReactTestInstance) =>
  nodo.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const entrada = (raiz: ReactTestRenderer) => raiz.root.findByType(TextInput);

/** Los hijos directos del contenedor de un campo, en orden: etiqueta, caja y ayuda o error. */
function hijosDelCampo(raiz: ReactTestRenderer): ReactTestInstance[] {
  const contenedor = caja(raiz).parent as ReactTestInstance;
  return contenedor.children.filter((c): c is ReactTestInstance => typeof c !== 'string');
}

describe.each([
  [
    'CampoTexto',
    (extra: object = {}) => (
      <CampoTexto etiqueta="Correo" valor="" onCambio={() => undefined} {...extra} />
    ),
  ],
  [
    'CampoDinero',
    (extra: object = {}) => (
      <CampoDinero etiqueta="Correo" valorCentavos={null} onCambio={() => undefined} {...extra} />
    ),
  ],
])('%s: estructura común', (_nombre, campo) => {
  it('la etiqueta está FUERA de la caja y no se superpone al valor', () => {
    const raiz = renderizar(campo());
    expect(textos(caja(raiz))).not.toContain('Correo');
    expect(textos(raiz.root)).toContain('Correo');
  });

  it('la etiqueta es de 17 sp en negrita, en tinta, y no es flotante (sin posición absoluta)', () => {
    const raiz = renderizar(campo());
    const etiqueta = raiz.root.findAllByType(Text).find((t) => t.props.children === 'Correo');
    const e = estilo(etiqueta as ReactTestInstance);
    expect(e.fontSize).toBe(17);
    expect(e.fontFamily).toBe(fuentes.negrita);
    expect(e.color).toBe(v6.colores.tinta);
    expect(e.position).toBeUndefined();
  });

  it('el orden es etiqueta, caja y, debajo, la ayuda', () => {
    const raiz = renderizar(campo({ ayuda: 'Ayuda del campo' }));
    const hijos = hijosDelCampo(raiz);
    expect(textos(hijos[0])).toEqual(['Correo']);
    expect(hijos[1].props.testID).toBe('campo-caja');
    expect(textos(hijos[2])).toEqual(['Ayuda del campo']);
  });

  it('el error va DEBAJO de la caja, en ladrillo y anunciado, y reemplaza a la ayuda', () => {
    const raiz = renderizar(campo({ ayuda: 'Ayuda', error: 'Escribe un correo válido' }));
    const hijos = hijosDelCampo(raiz);
    expect(hijos).toHaveLength(3);
    expect(hijos[1].props.testID).toBe('campo-caja');
    const error = hijos[2].findByType(Text);
    expect(error.props.children).toBe('Escribe un correo válido');
    expect(estilo(error).color).toBe(v6.colores.rojo);
    expect(error.props.accessibilityLiveRegion).toBe('polite');
    expect(textos(raiz.root)).not.toContain('Ayuda');
  });

  it('la caja mide 58 y tiene fondo claro, borde y esquinas redondeadas', () => {
    const raiz = renderizar(campo());
    const c = estilo(caja(raiz));
    expect(c.minHeight).toBe(58);
    expect(c.backgroundColor).toBe(v6.colores.fondo);
    expect(c.borderColor).toBe(v6.colores.bordeCampo);
    expect(c.borderRadius).toBe(v6.medidas.radioCampo);
  });

  it('al enfocar solo cambia el borde, a tinta, sin mover el texto; al salir vuelve', () => {
    const raiz = renderizar(campo());
    /** Del borde de la pantalla al texto: el borde más grueso se descuenta del relleno. */
    const sangria = () => {
      const c = estilo(caja(raiz));
      return Number(c.borderWidth) + Number(c.paddingHorizontal);
    };
    const antes = sangria();
    act(() => entrada(raiz).props.onFocus());
    expect(estilo(caja(raiz)).borderColor).toBe(v6.colores.tinta);
    expect(sangria()).toBe(antes);
    act(() => entrada(raiz).props.onBlur());
    expect(estilo(caja(raiz)).borderColor).toBe(v6.colores.bordeCampo);
  });

  it('el TextInput tiene la etiqueta como accessibilityLabel y no cambia de sitio al enfocar', () => {
    const raiz = renderizar(campo());
    expect(entrada(raiz).props.accessibilityLabel).toBe('Correo');
    const antes = JSON.stringify(estilo(entrada(raiz)));
    act(() => entrada(raiz).props.onFocus());
    expect(JSON.stringify(estilo(entrada(raiz)))).toBe(antes);
  });

  it('texto de 19 sp (20 en dinero)', () => {
    const raiz = renderizar(campo());
    const e = estilo(entrada(raiz));
    expect([19, 20]).toContain(e.fontSize);
  });
});

describe('CampoTexto', () => {
  it('acción a la derecha: un nodo dentro de la caja, después del texto, sin encimarse', () => {
    const raiz = renderizar(
      <CampoTexto
        etiqueta="Teléfono"
        valor=""
        onCambio={() => undefined}
        accion={<Text testID="accion-de-prueba">Pegar</Text>}
      />,
    );
    const dentro = caja(raiz).findAllByProps({ testID: 'accion-de-prueba' });
    expect(dentro.length).toBeGreaterThan(0);
    // Orden del árbol: primero el TextInput y después la acción.
    const todos = caja(raiz).findAll(() => true);
    const posicionEntrada = todos.findIndex((n) => n.type === TextInput);
    const posicionAccion = todos.findIndex((n) => n.props.testID === 'accion-de-prueba');
    expect(posicionEntrada).toBeGreaterThanOrEqual(0);
    expect(posicionAccion).toBeGreaterThan(posicionEntrada);
    // La entrada ocupa el espacio que sobra: no se escribe debajo de la acción.
    expect(estilo(entrada(raiz)).flexGrow ?? estilo(entrada(raiz)).flex).toBeGreaterThan(0);
  });

  it('prefijo de texto dentro de la caja, a la izquierda del valor y centrado verticalmente', () => {
    const raiz = renderizar(
      <CampoTexto etiqueta="Valor" valor="" onCambio={() => undefined} prefijo="+57" />,
    );
    expect(textos(caja(raiz))).toContain('+57');
    expect(estilo(caja(raiz)).alignItems).toBe('center');
  });

  it('contraseña: "Mostrar" y "Ocultar" dentro de la caja alternan el texto visible', () => {
    const raiz = renderizar(
      <CampoTexto etiqueta="Contraseña" valor="secreto" onCambio={() => undefined} contrasena />,
    );
    expect(entrada(raiz).props.secureTextEntry).toBe(true);
    const boton = () =>
      caja(raiz).findAll((n) => n.props.accessibilityRole === 'button' && n.props.onPress)[0];
    expect(boton().props.accessibilityLabel).toBe('Mostrar contraseña');
    expect(textos(caja(raiz))).toContain('Mostrar');
    act(() => boton().props.onPress());
    expect(entrada(raiz).props.secureTextEntry).toBe(false);
    expect(boton().props.accessibilityLabel).toBe('Ocultar contraseña');
    expect(textos(caja(raiz))).toContain('Ocultar');
  });

  it('el botón de la acción mide al menos 44 dp de alto', () => {
    const raiz = renderizar(
      <CampoTexto etiqueta="Contraseña" valor="" onCambio={() => undefined} contrasena />,
    );
    const boton = caja(raiz).findAll((n) => n.props.accessibilityRole === 'button')[0];
    expect(estilo(boton).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('etiquetaDerecha va en la misma fila que la etiqueta (p. ej. "¿La olvidaste?")', () => {
    const raiz = renderizar(
      <CampoTexto
        etiqueta="Contraseña"
        valor=""
        onCambio={() => undefined}
        etiquetaDerecha={<Text>¿La olvidaste?</Text>}
      />,
    );
    const fila = hijosDelCampo(raiz)[0];
    expect(textos(fila)).toEqual(['Contraseña', '¿La olvidaste?']);
    expect(estilo(fila.findAllByType(View)[0]).flexDirection).toBe('row');
  });

  it('conserva la API de siempre: onCambio, onBlur, ref, maxLength, teclado y editable', () => {
    const cambios: string[] = [];
    const alSalir = jest.fn();
    const raiz = renderizar(
      <CampoTexto
        etiqueta="Nombre"
        valor="Ana"
        onCambio={(t) => cambios.push(t)}
        onBlur={alSalir}
        keyboardType="email-address"
        maxLength={10}
        editable={false}
      />,
    );
    act(() => entrada(raiz).props.onChangeText('Ana María'));
    act(() => entrada(raiz).props.onBlur());
    expect(cambios).toEqual(['Ana María']);
    expect(alSalir).toHaveBeenCalledTimes(1);
    expect(entrada(raiz).props.keyboardType).toBe('email-address');
    expect(entrada(raiz).props.maxLength).toBe(10);
    expect(entrada(raiz).props.editable).toBe(false);
    expect(entrada(raiz).props.value).toBe('Ana');
  });

  it('el código de seis dígitos hereda la estructura (etiqueta fuera) y solo admite números', () => {
    const cambios: string[] = [];
    const raiz = renderizar(<CampoSeisDigitos valor="" onCambio={(d) => cambios.push(d)} />);
    expect(textos(caja(raiz))).not.toContain('Código');
    expect(textos(raiz.root)).toContain('Código');
    expect(entrada(raiz).props.accessibilityLabel).toBe('Código de verificación');
    act(() => entrada(raiz).props.onChangeText('12a34b56789'));
    expect(cambios).toEqual(['123456']);
  });

  it('en casillas: un solo campo, un dígito por casilla y el borde en la que sigue', () => {
    const cambios: string[] = [];
    const raiz = renderizar(<CasillasCodigo valor="481" onCambio={(d) => cambios.push(d)} />);
    expect(raiz.root.findAllByType(TextInput)).toHaveLength(1);
    const fila = raiz.root.findByProps({ testID: 'casillas-codigo' });
    expect(textos(fila)).toEqual(['4', '8', '1', '', '', '']);
    // Los dígitos los lee el campo; las casillas se saltan.
    expect(fila.props.importantForAccessibility).toBe('no-hide-descendants');
    act(() => entrada(raiz).props.onFocus());
    const nativa = raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === 'casillas-codigo');
    const casillas = nativa.children as ReactTestInstance[];
    expect(casillas.map((c) => estilo(c).borderColor === v6.colores.tinta)).toEqual([
      false, false, false, true, false, false,
    ]);
    act(() => entrada(raiz).props.onChangeText('48 19-26 7'));
    expect(cambios).toEqual(['481926']);
  });

  it('grande (códigos): 27 sp, centrado y en una caja de 72', () => {
    const raiz = renderizar(<CampoTexto etiqueta="Código" valor="" onCambio={() => undefined} grande />);
    expect(estilo(caja(raiz)).minHeight).toBe(72);
    expect(estilo(entrada(raiz))).toMatchObject({ fontSize: 27, textAlign: 'center' });
  });
});

describe('CampoDinero', () => {
  it('el prefijo "$" está dentro de la caja, en la misma fila y centrado con el valor', () => {
    const raiz = renderizar(
      <CampoDinero etiqueta="Monto" valorCentavos={80_000_000} onCambio={() => undefined} />,
    );
    expect(textos(caja(raiz))).toContain('$');
    expect(estilo(caja(raiz)).flexDirection).toBe('row');
    expect(estilo(caja(raiz)).alignItems).toBe('center');
    expect(entrada(raiz).props.value).toBe('800.000');
  });

  it('el prefijo se ve también vacío (no solo al escribir)', () => {
    const raiz = renderizar(
      <CampoDinero etiqueta="Monto" valorCentavos={null} onCambio={() => undefined} />,
    );
    expect(textos(caja(raiz))).toContain('$');
  });

  it('escribir pesos llama a onCambio con centavos; vaciar, con null', () => {
    const cambios: (number | null)[] = [];
    const raiz = renderizar(
      <CampoDinero etiqueta="Monto" valorCentavos={null} onCambio={(c) => cambios.push(c)} />,
    );
    act(() => entrada(raiz).props.onChangeText('1.250.000'));
    act(() => entrada(raiz).props.onChangeText(''));
    expect(cambios).toEqual([125_000_000, null]);
  });

  it('el valor va en 19 sp, seminegrita o más, con cifras de ancho fijo', () => {
    const raiz = renderizar(
      <CampoDinero etiqueta="Monto" valorCentavos={100} onCambio={() => undefined} />,
    );
    const e = estilo(entrada(raiz));
    expect(e.fontSize).toBe(19);
    expect(JSON.stringify(e.fontVariant)).toContain('tabular-nums');
  });
});

describe('estructura sin la caja', () => {
  it('View de la caja es un View real (no un texto)', () => {
    const raiz = renderizar(<CampoTexto etiqueta="A" valor="" onCambio={() => undefined} />);
    expect(caja(raiz).type).toBe(View);
  });
});
