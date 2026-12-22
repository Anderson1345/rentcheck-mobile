import type { ReactElement } from 'react';
import { Animated, StyleSheet, Text, type TextStyle, type ViewStyle } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import { tipografiaV5, v2, v5 } from '../../../tema';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';
import { FilaCola } from '../FilaCola';
import { FilaLibro } from '../FilaLibro';
import { FilaNavegacion } from '../FilaNavegacion';
import { Titular } from '../Titular';

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const estiloDe = (nodo: ReactTestInstance) =>
  StyleSheet.flatten(nodo.props.style) as TextStyle & ViewStyle;
const botones = (raiz: ReactTestRenderer) =>
  raiz.root.findAll(
    (n) =>
      ['button', 'link'].includes(n.props.accessibilityRole) && typeof n.props.onPress === 'function',
  );
/** El Pressable resuelve su estilo en la vista nativa. */
const nativo = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === id);

afterEach(() => jest.restoreAllMocks());

describe('tokens v5', () => {
  it('reutiliza los colores de la v2 y agrega los nuevos del LEEME', () => {
    expect(v5.colores.crema).toBe(v2.colores.yeso);
    expect(v5.colores.tinta).toBe(v2.colores.tinta);
    expect(v5.colores.ambar).toBe(v2.colores.ambar);
    expect(v5.colores).toMatchObject({
      papel: '#FFFDF8',
      sello: '#8A5A00',
      campoFondo: '#FBF8F2',
      campoBorde: '#CFC4B2',
      segmentoFondo: '#E9E2D5',
      resaltado: '#FBEFC8',
      navTexto: '#AEBBB5',
      insignia: '#E36A3C',
      emergenciaFondo: '#F7DED3',
      emergenciaTexto: '#5E2410',
      tintaSuave: '#C9D3CE',
      anotacion: '#2F5A86',
    });
  });

  it('la ceja es Plex Mono 12 en mayúsculas con interletra 0,7 y la cifra es tabular', () => {
    expect(tipografiaV5.ceja).toMatchObject({
      fontFamily: v2.fuentes.mono,
      fontSize: 12,
      letterSpacing: 0.7,
      textTransform: 'uppercase',
    });
    expect(tipografiaV5.cifra).toMatchObject({
      fontFamily: v2.fuentes.mono,
      fontVariant: ['tabular-nums'],
    });
  });
});

describe('Ceja, Titular y Cifra', () => {
  it('Ceja: mayúsculas visuales sin cambiar el texto', () => {
    const raiz = montar(<Ceja>Diciembre 2026</Ceja>);
    expect(textos(raiz)).toEqual(['Diciembre 2026']);
    expect(estiloDe(raiz.root.findByType(Text))).toMatchObject({
      textTransform: 'uppercase',
      fontSize: 12,
      color: v5.colores.textoTer,
    });
  });

  it('Ceja sobre tinta usa el gris claro', () => {
    const raiz = montar(<Ceja sobreTinta>Llave Bre-B</Ceja>);
    expect(estiloDe(raiz.root.findByType(Text)).color).toBe(v5.colores.navTexto);
  });

  it('Titular: es un encabezado y su tamaño queda entre 28 y 46', () => {
    const raiz = montar(<Titular tamano={80}>Pagos</Titular>);
    const texto = raiz.root.findByType(Text);
    expect(texto.props.accessibilityRole).toBe('header');
    expect(estiloDe(texto)).toMatchObject({ fontFamily: v2.fuentes.tituloFuerte, fontSize: 46 });
    const chico = montar(<Titular tamano={10}>Pagos</Titular>);
    expect(estiloDe(chico.root.findByType(Text)).fontSize).toBe(28);
  });

  it('Titular de sección: entre 20 y 26', () => {
    const raiz = montar(<Titular nivel="seccion">Por hacer</Titular>);
    expect(estiloDe(raiz.root.findByType(Text)).fontSize).toBe(22);
    const grande = montar(
      <Titular nivel="seccion" tamano={40}>
        Por hacer
      </Titular>,
    );
    expect(estiloDe(grande.root.findByType(Text)).fontSize).toBe(26);
  });

  it('Cifra: Plex Mono tabular, 13 a 24, y la fuerte usa el peso 600', () => {
    const raiz = montar(
      <Cifra tamano={60} fuerte>
        $ 1.850.000
      </Cifra>,
    );
    expect(estiloDe(raiz.root.findByType(Text))).toMatchObject({
      fontFamily: v2.fuentes.monoFuerte,
      fontSize: 24,
      fontVariant: ['tabular-nums'],
    });
    const chica = montar(<Cifra tamano={8}>4 dic</Cifra>);
    expect(estiloDe(chica.root.findByType(Text))).toMatchObject({
      fontFamily: v2.fuentes.mono,
      fontSize: 13,
    });
  });
});

describe('FilaCola', () => {
  it('numera con dos cifras, toda la fila se toca y se lee de una vez', () => {
    const alTocar = jest.fn();
    const raiz = montar(
      <FilaCola
        testID="cola"
        numero={1}
        titulo="Revisar 2 comprobantes"
        subtitulo="Camilo, diciembre"
        onPress={alTocar}
      />,
    );
    expect(textos(raiz)).toEqual(['01', 'Revisar 2 comprobantes', 'Camilo, diciembre']);
    const fila = botones(raiz)[0];
    expect(fila.props.accessibilityLabel).toBe('Revisar 2 comprobantes, Camilo, diciembre');
    expect(estiloDe(nativo(raiz, 'cola')).minHeight).toBeGreaterThanOrEqual(48);
    act(() => fila.props.onPress());
    expect(alTocar).toHaveBeenCalledTimes(1);
  });

  it('muestra el distintivo y el objeto, y admite una etiqueta propia', () => {
    const raiz = montar(
      <FilaCola
        numero={12}
        titulo="El citófono no suena"
        distintivo="Urgente"
        objeto={<Text>foto</Text>}
        accessibilityLabel="Arreglo urgente: el citófono no suena"
        onPress={jest.fn()}
      />,
    );
    expect(textos(raiz)).toEqual(['12', 'foto', 'El citófono no suena', 'Urgente']);
    expect(botones(raiz)[0].props.accessibilityLabel).toBe(
      'Arreglo urgente: el citófono no suena',
    );
  });
});

describe('FilaLibro', () => {
  const detalle = <Text>Recibo n.º 0046</Text>;

  it('se expande en el sitio y dice si está abierta', () => {
    const raiz = montar(
      <FilaLibro testID="libro" ventana="pagado" mes="Noviembre" estado="Pagado" nota="5 nov">
        {detalle}
      </FilaLibro>,
    );
    const fila = () => botones(raiz)[0];
    expect(fila().props.accessibilityState).toEqual({ expanded: false });
    expect(fila().props.accessibilityLabel).toBe('Noviembre: Pagado, 5 nov');
    expect(textos(raiz)).not.toContain('Recibo n.º 0046');
    expect(estiloDe(nativo(raiz, 'libro')).minHeight).toBeGreaterThanOrEqual(48);

    act(() => fila().props.onPress());
    expect(fila().props.accessibilityState).toEqual({ expanded: true });
    expect(textos(raiz)).toContain('Recibo n.º 0046');

    act(() => fila().props.onPress());
    expect(textos(raiz)).not.toContain('Recibo n.º 0046');
  });

  it('controlada: avisa y no se abre sola', () => {
    const alCambiar = jest.fn();
    const raiz = montar(
      <FilaLibro
        ventana="revision"
        mes="Diciembre"
        estado="En revisión"
        monto="$ 1.850.000"
        abierta={false}
        onCambiar={alCambiar}
      >
        {detalle}
      </FilaLibro>,
    );
    expect(botones(raiz)[0].props.accessibilityLabel).toBe(
      'Diciembre: En revisión, $ 1.850.000',
    );
    act(() => botones(raiz)[0].props.onPress());
    expect(alCambiar).toHaveBeenCalledWith(true);
    expect(textos(raiz)).not.toContain('Recibo n.º 0046');
  });

  it('sin detalle no se anuncia como expandible; con onPress abre otra pantalla (enlace)', () => {
    const alTocar = jest.fn();
    const raiz = montar(
      <FilaLibro ventana="mora" mes="Octubre" estado="Vencido" onPress={alTocar} />,
    );
    expect(botones(raiz)[0].props.accessibilityState).toBeUndefined();
    expect(botones(raiz)[0].props.accessibilityRole).toBe('link');
    expect(botones(raiz)[0].props.accessibilityLabel).toBe('Octubre: Vencido');
    act(() => botones(raiz)[0].props.onPress());
    expect(alTocar).toHaveBeenCalled();
  });

  it('la que se expande sigue siendo un botón, y sin estado la etiqueta no deja los dos puntos', () => {
    const expandible = montar(
      <FilaLibro ventana="pagado" mes="Octubre" estado="Pagado">
        <Text>Detalle</Text>
      </FilaLibro>,
    );
    expect(botones(expandible)[0].props.accessibilityRole).toBe('button');
    const sinEstado = montar(<FilaLibro ventana="fuera" mes="Octubre" estado="" onPress={jest.fn()} />);
    expect(botones(sinEstado)[0].props.accessibilityLabel).toBe('Octubre');
  });

  it('sin detalle ni onPress no es tocable', () => {
    const raiz = montar(<FilaLibro ventana="fuera" mes="Enero" estado="Fuera del contrato" />);
    expect(botones(raiz)).toHaveLength(0);
    expect(textos(raiz)).toEqual(expect.arrayContaining(['Enero', 'Fuera del contrato']));
  });

  it('la ventana del margen lleva la marca del estado (✓ en pagado)', () => {
    const raiz = montar(<FilaLibro ventana="pagado" mes="Noviembre" estado="Pagado" />);
    expect(textos(raiz)).toContain('✓');
  });

  it('la flecha gira con animación nativa; con «reducir movimiento», sin animar', async () => {
    const animar = jest.spyOn(Animated, 'timing');
    const normal = montar(
      <FilaLibro ventana="pagado" mes="Noviembre" estado="Pagado">
        {detalle}
      </FilaLibro>,
    );
    await act(async () => botones(normal)[0].props.onPress());
    expect(animar.mock.calls.at(-1)?.[1]).toMatchObject({ toValue: 1, useNativeDriver: true });
    act(() => normal.unmount());

    animar.mockClear();
    const { AccessibilityInfo } = jest.requireActual<typeof import('react-native')>('react-native');
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const quieta = montar(
      <FilaLibro ventana="pagado" mes="Noviembre" estado="Pagado">
        {detalle}
      </FilaLibro>,
    );
    await act(async () => undefined);
    await act(async () => botones(quieta)[0].props.onPress());
    expect(animar).not.toHaveBeenCalled();
  });
});

describe('límite de líneas y filas de navegación', () => {
  it('FilaCola limita lo que se ve, pero la etiqueta accesible lleva el texto completo', () => {
    const largo = 'Gotea la llave del lavamanos del baño principal y moja el mueble de abajo';
    const raiz = montar(
      <FilaCola
        numero={1}
        titulo={largo}
        subtitulo="Apto 101"
        lineasTitulo={2}
        lineasSubtitulo={1}
        onPress={jest.fn()}
      />,
    );
    const lineas = (texto: string) =>
      raiz.root.findAllByType(Text).find((t) => t.props.children === texto)?.props.numberOfLines;
    expect(lineas(largo)).toBe(2);
    expect(lineas('Apto 101')).toBe(1);
    expect(botones(raiz)[0].props.accessibilityLabel).toBe(`${largo}, Apto 101`);
  });

  it('FilaNavegacion es un enlace que se lee completo', () => {
    const alTocar = jest.fn();
    const raiz = montar(
      <FilaNavegacion titulo="Arreglos" detalle="6 abiertos" onPress={alTocar} />,
    );
    const [fila] = botones(raiz);
    expect(fila.props).toMatchObject({
      accessibilityRole: 'link',
      accessibilityLabel: 'Arreglos, 6 abiertos',
    });
    act(() => fila.props.onPress());
    expect(alTocar).toHaveBeenCalledTimes(1);
  });
});
