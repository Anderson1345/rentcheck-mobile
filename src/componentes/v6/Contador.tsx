// Cuántas personas (v6, pantalla 162): menos, el número y más.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Icono } from './Icono';

const c = v6.colores;

interface Props {
  nombre: string;
  detalle?: string;
  valor: number;
  minimo?: number;
  maximo?: number;
  /** «personas»: lo que se cuenta, para el lector de pantalla. */
  unidad: string;
  onCambiar: (valor: number) => void;
  testID?: string;
}

export function Contador({
  nombre,
  detalle,
  valor,
  minimo = 0,
  maximo = 99,
  unidad,
  onCambiar,
  testID,
}: Props) {
  const boton = (icono: 'menos' | 'mas', siguiente: number, apagado: boolean, etiqueta: string) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: apagado }}
      disabled={apagado}
      onPress={() => onCambiar(siguiente)}
      style={({ pressed }) => [estilos.boton, (pressed || apagado) && estilos.apagado]}
    >
      <Icono nombre={icono} />
    </Pressable>
  );
  return (
    <View testID={testID} style={estilos.fila}>
      <View style={estilos.textos}>
        <Text style={estilos.nombre}>{nombre}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
      </View>
      <View style={estilos.control}>
        {boton('menos', valor - 1, valor <= minimo, `Menos ${unidad} en ${nombre}`)}
        <Text
          accessibilityLabel={`${nombre}: ${valor} ${unidad}`}
          accessibilityLiveRegion="polite"
          style={estilos.numero}
        >
          {valor}
        </Text>
        {boton('mas', valor + 1, valor >= maximo, `Más ${unidad} en ${nombre}`)}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 4,
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: c.separador,
  },
  textos: { flexGrow: 1, flexShrink: 1, flexBasis: 120, minWidth: 0 },
  nombre: { ...tipografiaV6.etiqueta, fontSize: 18, lineHeight: 23, color: c.tinta },
  detalle: { ...tipografiaV6.apoyo, color: c.apoyo },
  control: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  boton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.relleno,
  },
  apagado: { opacity: 0.4 },
  numero: { ...tipografiaV6.seccion, minWidth: 38, textAlign: 'center', color: c.tinta },
});
