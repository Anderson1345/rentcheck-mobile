import * as Clipboard from 'expo-clipboard';
import { Image } from 'expo-image';
import type { ReactElement } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, Text, type ViewStyle } from 'react-native';
import { Path } from 'react-native-svg';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { v5 } from '../../../tema';
import { VisorImagen } from '../../VisorImagen';
import { FranjaFoto } from '../FranjaFoto';
import { MesaCaptura } from '../MesaCaptura';
import { Papel } from '../Papel';
import { Sello } from '../Sello';
import { TarjetaLlave } from '../TarjetaLlave';
import { trazoTroquel } from '../troquel';
import { vibrarAdvertencia, vibrarExito, vibrarSeleccion } from '../vibrar';

jest.mock('../vibrar', () => ({
  vibrarExito: jest.fn(),
  vibrarAdvertencia: jest.fn(),
  vibrarSeleccion: jest.fn(),
}));
jest.mock('expo-clipboard', () => ({ setStringAsync: jest.fn() }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

function montar(elemento: ReactElement): ReactTestRenderer {
  let raiz!: ReactTestRenderer;
  act(() => {
    raiz = create(elemento);
  });
  return raiz;
}
/** Monta y deja que lleguen las promesas (preferencia de movimiento). */
async function montarYEsperar(elemento: ReactElement): Promise<ReactTestRenderer> {
  const raiz = montar(elemento);
  await act(async () => undefined);
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const boton = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'button' &&
      n.props.accessibilityLabel === etiqueta &&
      typeof n.props.onPress === 'function',
  );
const nativo = (raiz: ReactTestRenderer, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const estiloDe = (raiz: ReactTestRenderer, id: string) =>
  StyleSheet.flatten(nativo(raiz, id)[0].props.style) as ViewStyle;

beforeEach(() => {
  jest.clearAllMocks();
  (Clipboard.setStringAsync as jest.Mock).mockReset().mockResolvedValue(true);
});
afterEach(() => jest.restoreAllMocks());

describe('Papel', () => {
  it('muestra el contenido sobre papel y, al medirse, dibuja el troquel', () => {
    const raiz = montar(
      <Papel testID="papel">
        <Text>Recibo</Text>
      </Papel>,
    );
    expect(textos(raiz)).toEqual(['Recibo']);
    // Antes de medirse es un rectángulo de papel: el contenido nunca queda sin fondo.
    expect(estiloDe(raiz, 'papel').backgroundColor).toBe(v5.colores.papel);
    expect(raiz.root.findAllByType(Path)).toHaveLength(0);

    act(() => {
      nativo(raiz, 'papel')[0].props.onLayout({
        nativeEvent: { layout: { width: 270, height: 140 } },
      });
    });
    const trazos = raiz.root.findAllByType(Path);
    expect(trazos.map((p) => p.props.d)).toContain(trazoTroquel(270, 140));
    expect(trazos.at(-1)?.props.fill).toBe(v5.colores.papel);
    expect(estiloDe(raiz, 'papel').backgroundColor).toBeUndefined();
  });
});

describe('Sello', () => {
  it.each([
    ['pagado', 'PAGADO', v5.colores.sello, 'solid'],
    ['abono', 'ABONO', v5.colores.sello, 'dashed'],
    ['rechazado', 'RECHAZADO', v5.colores.ladrillo, 'solid'],
    ['registrado', 'REGISTRADO', v5.colores.tinta, 'solid'],
  ] as const)('%s: dice %s con su color y su línea', async (tipo, texto, color, linea) => {
    const raiz = await montarYEsperar(<Sello tipo={tipo} testID="sello" />);
    expect(textos(raiz)).toEqual([texto]);
    expect(estiloDe(raiz, 'sello')).toMatchObject({ borderColor: color, borderStyle: linea });
    expect(estiloDe(raiz, 'sello').transform).toEqual(
      expect.arrayContaining([{ rotate: '-9deg' }]),
    );
  });

  it('con fecha la escribe debajo y la lee con el sello', async () => {
    const raiz = await montarYEsperar(<Sello tipo="pagado" fecha="8 dic 2026" testID="sello" />);
    expect(textos(raiz)).toEqual(['PAGADO', '8 dic 2026']);
    expect(nativo(raiz, 'sello')[0].props.accessibilityLabel).toBe('Sello: pagado, 8 dic 2026');
  });

  it('sin «animar» no se mueve ni vibra', async () => {
    const animar = jest.spyOn(Animated, 'timing');
    await montarYEsperar(<Sello tipo="pagado" />);
    expect(animar).not.toHaveBeenCalled();
    expect(vibrarExito).not.toHaveBeenCalled();
    expect(vibrarAdvertencia).not.toHaveBeenCalled();
  });

  it('con «animar» cae en 550 ms con animación nativa y vibra de éxito una vez', async () => {
    const animar = jest.spyOn(Animated, 'timing');
    await montarYEsperar(<Sello tipo="pagado" animar />);
    expect(animar).toHaveBeenCalledTimes(1);
    expect(animar.mock.calls[0][1]).toMatchObject({
      toValue: 1,
      duration: 550,
      useNativeDriver: true,
    });
    expect(vibrarExito).toHaveBeenCalledTimes(1);
    expect(vibrarAdvertencia).not.toHaveBeenCalled();
  });

  it.each(['abono', 'registrado'] as const)('%s también vibra de éxito', async (tipo) => {
    await montarYEsperar(<Sello tipo={tipo} animar />);
    expect(vibrarExito).toHaveBeenCalledTimes(1);
  });

  it('rechazado vibra de advertencia', async () => {
    await montarYEsperar(<Sello tipo="rechazado" animar />);
    expect(vibrarAdvertencia).toHaveBeenCalledTimes(1);
    expect(vibrarExito).not.toHaveBeenCalled();
  });

  it('con «reducir movimiento» aparece puesto, sin animar', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    const animar = jest.spyOn(Animated, 'timing');
    const raiz = await montarYEsperar(<Sello tipo="pagado" animar testID="sello" />);
    expect(animar).not.toHaveBeenCalled();
    expect(estiloDe(raiz, 'sello').opacity).toBe(0.9);
  });
});

describe('TarjetaLlave', () => {
  it('muestra la llave y el titular, y copia al portapapeles', async () => {
    const raiz = montar(<TarjetaLlave llave="300 000 0000" titular="Marta Ríos" />);
    expect(textos(raiz)).toEqual(
      expect.arrayContaining(['Llave Bre-B', '300 000 0000', 'Marta Ríos', 'Copiar la llave']),
    );
    await act(async () => boton(raiz, 'Copiar llave Bre-B').props.onPress());
    expect(Clipboard.setStringAsync).toHaveBeenCalledWith('300 000 0000');
    expect(textos(raiz)).toContain('Llave copiada');
    expect(vibrarSeleccion).toHaveBeenCalledTimes(1);
  });

  it('el botón de copiar mide al menos 48 dp', () => {
    const raiz = montar(<TarjetaLlave testID="llave" llave="1" titular="R" />);
    expect(estiloDe(raiz, 'llave-copiar').minHeight).toBeGreaterThanOrEqual(48);
  });

  it('si no puede copiar, lo dice y no marca «Copiada»', async () => {
    (Clipboard.setStringAsync as jest.Mock).mockRejectedValue(new Error('no'));
    const raiz = montar(<TarjetaLlave llave="310" titular="Marta" />);
    await act(async () => boton(raiz, 'Copiar llave Bre-B').props.onPress());
    expect(textos(raiz)).toContain('No pudimos copiar la llave.');
    expect(textos(raiz)).not.toContain('Llave copiada');
  });

  it('la ceja se puede cambiar', () => {
    const raiz = montar(<TarjetaLlave llave="310" titular="Marta" ceja="Código de acceso" />);
    expect(textos(raiz)).toContain('Código de acceso');
    expect(textos(raiz)).not.toContain('Llave Bre-B');
  });

  it('puede ir sin «Copiar» (la tarjeta de Cuenta)', () => {
    const raiz = montar(<TarjetaLlave llave="310" titular="Marta" conCopiar={false} />);
    expect(textos(raiz)).not.toContain('Copiar la llave');
  });

  it('con otra llave vuelve a ofrecer «Copiar»', async () => {
    const raiz = montar(<TarjetaLlave llave="310" titular="Marta" />);
    await act(async () => boton(raiz, 'Copiar llave Bre-B').props.onPress());
    act(() => raiz.update(<TarjetaLlave llave="999" titular="Marta" />));
    expect(textos(raiz)).toContain('Copiar la llave');
  });
});

describe('MesaCaptura', () => {
  it('muestra la captura inclinada −2° y «Ampliar» abre el visor', async () => {
    const raiz = montar(
      <MesaCaptura
        testID="mesa"
        uri="https://ejemplo.test/c.jpg"
        descripcion="Comprobante de diciembre"
        pie="Foto de Camilo · 4 dic"
      />,
    );
    expect(estiloDe(raiz, 'mesa').backgroundColor).toBe(v5.colores.tinta);
    expect(estiloDe(raiz, 'mesa-hoja').transform).toEqual([{ rotate: '-2deg' }]);
    expect(textos(raiz)).toContain('Foto de Camilo · 4 dic');
    expect(raiz.root.findByType(VisorImagen).props.visible).toBe(false);
    expect(estiloDe(raiz, 'mesa-ampliar').minHeight).toBeGreaterThanOrEqual(48);

    await act(async () => boton(raiz, 'Ampliar').props.onPress());
    expect(raiz.root.findByType(VisorImagen).props).toMatchObject({
      visible: true,
      uri: 'https://ejemplo.test/c.jpg',
      cachePolicy: 'memory',
    });
  });

  it('antes de ampliar pide la URL fresca si le dan cómo', async () => {
    const obtenerUri = jest.fn().mockResolvedValue('https://ejemplo.test/nueva.jpg');
    const raiz = montar(
      <MesaCaptura uri="https://ejemplo.test/vieja.jpg" descripcion="c" obtenerUri={obtenerUri} />,
    );
    await act(async () => boton(raiz, 'Ampliar').props.onPress());
    expect(obtenerUri).toHaveBeenCalledTimes(1);
    expect(raiz.root.findByType(VisorImagen).props.uri).toBe('https://ejemplo.test/nueva.jpg');
  });

  it('si no consigue la URL, lo dice sin abrir el visor', async () => {
    const raiz = montar(
      <MesaCaptura
        uri="https://ejemplo.test/vieja.jpg"
        descripcion="c"
        obtenerUri={() => Promise.reject(new Error('https://secreta'))}
      />,
    );
    await act(async () => boton(raiz, 'Ampliar').props.onPress());
    expect(textos(raiz)).toContain('No pudimos abrir el comprobante. Inténtalo de nuevo.');
    expect(raiz.root.findByType(VisorImagen).props.visible).toBe(false);
  });

  it('PDF: hoja con «Abrir PDF», sin visor de imagen', () => {
    const alAbrir = jest.fn();
    const raiz = montar(<MesaCaptura tipo="PDF" descripcion="c" onAbrirPdf={alAbrir} />);
    expect(raiz.root.findAllByType(VisorImagen)).toHaveLength(0);
    act(() => boton(raiz, 'Abrir PDF').props.onPress());
    expect(alAbrir).toHaveBeenCalled();
  });

  it('PDF abriendo: no deja tocar dos veces', () => {
    const raiz = montar(<MesaCaptura tipo="PDF" descripcion="c" onAbrirPdf={jest.fn()} abriendo />);
    expect(boton(raiz, 'Abriendo…').props.disabled).toBe(true);
  });

  it('sin comprobante lo dice', () => {
    const raiz = montar(<MesaCaptura uri={null} descripcion="c" />);
    expect(textos(raiz)).toContain('Comprobante no disponible');
  });
});

describe('FranjaFoto', () => {
  const URI = 'https://ejemplo.test/foto.jpg';
  const fallar = async (raiz: ReactTestRenderer) =>
    act(async () => raiz.root.findByType(Image).props.onError());

  it('con foto: la muestra con su descripción y el alto queda entre 150 y 300', () => {
    const raiz = montar(
      <FranjaFoto testID="franja" uri={URI} alto={900} descripcion="Fachada del edificio" />,
    );
    expect(raiz.root.findByType(Image).props.accessibilityLabel).toBe('Fachada del edificio');
    expect(estiloDe(raiz, 'franja').height).toBe(300);
    act(() => raiz.update(<FranjaFoto testID="franja" uri={URI} alto={20} />));
    expect(estiloDe(raiz, 'franja').height).toBe(150);
  });

  it('el botón Atrás va encima, mide 48 dp y vuelve', () => {
    const alVolver = jest.fn();
    const raiz = montar(<FranjaFoto testID="franja" uri={URI} onAtras={alVolver} />);
    expect(estiloDe(raiz, 'franja-atras')).toMatchObject({ width: 48, height: 48 });
    act(() => boton(raiz, 'Volver').props.onPress());
    expect(alVolver).toHaveBeenCalled();
  });

  it('sin onAtras no hay botón', () => {
    const raiz = montar(<FranjaFoto testID="franja" uri={URI} />);
    expect(nativo(raiz, 'franja-atras')).toHaveLength(0);
  });

  it('sin foto: respaldo de ventanas apagadas', () => {
    const raiz = montar(<FranjaFoto testID="franja" uri={null} />);
    expect(raiz.root.findAllByType(Image)).toHaveLength(0);
    expect(nativo(raiz, 'franja-respaldo')).toHaveLength(1);
  });

  it('si la URL falla pide otra una sola vez y luego muestra el respaldo', async () => {
    const renovar = jest.fn().mockResolvedValue('https://ejemplo.test/otra.jpg');
    const raiz = montar(<FranjaFoto testID="franja" uri={URI} renovarUri={renovar} />);
    await fallar(raiz);
    expect(raiz.root.findByType(Image).props.source).toEqual({
      uri: 'https://ejemplo.test/otra.jpg',
    });
    await fallar(raiz);
    expect(renovar).toHaveBeenCalledTimes(1);
    expect(nativo(raiz, 'franja-respaldo')).toHaveLength(1);
  });

  it('sin forma de renovarla, el primer fallo muestra el respaldo', async () => {
    const raiz = montar(<FranjaFoto testID="franja" uri={URI} />);
    await fallar(raiz);
    expect(nativo(raiz, 'franja-respaldo')).toHaveLength(1);
  });
});
