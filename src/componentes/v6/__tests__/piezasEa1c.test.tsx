// Las piezas de EA1-C: qué se lee, qué se toca y cómo se acomodan a 360 dp y con letra 1,6.
import { type ReactElement, useState } from 'react';
import { AccessibilityInfo, Dimensions, StyleSheet, Text, TextInput, View, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { Caras } from '../Caras';
import { CampoBuscar } from '../CampoBuscar';
import { Fachada } from '../Escena';
import { EscenaMomento } from '../EscenaMomento';
import { BarraOpciones } from '../Opciones';
import { type DatosPuerta, PuertaAncha, Puertas } from '../Puertas';
import { RespuestaPuesta } from '../RespuestaPuesta';
import { Tira } from '../Tira';
import { VerMas } from '../VerMas';

jest.mock('../useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const original = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
const conLetra = (fontScale: number) => {
  const medidas = { width: 360, height: 740, scale: 3, fontScale };
  Dimensions.set({ window: medidas, screen: medidas });
};
beforeEach(() => conLetra(1));
afterEach(() => {
  Dimensions.set(original);
  jest.restoreAllMocks();
});

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(<View>{elemento}</View>, { createNodeMock: () => ({}) });
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const nativo = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const estilo = (n: { props: Record<string, unknown> }): ViewStyle => StyleSheet.flatten(n.props.style as ViewStyle) ?? {};
const tocable = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.find((n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function');

describe('Puertas', () => {
  const puerta = (titulo: string, mas: Partial<DatosPuerta> = {}): DatosPuerta => ({
    clave: titulo,
    titulo,
    dibujo: 'casa',
    onPress: jest.fn(),
    ...mas,
  });
  const anchos = (raiz: ReactTestRenderer) =>
    nativo(raiz, 'puertas')[0].children.map((n) => (typeof n === 'string' ? null : estilo(n).width));

  it('cada una es un solo botón y se lee entera', () => {
    const tocar = jest.fn();
    const raiz = montar(
      <Puertas puertas={[puerta('Cobrar', { dato: '4 personas', tono: 'rojo', onPress: tocar })]} />,
    );
    const boton = tocable(raiz, 'Cobrar, 4 personas');
    expect(boton.props.accessibilityRole).toBe('button');
    act(() => boton.props.onPress());
    expect(tocar).toHaveBeenCalled();
    expect(textos(raiz)).toEqual(['Cobrar', '4 personas']);
  });

  it('las que no aplican no dejan hueco y el orden no cambia; la suelta va al centro', () => {
    const raiz = montar(<Puertas puertas={[puerta('Fotos'), null, puerta('Datos'), false, puerta('Precio')]} />);
    expect(textos(raiz)).toEqual(['Fotos', 'Datos', 'Precio']);
    expect(estilo(nativo(raiz, 'puertas')[0]).justifyContent).toBe('center');
    expect(montar(<Puertas puertas={[null]} />).root.findAllByType(Text)).toHaveLength(0);
  });

  it('de a tres; con letra 1,3 pasan a dos por fila', () => {
    const tres = [puerta('Servicios'), puerta('Contrato'), puerta('Historia')];
    expect(anchos(montar(<Puertas porFila={3} puertas={tres} />))[0]).toBe(`${100 / 3}%`);
    conLetra(1.3);
    expect(anchos(montar(<Puertas porFila={3} puertas={tres} />))[0]).toBe('50%');
  });

  it('con letra 1,6, si un nombre no cabe en dos renglones, va en una fila con la figura al lado', () => {
    conLetra(1.6);
    const largas = montar(<Puertas puertas={[puerta('Cuando alguien se va'), puerta('Cambiar un contrato')]} />);
    expect(anchos(largas)).toEqual([undefined, undefined]);
    expect(estilo(nativo(largas, 'puerta-Cuando alguien se va')[0]).flexDirection).toBe('row');
    const cortas = montar(<Puertas puertas={[puerta('Pagos'), puerta('Datos')]} />);
    expect(anchos(cortas)).toEqual(['50%', '50%']);
  });

  it('ancha: el nombre, el valor en grande y cómo va', () => {
    const raiz = montar(
      <PuertaAncha titulo="Arriendo" valor="$1.300.000" dato="Por revisar" dibujo="billetes" onPress={jest.fn()} />,
    );
    expect(tocable(raiz, 'Arriendo, $1.300.000, Por revisar')).toBeTruthy();
  });
});

describe('RespuestaPuesta', () => {
  // El de React Native ya es un doble compartido: se limpia antes de contar.
  const espiarFoco = () => jest.spyOn(AccessibilityInfo, 'sendAccessibilityEvent').mockClear();
  function Mes({ inicial = 'oct' as 'oct' | 'nov' | null }) {
    const [mes, setMes] = useState(inicial);
    return (
      <RespuestaPuesta pregunta="Es el pago de" respuesta={mes && { oct: 'octubre', nov: 'noviembre' }[mes]}>
        {(cerrar) => (
          <BarraOpciones
            rol="radio"
            accessibilityLabel="Es el pago de"
            activa={mes}
            onCambiar={(m) => {
              setMes(m);
              cerrar();
            }}
            opciones={[
              { clave: 'oct', etiqueta: 'octubre' },
              { clave: 'nov', etiqueta: 'noviembre' },
            ]}
          />
        )}
      </RespuestaPuesta>
    );
  }

  it('cerrada se ve y se lee completa; al tocarla se abre, y al escoger se cierra con lo nuevo', () => {
    const foco = espiarFoco();
    const raiz = montar(<Mes />);
    expect(textos(raiz)).toEqual(['Es el pago de', 'octubre', 'Cambiar']);
    const cerrada = tocable(raiz, 'Es el pago de octubre. Cambiar');
    expect(cerrada.props.accessibilityState).toEqual({ expanded: false });
    expect(foco).not.toHaveBeenCalled();
    act(() => cerrada.props.onPress());
    expect(textos(raiz)).toEqual(['Es el pago de', 'octubre', 'noviembre']);
    // El foco pasa a la primera opción, una sola vez.
    expect(foco).toHaveBeenCalledTimes(1);
    act(() => tocable(raiz, 'noviembre').props.onPress());
    expect(textos(raiz)).toEqual(['Es el pago de', 'noviembre', 'Cambiar']);
  });

  it('lo que falta queda abierto, y no le quita el foco a nadie', () => {
    const foco = espiarFoco();
    const raiz = montar(<Mes inicial={null} />);
    expect(textos(raiz)).toEqual(['Es el pago de', 'octubre', 'noviembre']);
    expect(foco).not.toHaveBeenCalled();
  });

  it('un campo de texto no se cierra mientras se escribe: tiene «Listo»', () => {
    const raiz = montar(
      <RespuestaPuesta pregunta="Nombre" respuesta="Apto 202" conListo>
        {() => <TextInput accessibilityLabel="Nombre" />}
      </RespuestaPuesta>,
    );
    act(() => tocable(raiz, 'Nombre Apto 202. Cambiar').props.onPress());
    expect(raiz.root.findAllByType(TextInput)).toHaveLength(1);
    act(() => tocable(raiz, 'Listo, Nombre').props.onPress());
    expect(raiz.root.findAllByType(TextInput)).toHaveLength(0);
  });
});

describe('Fachada', () => {
  const gente = [
    { clave: 'j', nombre: 'Julián', estado: 'debe 3 meses', clase: 'debe' as const },
    { clave: 'a', nombre: 'Andrés', estado: 'Por revisar', clase: 'revision' as const },
  ];

  it('cada ventana es un botón que dice de quién es y cómo va', () => {
    const elegir = jest.fn();
    const raiz = montar(<Fachada prefijo="persona" ventanas={gente} onElegir={elegir} />);
    act(() => tocable(raiz, 'Julián, debe 3 meses').props.onPress());
    expect(elegir).toHaveBeenCalledWith('j');
  });

  it('sin estado a la vista, igual lo dice en voz alta', () => {
    const raiz = montar(<Fachada ventanas={[{ clave: '1', nombre: 'octubre', clase: 'debe' }]} elegida="1" onElegir={jest.fn()} />);
    expect(tocable(raiz, 'octubre: Debe').props.accessibilityState).toEqual({ selected: true });
  });

  it('el ladrillo cubre el muro sin estirarse', () => {
    const raiz = montar(<Fachada ventanas={gente} />);
    const muro = nativo(raiz, 'ladrillo')[0];
    act(() => muro.props.onLayout({ nativeEvent: { layout: { width: 324, height: 160 } } }));
    const piezas = muro.findAll((n) => typeof n.type === 'string' && estilo(n).width === 216);
    // 2 a lo ancho por 2 a lo alto.
    expect(new Set(piezas.map((p) => `${estilo(p).left},${estilo(p).top}`))).toEqual(new Set(['0,0', '216,0', '0,150', '216,150']));
  });
});

describe('lo demás', () => {
  it('EscenaMomento: título, una línea y sus botones; la imagen no se lee y ya tiene su alto', () => {
    const raiz = montar(<EscenaMomento tema="ambar" escena="pago" raiz="Hola, Rodrigo" titulo="3 pagos por revisar" bajada="De Andrés" />);
    expect(textos(raiz)).toEqual(['Hola, Rodrigo', '3 pagos por revisar', 'De Andrés']);
    const escena = raiz.root.findAll((n) => n.props.testID === 'escena-pago')[0];
    expect(escena.props.accessible).toBe(false);
    expect(estilo(escena).height).toBe(218);
  });

  it('Caras: de a tres, con su nombre; de a dos con letra grande', () => {
    const tocar = jest.fn();
    const caras = [{ clave: '1', nombre: 'Julián Herrera', uri: null, dibujo: 'casa' as const, onPress: tocar }];
    const raiz = montar(<Caras caras={caras} />);
    act(() => tocable(raiz, 'Julián Herrera').props.onPress());
    expect(tocar).toHaveBeenCalled();
    const ancho = (r: ReactTestRenderer) => estilo(nativo(r, 'caras')[0].children[0] as never).width;
    expect(ancho(raiz)).toBe(`${100 / 3}%`);
    conLetra(1.6);
    expect(ancho(montar(<Caras caras={caras} />))).toBe('50%');
  });

  it('Tira: dos renglones en un botón de más de 48; sin acción, solo informa', () => {
    const raiz = montar(<Tira testID="t" dibujo="factura" titulo="El recibo del agua" dato="Falta la parte de Diana" onPress={jest.fn()} />);
    expect(tocable(raiz, 'El recibo del agua, Falta la parte de Diana')).toBeTruthy();
    expect(estilo(nativo(raiz, 't')[0]).minHeight).toBe(92);
    const quieta = montar(<Tira dibujo="factura" titulo="El recibo del agua" />);
    expect(quieta.root.findAll((n) => n.props.accessibilityRole === 'button')).toHaveLength(0);
  });

  it('VerMas: abre y cierra, y lo dice', () => {
    const raiz = montar(
      <VerMas titulo="Ver cómo quedaría">
        <Text>La cuenta</Text>
      </VerMas>,
    );
    expect(textos(raiz)).toEqual(['Ver cómo quedaría']);
    act(() => tocable(raiz, 'Ver cómo quedaría').props.onPress());
    expect(textos(raiz)).toEqual(['La cuenta', 'Ver menos']);
    expect(tocable(raiz, 'Ver menos').props.accessibilityState).toEqual({ expanded: true });
  });

  it('CampoBuscar: avisa lo que se escribe', () => {
    const cambiar = jest.fn();
    const raiz = montar(<CampoBuscar valor="" onCambiar={cambiar} indicacion="Busca o pregunta algo" />);
    act(() => raiz.root.findByType(TextInput).props.onChangeText('luz'));
    expect(cambiar).toHaveBeenCalledWith('luz');
    expect(raiz.root.findByType(TextInput).props.accessibilityLabel).toBe('Busca o pregunta algo');
  });
});
