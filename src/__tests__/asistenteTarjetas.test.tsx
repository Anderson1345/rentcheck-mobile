// Tarjetas y fuentes legales de una respuesta (IA2-A F2): se pintan como llegan, el tono nunca va solo en el
// color, una fila solo parece tocable si abre algo y el gráfico se entiende con lector de pantalla.
import * as Linking from 'expo-linking';
import { StyleSheet, Text } from 'react-native';
import { act, type ReactTestInstance } from 'react-test-renderer';

import { Dibujo } from '../componentes/v6/Dibujo';
import { PantallaAsistente } from '../componentes/v6/asistente/PantallaAsistente';
import { crearToken } from '../pruebas/crearToken';
import { hayBoton, pulsar, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';
import { v6 } from '../tema';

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
jest.mock('expo-linking', () => ({ openURL: jest.fn() }));
jest.mock('../api/asistente', () => ({
  ...jest.requireActual('../api/asistente'),
  enviarMensajeAsistente: (...a: unknown[]) => mockEnviar(...a),
}));

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

async function preguntar(extra: object) {
  mockEnviar.mockResolvedValue({ respuesta: 'Esto encontré.', acciones: [], herramientas_usadas: [], ...extra });
  const { raiz } = await renderizarPantalla(<PantallaAsistente rol="arrendador" />, sesion);
  await act(async () => {
    raiz.root.findByProps({ testID: 'campo-pregunta' }).props.onChangeText('hola');
  });
  await pulsar(raiz, 'Enviar pregunta');
  return raiz;
}
const etiquetas = (nodo: ReactTestInstance) =>
  nodo
    .findAll((n) => typeof n.type === 'string' && typeof n.props.accessibilityLabel === 'string')
    .map((n) => n.props.accessibilityLabel as string);

beforeEach(() => {
  mockPush.mockReset();
  (Linking.openURL as jest.Mock).mockReset().mockResolvedValue(true);
});

const LISTA = {
  tipo: 'LISTA',
  titulo: 'Quién te debe',
  subtitulo: '12 contratos',
  total: 12,
  filas: [
    { etiqueta: 'Persona Uno', detalle: 'Apto 101 · 3 días de mora', valor_centavos: 150_000_000, tono: 'VENCIDO', destino: { objeto: 'ESTADO_CUENTA', contratoId: 'c1' } },
    { etiqueta: 'octubre', detalle: 'Pago parcial', valor_centavos: 5_000_050, tono: 'VENCIDO' },
    { etiqueta: 'Apto 102', detalle: 'Libre', tono: 'ATENCION' },
    { etiqueta: 'Apto 103', valor_texto: 'Sin canon', tono: 'BIEN' },
  ],
};

it('LISTA: valores como llegan, tono en palabras y «Se muestran N de M»', async () => {
  const raiz = await preguntar({ tarjetas: [LISTA] });
  expect(textosDe(raiz)).toEqual(
    expect.arrayContaining(['Quién te debe', '$1.500.000', '$50.000,50', 'Sin canon', 'Vencido', 'Atención', 'Se muestran 4 de 12']),
  );
  const tarjeta = raiz.root.findAllByProps({ testID: 'tarjeta-asistente' })[0];
  expect(etiquetas(tarjeta)).toEqual([
    'Quién te debe. 12 contratos. Se muestran 4 de 12',
    'Persona Uno, Apto 101 · 3 días de mora, $1.500.000',
    'octubre, Pago parcial, $50.000,50, Vencido',
    'Apto 102, Libre, Atención',
    'Apto 103, Sin canon, Bien',
  ]);
});

it('el rojo solo aparece en lo vencido', async () => {
  const raiz = await preguntar({ tarjetas: [LISTA] });
  const enRojo = raiz.root
    .findAllByType(Text)
    .filter((n) => StyleSheet.flatten(n.props.style)?.color === v6.colores.rojo)
    .map((n) => n.props.children);
  expect(enRojo).toEqual(['$1.500.000', '$50.000,50', 'Vencido']);
});

it('la fila con destino abre la pantalla; las demás no son tocables; el botón repetido no sale', async () => {
  const raiz = await preguntar({
    tarjetas: [LISTA],
    acciones: [{ tipo: 'ABRIR_PANTALLA', etiqueta: 'Ver estado de cuenta', destino: { objeto: 'ESTADO_CUENTA', contratoId: 'c1' } }],
  });
  expect(hayBoton(raiz, 'Persona Uno')).toBe(true);
  expect(hayBoton(raiz, 'Apto 102')).toBe(false);
  expect(hayBoton(raiz, 'Ver estado de cuenta')).toBe(false);
  await pulsar(raiz, 'Persona Uno');
  expect(mockPush).toHaveBeenCalledWith({ pathname: '/contrato/[id]/estado-cuenta', params: { id: 'c1' } });
});

it('CIFRAS: la primera en grande y las demás en filas, y ninguna con dibujo al lado', async () => {
  const raiz = await preguntar({
    tarjetas: [{
      tipo: 'CIFRAS', titulo: 'Recaudo de octubre',
      filas: [
        { etiqueta: 'Aprobado', valor_centavos: 300_000_000, tono: 'BIEN' },
        { etiqueta: 'Esperado', valor_centavos: 500_000_000, tono: 'NEUTRO' },
      ],
    }],
  });
  const tamano = (texto: string) =>
    StyleSheet.flatten(raiz.root.findAllByType(Text).find((n) => n.props.children === texto)?.props.style).fontSize;
  expect(tamano('$3.000.000')).toBeGreaterThanOrEqual(28);
  expect(tamano('$5.000.000')).toBeLessThanOrEqual(24);
  const tarjeta = raiz.root.findAllByProps({ testID: 'tarjeta-asistente' })[0];
  expect(tarjeta.findAllByType(Dibujo)).toHaveLength(0);
});

it('BARRAS: cada mes se lee con su año anterior, y al tocarlo se ve en texto', async () => {
  const raiz = await preguntar({
    tarjetas: [{
      tipo: 'BARRAS', titulo: 'Ingresos de 2026', subtitulo: 'Comparados con 2025',
      filas: [
        { etiqueta: 'enero', valor_centavos: 100_000_000, valor_anterior_centavos: 90_000_000, tono: 'NEUTRO' },
        { etiqueta: 'febrero', valor_centavos: 200_000_000, valor_anterior_centavos: 0, tono: 'NEUTRO' },
        { etiqueta: 'marzo', tono: 'NEUTRO' },
      ],
    }],
  });
  const barras = raiz.root.findAll((n) => n.props.testID === 'barra-mes' && typeof n.props.onPress === 'function' && n.props.accessibilityRole === 'button');
  const descripciones = [...new Set(barras.map((b) => b.props.accessibilityLabel))];
  expect(descripciones).toEqual(['enero: $1.000.000. 2025: $900.000', 'febrero: $2.000.000. 2025: $0']);
  expect(textosDe(raiz)).toEqual(expect.arrayContaining(['2026', '2025', 'febrero: $2.000.000. 2025: $0']));
  expect(textosDe(raiz)).not.toContain('Aprobado');
  await act(async () => barras[0].props.onPress());
  expect(textosDe(raiz)).toContain('enero: $1.000.000. 2025: $900.000');
});

it('fuentes legales: se leen completas y solo el https se abre', async () => {
  const raiz = await preguntar({
    fuentes_legales: [
      { norma: 'Ley 820 de 2003', articulo: '20', titulo: 'Reajuste del canon', url: 'https://ejemplo.gov.co/ley', fecha_verificacion: '2026-09-01' },
      { norma: 'Código Civil', articulo: 'Art. 2000', titulo: 'Obligación de pagar', url: 'http://ejemplo.gov.co', fecha_verificacion: '2026-09-01' },
    ],
  });
  expect(etiquetas(raiz.root.findAllByProps({ testID: 'fuentes-legales' })[0])).toEqual([
    'Ley 820 de 2003, artículo 20. Reajuste del canon. Verificada el 1 de septiembre de 2026',
    'Código Civil, Art. 2000. Obligación de pagar. Verificada el 1 de septiembre de 2026',
  ]);
  const enlaces = raiz.root.findAll((n) => n.props.accessibilityRole === 'link' && typeof n.props.onPress === 'function');
  expect(new Set(enlaces.map((e) => e.props.accessibilityLabel)).size).toBe(1);
  (Linking.openURL as jest.Mock).mockRejectedValue(new Error('x'));
  await act(async () => enlaces[0].props.onPress());
  expect(Linking.openURL).toHaveBeenCalledWith('https://ejemplo.gov.co/ley');
  expect(textosDe(raiz)).toContain('No pudimos abrir la norma. Inténtalo de nuevo.');
});
