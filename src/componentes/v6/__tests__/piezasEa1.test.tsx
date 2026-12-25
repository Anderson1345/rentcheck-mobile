import type { ReactElement } from 'react';
import { StyleSheet, Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import { v6 } from '../../../tema';
import { PapelCierre } from '../Cierre';
import { Contador } from '../Contador';
import { DosVersiones, FRASE_DOS_VERSIONES } from '../DosVersiones';
import { FacturaCortada } from '../FacturaCortada';
import { EntradaDeHistoria } from '../LineaHistoria';
import { Tablero } from '../Tablero';

async function montar(elemento: ReactElement): Promise<ReactTestRenderer> {
  let raiz!: ReactTestRenderer;
  await act(async () => {
    raiz = create(elemento);
  });
  return raiz;
}
const textos = (raiz: ReactTestRenderer) =>
  raiz.root.findAllByType(Text).map((t) => [t.props.children].flat().join(''));
const conEtiqueta = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.find((n) => n.props.accessibilityLabel === etiqueta && typeof n.type === 'string');
const tocable = (raiz: ReactTestRenderer, etiqueta: string) =>
  raiz.root.find(
    (n) => n.props.accessibilityLabel === etiqueta && typeof n.props.onPress === 'function',
  );

describe('Tablero', () => {
  it('cada casilla dice su estado con palabras y se puede tocar solo si lleva a alguna parte', async () => {
    const abrir = jest.fn();
    const raiz = await montar(
      <Tablero
        casillas={[
          { clave: 'luz', dibujo: 'bombillo', nombre: 'Luz', valor: '$84.300', estado: 'Falta', tono: 'rojo', onPress: abrir },
          { clave: 'gas', dibujo: 'gas', nombre: 'Gas', estado: 'Nadie ha subido el recibo', tono: 'gris' },
        ]}
      />,
    );
    expect(textos(raiz)).toEqual(['Luz', '$84.300', 'Falta', 'Gas', 'Nadie ha subido el recibo']);
    await act(async () => tocable(raiz, 'Luz, $84.300, Falta').props.onPress());
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(conEtiqueta(raiz, 'Gas, Nadie ha subido el recibo').props.accessibilityRole).toBeUndefined();
  });
});

describe('Dos versiones', () => {
  it('los dos papeles se ven iguales y se dice que nadie decide', async () => {
    const raiz = await montar(
      <DosVersiones
        papeles={[
          { quien: 'Tú dices', texto: 'No la recibí.' },
          { quien: 'Andrés dice', texto: 'La dejé en la portería.' },
        ]}
      />,
    );
    expect(textos(raiz)).toContain(FRASE_DOS_VERSIONES);
    const colores = ['No la recibí.', 'La dejé en la portería.'].map((frase) => {
      const texto = raiz.root.findAllByType(Text).find((t) => t.props.children === frase);
      return StyleSheet.flatten(texto?.props.style).color;
    });
    expect(colores).toEqual([v6.colores.tinta, v6.colores.tinta]);
  });
});

describe('Factura cortada', () => {
  it('solo la tira propia va aparte, y la de otra unidad puede ir sin valor', async () => {
    const raiz = await montar(
      <FacturaCortada
        titulo="Agua"
        detalle="Noviembre"
        total="$210.000"
        tiras={[
          { clave: '1', nombre: 'Tú', peso: '2 personas', valor: '$84.000', antes: '$105.000', propia: true },
          { clave: '2', nombre: 'Otra unidad', peso: '3 personas' },
        ]}
      />,
    );
    expect(conEtiqueta(raiz, 'Tú, 2 personas, $84.000, antes $105.000').props.testID).toBe('tira-propia');
    expect(conEtiqueta(raiz, 'Otra unidad, 3 personas').props.testID).toBe('tira');
  });
});

describe('Contador', () => {
  it('sube, baja y se detiene en los topes', async () => {
    const cambiar = jest.fn();
    const raiz = await montar(
      <Contador nombre="Apto 201" valor={1} minimo={1} maximo={2} unidad="personas" onCambiar={cambiar} />,
    );
    const menos = raiz.root.find(
      (n) => n.props.accessibilityLabel === 'Menos personas en Apto 201' && 'onPress' in n.props,
    );
    expect(menos.props.disabled).toBe(true);
    await act(async () => tocable(raiz, 'Más personas en Apto 201').props.onPress());
    expect(cambiar).toHaveBeenCalledWith(2);
  });
});

describe('Historia y cierre', () => {
  it('una entrada sin destino no es un botón', async () => {
    const raiz = await montar(
      <EntradaDeHistoria dibujo="contrato" cuando="1 de enero" titulo="Empezó" ultima />,
    );
    expect(conEtiqueta(raiz, '1 de enero, Empezó').props.accessibilityRole).toBeUndefined();
  });

  it('el sello solo sale si se lo dan', async () => {
    const renglones = [{ clave: 'a', dibujo: 'casa' as const, nombre: 'Arriendo', valor: '$1' }];
    expect(textos(await montar(<PapelCierre renglones={renglones} />))).toEqual(['Arriendo', '$1']);
    expect(textos(await montar(<PapelCierre renglones={renglones} sello="Todo pagado" />))).toContain(
      'Todo pagado',
    );
  });
});
