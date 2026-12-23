import type { ReactElement } from 'react';
import { Animated, StyleSheet, Text, type TextStyle, View, type ViewStyle } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { v6 } from '../../../tema';
import { BotonDoble, Enlace, Pildora } from '../Acciones';
import { Boton } from '../Boton';
import { CabeceraCifra, CabeceraLugar, CabeceraMomento, CabeceraTitulo } from '../Cabeceras';
import { cabenEnBarra } from '../cabenEnBarra';
import { TEXTO_VENTANA, VENTANA_DE_ESTADO, VentanaMes } from '../Escena';
import { AvisoV6, Celda, Dato, Fila, Pasos } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeInmueble, dibujoDeUnidad } from '../lugares';
import { BarraOpciones, Casilla, Interruptor, OpcionConCirculo } from '../Opciones';

let mockReducir = false;
jest.mock('../../v2/useReducirMovimiento', () => ({ useReducirMovimiento: () => mockReducir }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(<View>{elemento}</View>);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const tocable = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.find(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  );
const nativos = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const estilo = (raiz: ReactTestRenderer, id: string) =>
  StyleSheet.flatten(nativos(raiz, id)[0].props.style) as ViewStyle & TextStyle;

beforeEach(() => {
  mockReducir = false;
});
afterEach(() => jest.restoreAllMocks());

describe('Boton', () => {
  it('dice qué se hace; lo que va a pasar va en la pista del lector', () => {
    const raiz = montar(<Boton titulo="Aprobar el pago" detalle="Andrés recibe su recibo" onPress={jest.fn()} />);
    const boton = tocable(raiz, 'Aprobar el pago');
    expect(boton.props.accessibilityHint).toBe('Andrés recibe su recibo');
    expect(textos(raiz)).toEqual(['Aprobar el pago', 'Andrés recibe su recibo']);
  });

  it('mientras carga cambia el texto, avisa «ocupado» y no se puede pulsar otra vez', () => {
    const raiz = montar(
      <Boton titulo="Aprobar" tituloCargando="Aprobando…" detalle="Algo" cargando onPress={jest.fn()} />,
    );
    const boton = tocable(raiz, 'Aprobando…');
    expect(textos(raiz)).toEqual(['Aprobando…']);
    expect(boton.props.disabled).toBe(true);
    expect(boton.props.accessibilityState).toEqual({ disabled: true, busy: true });
  });

  it('al presionar crece el círculo; con «reducir movimiento» no hay animación, solo cambia el color', () => {
    const animar = jest.spyOn(Animated, 'timing');
    const normal = montar(<Boton testID="b" titulo="Seguir" onPress={jest.fn()} />);
    act(() => tocable(normal, 'Seguir').props.onPressIn());
    expect(animar).toHaveBeenCalledTimes(1);
    animar.mockClear();
    mockReducir = true;
    const quieto = montar(<Boton testID="b" titulo="Seguir" onPress={jest.fn()} />);
    act(() => tocable(quieto, 'Seguir').props.onPressIn());
    expect(animar).not.toHaveBeenCalled();
    expect(estilo(quieto, 'b').backgroundColor).toBe(v6.colores.ambar);
  });

  it('mide 64 aunque vaya compacto', () => {
    const raiz = montar(<Boton testID="b" titulo="Sí" compacto onPress={jest.fn()} />);
    expect(estilo(raiz, 'b').minHeight).toBe(64);
  });
});

describe('acciones', () => {
  it('píldora, enlace y botón doble miden al menos 48 y responden', () => {
    const tocar = jest.fn();
    const raiz = montar(
      <>
        <Pildora testID="p" titulo="Volver" icono="atras" onPress={() => tocar('p')} />
        <Enlace testID="e" titulo="Ver más" onPress={() => tocar('e')} />
        <BotonDoble
          mitades={[
            { titulo: 'Llamar', icono: 'telefono', onPress: () => tocar('ll'), accessibilityLabel: 'Llamar a Ana' },
            { titulo: 'Escribir', icono: 'whatsapp', onPress: () => tocar('es') },
          ]}
        />
      </>,
    );
    expect(estilo(raiz, 'p').minHeight).toBeGreaterThanOrEqual(48);
    expect(estilo(raiz, 'e').minHeight).toBeGreaterThanOrEqual(48);
    for (const e of ['Volver', 'Ver más', 'Llamar a Ana', 'Escribir']) {
      act(() => tocable(raiz, e).props.onPress());
    }
    expect(tocar.mock.calls.flat()).toEqual(['p', 'e', 'll', 'es']);
  });
});

describe('opciones', () => {
  it('cabenEnBarra: cortas sí; largas o con letra grande, no', () => {
    expect(cabenEnBarra(['3 meses', '6 meses', 'Este año'], 324, 1)).toBe(true);
    expect(cabenEnBarra(['Cédula de ciudadanía', 'Pasaporte'], 324, 1)).toBe(false);
    expect(cabenEnBarra(['3 meses', '6 meses', 'Este año'], 324, 2)).toBe(false);
  });

  it('si no caben, ninguna se corta: pueden ocupar varias líneas', () => {
    const opciones = [
      { clave: 'cc', etiqueta: 'Cédula de ciudadanía' },
      { clave: 'pas', etiqueta: 'Pasaporte de otro país' },
      { clave: 'x', etiqueta: 'Permiso por protección temporal' },
    ] as const;
    const raiz = montar(
      <BarraOpciones rol="radio" accessibilityLabel="Documento" opciones={opciones} activa="cc" onCambiar={jest.fn()} />,
    );
    for (const t of raiz.root.findAllByType(Text)) expect(t.props.numberOfLines).toBeUndefined();
    expect(tocable(raiz, 'Cédula de ciudadanía').props.accessibilityState).toEqual({ checked: true });
  });

  it('círculo, interruptor y casilla dicen su estado y lo cambian', () => {
    const cambio = jest.fn();
    const raiz = montar(
      <>
        <OpcionConCirculo titulo="Casa" detalle="Completa" elegida onElegir={() => cambio('casa')} />
        <Interruptor titulo="Sin animaciones" valor onCambiar={cambio} />
        <Casilla titulo="Entiendo" valor={false} onCambiar={cambio} />
      </>,
    );
    const casa = tocable(raiz, 'Casa, Completa');
    expect(casa.props.accessibilityRole).toBe('radio');
    expect(casa.props.accessibilityState).toMatchObject({ checked: true });
    expect(tocable(raiz, 'Sin animaciones').props.accessibilityRole).toBe('switch');
    expect(tocable(raiz, 'Entiendo').props.accessibilityRole).toBe('checkbox');
    act(() => tocable(raiz, 'Sin animaciones').props.onPress());
    act(() => tocable(raiz, 'Entiendo').props.onPress());
    expect(cambio.mock.calls).toEqual([[false], [true]]);
  });
});

describe('listas', () => {
  it('Fila: se lee de una vez y es botón solo si lleva a algo', () => {
    const tocar = jest.fn();
    const raiz = montar(<Fila titulo="Arreglos" valor="$185.000" detalle="Hay 1 urgente" dibujo="herramientas" onPress={tocar} />);
    act(() => tocable(raiz, 'Arreglos, $185.000, Hay 1 urgente').props.onPress());
    expect(tocar).toHaveBeenCalled();
    const quieta = montar(<Fila titulo="Arreglos" />);
    expect(quieta.root.findAll((n) => n.props.accessibilityRole === 'button')).toHaveLength(0);
  });

  it('Celda: si se escoge es radio; si abre algo, botón', () => {
    const raiz = montar(<Celda titulo="Luz" dibujo="bombillo" elegida onPress={jest.fn()} />);
    expect(tocable(raiz, 'Luz').props).toMatchObject({
      accessibilityRole: 'radio',
      accessibilityState: { checked: true },
    });
    const abre = montar(<Celda titulo="Luz" dibujo="bombillo" onPress={jest.fn()} />);
    expect(tocable(abre, 'Luz').props.accessibilityRole).toBe('button');
  });

  it('Pasos, Dato y Aviso conservan sus palabras', () => {
    const raiz = montar(
      <>
        <Pasos pasos={[{ dibujo: 'sobre', cuando: 'Hoy', que: 'Se envía el aviso' }]} />
        <Dato nombre="Vence" valor="30 de noviembre" />
        <AvisoV6 dibujo="alerta" tono="rojo" titulo="Tiene efecto legal" texto="No se deshace." />
      </>,
    );
    expect(raiz.root.findAll((n) => n.props.accessibilityLabel === 'Hoy: Se envía el aviso').length).toBeGreaterThan(0);
    expect(raiz.root.findAll((n) => n.props.accessibilityLabel === 'Vence: 30 de noviembre').length).toBeGreaterThan(0);
    expect(textos(raiz)).toEqual(expect.arrayContaining(['Tiene efecto legal', 'No se deshace.']));
  });
});

describe('lugares', () => {
  it('el dibujo sale del tipo; las iguales se distinguen por su orden', () => {
    expect(dibujoDeUnidad('LOCAL')).toBe('local');
    expect(dibujoDeUnidad('HABITACION', 0)).not.toBe(dibujoDeUnidad('HABITACION', 1));
    expect(dibujoDeInmueble([{ tipo: 'CASA' }])).toBe('casa');
    expect(dibujoDeInmueble([{ tipo: 'CASA' }, { tipo: 'LOCAL' }])).toBe('edificio');
    expect(dibujoDeInmueble([])).toBe('casa');
  });

  it('si la foto caduca se renueva una sola vez; si vuelve a fallar queda el dibujo, en el mismo tamaño', async () => {
    const renovar = jest.fn().mockResolvedValue('https://b/nueva');
    const raiz = montar(<Lugar uri="https://b/vieja" dibujo="casa" renovar={renovar} />);
    const antes = estilo(raiz, 'lugar');
    const foto = () => raiz.root.findAll((n) => n.props.testID === 'lugar-foto' && n.props.onError);
    await act(async () => foto()[0].props.onError());
    expect(renovar).toHaveBeenCalledTimes(1);
    expect(foto()[0].props.source).toEqual({ uri: 'https://b/nueva' });
    await act(async () => foto()[0].props.onError());
    expect(renovar).toHaveBeenCalledTimes(1);
    expect(foto()).toHaveLength(0);
    expect(estilo(raiz, 'lugar')).toEqual(antes);
  });
});

describe('ventanas de los meses', () => {
  it('un abono parcial se ve como deuda y todo estado tiene su palabra', () => {
    expect(VENTANA_DE_ESTADO).toEqual({
      PAGADO: 'pago',
      VENCIDO: 'debe',
      PARCIAL: 'debe',
      EN_REVISION: 'revision',
      PENDIENTE: 'futuro',
    });
    expect(Object.values(TEXTO_VENTANA)).toEqual(['Pagó', 'Debe', 'Por revisar', 'Aún no toca']);
  });

  it('fuera del contrato queda el hueco, del mismo tamaño', () => {
    const vacia = montar(<VentanaMes clase={null} />);
    const llena = montar(<VentanaMes clase="pago" />);
    expect(estilo(vacia, 'ventana-fuera')).toEqual(estilo(llena, 'ventana-pago'));
  });
});

describe('cabeceras', () => {
  it('Título: encabezado, bajada y «Volver» escrito', () => {
    const volver = jest.fn();
    const raiz = montar(<CabeceraTitulo titulo="Avisos" bajada="Tienes 3 nuevos" onVolver={volver} />);
    expect(textos(raiz)).toEqual(['Volver', 'Avisos', 'Tienes 3 nuevos']);
    act(() => tocable(raiz, 'Volver').props.onPress());
    expect(volver).toHaveBeenCalled();
  });

  it('Cifra: una sola línea que se achica antes de cortarse, y se lee con su frase', () => {
    const raiz = montar(<CabeceraCifra frase="Te deben" cifra="$10.723.950" explicacion="6 personas" />);
    const cifra = raiz.root.findAllByType(Text).find((t) => t.props.children === '$10.723.950');
    expect(cifra?.props).toMatchObject({ numberOfLines: 1, adjustsFontSizeToFit: true, minimumFontScale: 0.7 });
    expect(raiz.root.findAll((n) => n.props.accessibilityLabel === 'Te deben $10.723.950').length).toBeGreaterThan(0);
  });

  it('Lugar: con foto la muestra; sin ella, la franja con el dibujo y el mismo título', () => {
    const con = montar(<CabeceraLugar tema="cielo" uri="https://b/f" dibujo="edificio" titulo="San Marcos" bajada="6 unidades" />);
    expect(con.root.findAll((n) => n.props.testID === 'cabecera-foto').length).toBeGreaterThan(0);
    const sin = montar(<CabeceraLugar tema="cielo" uri={null} dibujo="edificio" titulo="San Marcos" bajada="6 unidades" />);
    expect(sin.root.findAll((n) => n.props.testID === 'cabecera-foto')).toHaveLength(0);
    expect(textos(sin)).toEqual(textos(con));
  });

  it('Momento: el color lo pone el tema', () => {
    const raiz = montar(<CabeceraMomento testID="m" tema="menta" titulo="Todo al día" dibujo="medalla" />);
    expect(estilo(raiz, 'm').backgroundColor).toBe(v6.colores.menta);
  });
});
