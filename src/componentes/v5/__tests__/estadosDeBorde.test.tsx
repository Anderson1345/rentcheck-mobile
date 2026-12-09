import type { ReactElement } from 'react';
import { AccessibilityInfo, Animated, Text } from 'react-native';
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import { PantallaConectando } from '../../PantallaConectando';
import { AvisoEmergencia, TEXTO_EMERGENCIA } from '../AvisoEmergencia';
import { BarraSinConexion } from '../BarraSinConexion';
import { EstadoVacio } from '../EstadoVacio';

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

afterEach(() => jest.restoreAllMocks());

describe('AvisoEmergencia', () => {
  it('dice exactamente el texto del LEEME y se lee de una vez', () => {
    const exacto =
      '¿Huele a gas, hay fuego o se está inundando? Llama primero al 123, o al 164 si es gas.';
    expect(TEXTO_EMERGENCIA).toBe(exacto);
    const raiz = montar(<AvisoEmergencia />);
    // Los números van en negrita (Text anidados): se juntan las hojas en orden de lectura.
    const hojas = (nodo: ReactTestInstance | string): string[] =>
      typeof nodo === 'string' ? [nodo] : nodo.children.flatMap(hojas);
    const visible = hojas(raiz.root.findAllByType(Text)[0]).join('');
    expect(visible).toBe(exacto);
    expect(raiz.root.findAll((n) => n.props.accessibilityLabel === exacto).length).toBeGreaterThan(
      0,
    );
  });
});

describe('EstadoVacio', () => {
  it('ventana punteada, frase y acción', () => {
    const alPulsar = jest.fn();
    const raiz = montar(
      <EstadoVacio
        titulo="No hay comprobantes por revisar"
        detalle="Cuando un inquilino envíe uno, aparece aquí."
        accion={{ titulo: 'Ver pagos aprobados', onPress: alPulsar }}
      />,
    );
    expect(nativo(raiz, 'ventana-fuera')).toHaveLength(1);
    expect(textos(raiz)).toEqual([
      'No hay comprobantes por revisar',
      'Cuando un inquilino envíe uno, aparece aquí.',
      'Ver pagos aprobados',
    ]);
    const accion = raiz.root.find(
      (n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function',
    );
    act(() => accion.props.onPress());
    expect(alPulsar).toHaveBeenCalled();
  });

  it('sin acción no hay botón', () => {
    const raiz = montar(<EstadoVacio titulo="Sin arreglos" />);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'button')).toHaveLength(0);
  });
});

describe('BarraSinConexion', () => {
  it('avisa que no hay conexión como alerta', () => {
    const raiz = montar(<BarraSinConexion testID="sin" />);
    expect(textos(raiz)).toEqual(['Sin conexión. Revisa tu señal.']);
    expect(nativo(raiz, 'sin')[0].props.accessibilityRole).toBe('alert');
  });

  it('acepta el mensaje de quien la usa', () => {
    const raiz = montar(<BarraSinConexion mensaje="Sin conexión. Reintenta en un momento." />);
    expect(textos(raiz)).toEqual(['Sin conexión. Reintenta en un momento.']);
  });
});

describe('PantallaConectando v5', () => {
  const progreso = (raiz: ReactTestRenderer) =>
    raiz.root.find((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'progressbar');

  it('fachada de ventanas y «Despertando el servidor. Puede tardar hasta un minuto»', async () => {
    const raiz = montar(<PantallaConectando />);
    await act(async () => undefined);
    expect(textos(raiz)).toEqual([
      'Conectando con el servidor…',
      'Despertando el servidor. Puede tardar hasta un minuto',
    ]);
    expect(progreso(raiz).props.accessibilityLabel).toBe('Conectando con el servidor…');
    expect(nativo(raiz, 'fachada-conectando')).toHaveLength(1);
  });

  it('mantiene la misma API: titulo, detalle y style', () => {
    const raiz = montar(
      <PantallaConectando titulo="Un momento" detalle="Ya casi" style={{ marginTop: 3 }} />,
    );
    expect(textos(raiz)).toEqual(['Un momento', 'Ya casi']);
    expect(progreso(raiz).props.accessibilityLabel).toBe('Un momento');
    expect([progreso(raiz).props.style].flat()).toContainEqual({ marginTop: 3 });
  });

  it('las ventanas se encienden una a una con animación nativa', async () => {
    const animar = jest.spyOn(Animated, 'timing');
    montar(<PantallaConectando />);
    await act(async () => undefined);
    const retardos = animar.mock.calls.map((c) => c[1].delay ?? 0);
    expect(retardos.length).toBeGreaterThan(5);
    expect(new Set(retardos).size).toBe(retardos.length);
    expect(animar.mock.calls.every((c) => c[1].useNativeDriver === true)).toBe(true);
  });

  it('con «reducir movimiento» aparecen encendidas, sin animar', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const animar = jest.spyOn(Animated, 'timing');
    montar(<PantallaConectando />);
    await act(async () => undefined);
    expect(animar).not.toHaveBeenCalled();
  });
});
