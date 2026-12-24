// Asistente v2 (RD3-3): la respuesta como página, el compositor pegado encima del teclado (una línea que
// crece hasta 4 y luego se desplaza por dentro, «Enviar» siempre a la vista, sin el relleno doble de
// Android) y la misma pantalla para los dos roles (la ruta del arrendador usa la del inquilino v2).
import { createElement } from 'react';
import { Keyboard, KeyboardAvoidingView, ScrollView, StyleSheet, TextInput } from 'react-native';
import { act, create } from 'react-test-renderer';

import AsistenteArrendador from '../../app/(arrendador)/asistente-arrendador';
import AsistenteInquilino from '../../app/(inquilino)/asistente';
import {
  ALTO_MAXIMO_CAMPO,
  LARGO_MAXIMO_CAMPO,
  LINEA_COMPOSITOR,
  LINEAS_MAXIMAS_COMPOSITOR,
} from '../componentes/v6/asistente/PantallaAsistente';
import { calcularSolapamiento, useSolapamientoTeclado } from '../componentes/v2/useSolapamientoTeclado';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, escribirEn, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockEnviar = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/Indicador', () => {
  const { View: Vista } = jest.requireActual('react-native');
  return { Indicador: () => <Vista accessibilityLabel="Cargando" /> };
});
jest.mock('../api/asistente', () => ({
  ...jest.requireActual('../api/asistente'),
  enviarMensajeAsistente: (...a: unknown[]) => mockEnviar(...a),
}));

const sesionArrendador: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};
const sesionInquilino: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};

const CAMPO = 'Escribe tu pregunta';
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const RESPUESTA = {
  respuesta: 'Te deben $1.500.000 este mes.',
  acciones: [
    { tipo: 'ABRIR_PANTALLA', etiqueta: 'Ver estado de cuenta', destino: { objeto: 'CONTRATO', contratoId: 'c1' } },
  ],
  herramientas_usadas: [],
};

beforeEach(() => {
  jest.restoreAllMocks();
  mockEnviar.mockReset();
  mockPush.mockReset();
  mockEnviar.mockResolvedValue(RESPUESTA);
});

/** Los títulos de las sugerencias, en orden. */
const sugeridas = (raiz: Awaited<ReturnType<typeof renderizarPantalla>>['raiz']) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && n.props.testID === 'sugerencia')
    .map((n) => n.props.accessibilityLabel);

describe('Asistente en ambas rutas', () => {
  it('la ruta del arrendador: texto fijo, bajada y sus sugerencias', async () => {
    const { raiz } = await renderizarPantalla(<AsistenteArrendador />, sesionArrendador);
    const textos = textosDe(raiz);
    expect(textos).toContain('Te prepara cosas. Tú confirmas.');
    expect(textos).toContain(
      'Prepara borradores que tú confirmas. No envía ni aprueba nada solo. En temas legales orienta; no reemplaza a un abogado.',
    );
    for (const pregunta of ['Escribir un contrato en una frase', 'Prepara los cobros', '¿Cómo me fue este año?', '¿Qué unidades tengo libres?']) {
      expect(hayBoton(raiz, pregunta)).toBe(true);
    }
    expect(hayBoton(raiz, 'Reportar un daño')).toBe(false);
    expect(sugeridas(raiz)).toEqual([
      'Escribir un contrato en una frase',
      'Prepara los cobros',
      '¿Cómo me fue este año?',
      '¿Qué unidades tengo libres?',
    ]);
  });

  it('la ruta del inquilino sigue con las suyas (misma pantalla, otro rol)', async () => {
    const { raiz } = await renderizarPantalla(<AsistenteInquilino />, sesionInquilino);
    expect(hayBoton(raiz, 'Reportar un daño')).toBe(true);
    expect(hayBoton(raiz, 'Prepara los cobros')).toBe(false);
    expect(textosDe(raiz)).toContain('Pregunta lo que quieras de tu arriendo');
    expect(sugeridas(raiz)).toHaveLength(3);
  });

  it('envía la sugerencia, muestra la hora de recepción, navega y limpia el hilo', async () => {
    const { raiz } = await renderizarPantalla(<AsistenteArrendador />, sesionArrendador);
    let responder!: (valor: typeof RESPUESTA) => void;
    mockEnviar.mockReturnValueOnce(new Promise((resolve) => { responder = resolve; }));
    const reloj = jest.spyOn(Date, 'now').mockReturnValue(Date.UTC(2026, 11, 12, 14));
    await act(async () => botonDe(raiz, 'Prepara los cobros').props.onPress());
    reloj.mockReturnValue(Date.UTC(2026, 11, 12, 15, 30));
    await act(async () => responder(RESPUESTA));
    await esperar();
    expect(mockEnviar).toHaveBeenCalledWith({ mensaje: 'Prepara los cobros' });
    const titulo = raiz.root.findAll(
      (n) => n.props.testID === 'burbuja-persona' && typeof n.type === 'string',
    )[0];
    expect(titulo.props.accessibilityRole).toBe('header');
    expect(titulo.props.accessibilityLabel).toBe('Tú: Prepara los cobros');
    const textos = textosDe(raiz);
    expect(textos).toEqual(expect.arrayContaining(['Consultado a las 10:30 a. m.', 'Te deben $1.500.000 este mes.']));
    await act(async () => botonDe(raiz, 'Ver estado de cuenta').props.onPress());
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/[id]',
      params: { id: 'c1' },
    });
    await act(async () => botonDe(raiz, 'Empezar de nuevo').props.onPress());
    expect(textosDe(raiz)).not.toContain(RESPUESTA.respuesta);
    expect(sugeridas(raiz)).toHaveLength(4);
  });
});

describe('Compositor del asistente (RD3-3)', () => {
  it('va fuera del área desplazable, debajo de ella, con «Enviar» dentro y sin KeyboardAvoidingView', async () => {
    const { raiz } = await renderizarPantalla(<AsistenteArrendador />, sesionArrendador);
    expect(raiz.root.findAllByType(KeyboardAvoidingView)).toHaveLength(0);
    const marco = raiz.root.find((n) => n.props.testID === 'marco-asistente' && typeof n.type !== 'string');
    const hijos = (marco.props.children as unknown[]).filter(Boolean);
    // La columna es: [cabecera, área desplazable, compositor]; el compositor es el último y no está dentro del scroll.
    const desplazable = raiz.root.findByType(ScrollView);
    const compositor = raiz.root.find((n) => n.props.testID === 'compositor' && typeof n.type !== 'string');
    expect(hijos).toHaveLength(3);
    expect(desplazable.findAll((n) => n.props.testID === 'compositor')).toHaveLength(0);
    expect(compositor.findAll((n) => n.props.testID === 'enviar-pregunta').length).toBeGreaterThan(0);
    expect(compositor.findAllByType(TextInput)).toHaveLength(1);
  });

  it('una línea que crece hasta 4 y luego se desplaza por dentro (multilínea con alto máximo)', async () => {
    const { raiz } = await renderizarPantalla(<AsistenteArrendador />, sesionArrendador);
    const campo = raiz.root.findByType(TextInput);
    expect(campo.props.multiline).toBe(true);
    expect(campo.props.maxLength).toBe(LARGO_MAXIMO_CAMPO);
    const estilo = StyleSheet.flatten(campo.props.style);
    expect(estilo.lineHeight).toBe(LINEA_COMPOSITOR);
    // Una línea de alto mínimo; el máximo equivale a 4 líneas más el relleno (no media pantalla).
    expect(Number(estilo.minHeight)).toBeLessThan(Number(estilo.maxHeight));
    expect(estilo.maxHeight).toBe(ALTO_MAXIMO_CAMPO);
    expect(Number(estilo.maxHeight)).toBeLessThanOrEqual(LINEA_COMPOSITOR * LINEAS_MAXIMAS_COMPOSITOR + 30);
    expect(estilo.flex).toBe(1);
  });

  it('«Enviar» se ve siempre y se deshabilita con el campo vacío', async () => {
    const { raiz } = await renderizarPantalla(<AsistenteArrendador />, sesionArrendador);
    expect(botonDe(raiz, 'Enviar pregunta').props.accessibilityState.disabled).toBe(true);
    await escribirEn(raiz, CAMPO, 'hola');
    expect(botonDe(raiz, 'Enviar pregunta').props.accessibilityState.disabled).toBe(false);
  });

  it('con una respuesta larga la página se desplaza arriba y el compositor sigue abajo', async () => {
    mockEnviar.mockResolvedValue({ ...RESPUESTA, respuesta: 'Línea larga. '.repeat(400) });
    const { raiz } = await renderizarPantalla(<AsistenteArrendador />, sesionArrendador);
    await escribirEn(raiz, CAMPO, 'dime todo');
    await act(async () => botonDe(raiz, 'Enviar pregunta').props.onPress());
    await esperar();
    const desplazable = raiz.root.findByType(ScrollView);
    expect(desplazable.props.testID).toBe('conversacion');
    expect(desplazable.props.showsVerticalScrollIndicator).toBe(false);
    expect(
      desplazable.findAll((n) => n.props.testID === 'burbuja-asistente').length,
    ).toBeGreaterThan(0);
    expect(raiz.root.find((n) => n.props.testID === 'compositor' && typeof n.type !== 'string')).toBeTruthy();
  });
});

describe('Solapamiento del teclado (RD3-3)', () => {
  it('calcula cuánto tapa el teclado: borde inferior del contenedor menos el techo del teclado', () => {
    expect(calcularSolapamiento(800, null)).toBe(0);
    expect(calcularSolapamiento(800, 500)).toBe(300);
    // Android ya redimensionó la ventana: el contenedor termina donde empieza el teclado → sin relleno doble.
    expect(calcularSolapamiento(500, 500)).toBe(0);
    expect(calcularSolapamiento(480, 500)).toBe(0);
  });

  // Un nodo nativo de verdad (el View de los mocks de Jest no entrega el nodo en la referencia).
  function Sonda() {
    const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
    return createElement('contenedor-medido', {
      ref,
      onLayout: alMedir,
      testID: 'sonda',
      style: { paddingBottom: solapamiento },
    });
  }

  /** Monta la sonda con un contenedor que mide `y + alto` en la ventana y captura los eventos del teclado. */
  function montarSonda(medida: { y: number; alto: number }) {
    const oyentes: Record<string, (e: unknown) => void> = {};
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((evento: string, fn: (e: unknown) => void) => {
      oyentes[evento] = fn;
      return { remove: jest.fn() };
    }) as unknown as typeof Keyboard.addListener);
    let raiz!: ReturnType<typeof create>;
    act(() => {
      raiz = create(<Sonda />, {
        createNodeMock: () => ({
          measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) =>
            cb(0, medida.y, 360, medida.alto),
        }),
      });
    });
    const relleno = () =>
      StyleSheet.flatten(raiz.root.find((n) => n.props.testID === 'sonda' && typeof n.type === 'string').props.style)
        .paddingBottom;
    const evento = Object.keys(oyentes).find((k) => k.endsWith('Show'))!;
    const ocultar = Object.keys(oyentes).find((k) => k.endsWith('Hide'))!;
    return { oyentes, relleno, evento, ocultar };
  }

  it('el compositor sube con el teclado cuando la ventana NO se redimensiona (borde a borde / iOS)', () => {
    const { oyentes, relleno, evento, ocultar } = montarSonda({ y: 0, alto: 800 });
    expect(relleno()).toBe(0);
    act(() => oyentes[evento]({ endCoordinates: { screenY: 500, height: 300 } }));
    expect(relleno()).toBe(300);
    act(() => oyentes[ocultar]({}));
    expect(relleno()).toBe(0);
  });

  it('no suma un relleno propio cuando Android ya redimensionó la ventana (el error de media pantalla)', () => {
    const { oyentes, relleno, evento } = montarSonda({ y: 0, alto: 500 });
    act(() => oyentes[evento]({ endCoordinates: { screenY: 500, height: 300 } }));
    expect(relleno()).toBe(0);
  });
});
