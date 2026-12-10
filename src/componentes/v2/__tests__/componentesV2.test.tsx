import { Text, TextInput } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { CeldasCodigo, cuerpoDelCodigo } from '../acceso/CeldasCodigo';
import { AccionPrincipal } from '../AccionPrincipal';
import { BarraInferiorTexto } from '../BarraInferiorTexto';
import { Fila } from '../Fila';
import { PestanasTexto } from '../PestanasTexto';
import { Ventana } from '../Ventana';

jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

function montar(elemento: React.ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const porId = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);

describe('Ventana', () => {
  it.each(['pagado', 'revision', 'sinReportar', 'mora', 'libre'] as const)('dibuja el estado %s', (estado) => {
    const raiz = montar(<Ventana estado={estado} />);
    expect(porId(raiz, `ventana-${estado}`).length).toBeGreaterThan(0);
    raiz.unmount();
  });

  it('en revisión usa el patrón rayado, no un color liso', () => {
    const raiz = montar(<Ventana estado="revision" />);
    expect(raiz.root.findAll((n) => n.props.testID === 'rayado').length).toBeGreaterThan(0);
    raiz.unmount();
  });

  it('solo se lee si trae una etiqueta; si no, queda oculta al lector de pantalla', () => {
    const decorativa = montar(<Ventana estado="pagado" />);
    expect(porId(decorativa, 'ventana-pagado')[0].props.accessibilityElementsHidden).toBe(true);
    const conTexto = montar(<Ventana estado="pagado" accessibilityLabel="Pagado" />);
    expect(porId(conTexto, 'ventana-pagado')[0].props.accessibilityLabel).toBe('Pagado');
    decorativa.unmount();
    conTexto.unmount();
  });
});

describe('Fila', () => {
  it('muestra título, subtítulo y lo de la derecha, y responde al toque', () => {
    const alTocar = jest.fn();
    const raiz = montar(
      <Fila
        estado="pagado"
        titulo="Apto 301"
        subtitulo="Camilo Pérez"
        derecha="$1.250.000"
        onPress={alTocar}
      />,
    );
    expect(textos(raiz)).toEqual(expect.arrayContaining(['Apto 301', 'Camilo Pérez', '$1.250.000']));
    const fila = raiz.root.find(
      (n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function',
    );
    act(() => fila.props.onPress());
    expect(alTocar).toHaveBeenCalledTimes(1);
    raiz.unmount();
  });
});

describe('AccionPrincipal', () => {
  it('muestra el texto de carga y no deja pulsar mientras carga', () => {
    const alPulsar = jest.fn();
    const raiz = montar(
      <AccionPrincipal titulo="Entrar" tituloCargando="Entrando…" cargando onPress={alPulsar} />,
    );
    expect(textos(raiz)).toContain('Entrando…');
    const boton = raiz.root.find((n) => n.props.accessibilityRole === 'button');
    expect(boton.props.disabled).toBe(true);
    raiz.unmount();
  });
});

describe('BarraInferiorTexto', () => {
  const pestanas = [
    { clave: 'panel', etiqueta: 'Panel' },
    { clave: 'pagos-arrendador', etiqueta: 'Pagos' },
  ];

  it('marca la activa, pone el contador en la insignia y selecciona por clave', () => {
    const alSeleccionar = jest.fn();
    const raiz = montar(
      <BarraInferiorTexto
        pestanas={pestanas}
        activa="panel"
        onSeleccionar={alSeleccionar}
        insignias={{ 'pagos-arrendador': 3 }}
      />,
    );
    const tabs = raiz.root.findAll((n) => n.props.accessibilityRole === 'tab' && n.props.onPress);
    expect(tabs).toHaveLength(2);
    expect(tabs[0].props.accessibilityState).toEqual({ selected: true });
    expect(tabs[1].props.accessibilityLabel).toBe('Pagos, 3 pendientes');
    expect(textos(raiz)).toEqual(expect.arrayContaining(['Panel', 'Pagos', '3']));
    expect(porId(raiz, 'insignia-pagos-arrendador')).toHaveLength(1);
    act(() => tabs[1].props.onPress());
    expect(alSeleccionar).toHaveBeenCalledWith('pagos-arrendador');
    raiz.unmount();
  });

  it('sin pendientes no escribe contador ni pinta la insignia', () => {
    const raiz = montar(
      <BarraInferiorTexto pestanas={pestanas} activa="panel" onSeleccionar={jest.fn()} />,
    );
    expect(textos(raiz)).toEqual(['Panel', 'Pagos']);
    expect(porId(raiz, 'insignia-pagos-arrendador')).toHaveLength(0);
    raiz.unmount();
  });
});

describe('PestanasTexto', () => {
  it('cambia de pestaña y marca la activa', () => {
    const alCambiar = jest.fn();
    const raiz = montar(
      <PestanasTexto
        pestanas={[
          { clave: 'a', etiqueta: 'Por revisar' },
          { clave: 'b', etiqueta: 'Historial' },
        ]}
        activa="a"
        onCambio={alCambiar}
      />,
    );
    const tabs = raiz.root.findAll((n) => n.props.accessibilityRole === 'tab' && n.props.onPress);
    expect(tabs[0].props.accessibilityState).toEqual({ selected: true });
    act(() => tabs[1].props.onPress());
    expect(alCambiar).toHaveBeenCalledWith('b');
    raiz.unmount();
  });
});

describe('CeldasCodigo', () => {
  it('cuerpoDelCodigo quita el prefijo RC y los guiones', () => {
    expect(cuerpoDelCodigo('RC-AB3D-9K')).toBe('AB3D9K');
    expect(cuerpoDelCodigo('')).toBe('');
    expect(cuerpoDelCodigo('RC-')).toBe('');
  });

  it('enciende una celda por carácter escrito y deja pasar lo que se escribe', () => {
    const alCambiar = jest.fn();
    const raiz = montar(<CeldasCodigo valor="RC-AB3D-9K" onCambio={alCambiar} />);
    const celdas = raiz.root.findAll(
      (n) => typeof n.type === 'string' && /^celda-\d$/.test(String(n.props.testID)),
    );
    expect(celdas).toHaveLength(8);
    const llenas = celdas.map((c) => c.findAllByType(Text)[0].props.children);
    expect(llenas.slice(0, 6)).toEqual(['A', 'B', '3', 'D', '9', 'K']);
    const campo = raiz.root.findByType(TextInput);
    expect(campo.props.accessibilityLabel).toBe('Código de activación');
    act(() => campo.props.onChangeText('RC-ZZ'));
    expect(alCambiar).toHaveBeenCalledWith('RC-ZZ');
    raiz.unmount();
  });
});
