import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '@/tema';

import { Ceja } from '../Ceja';
import { Titular } from '../Titular';

/**
 * Un borrador preparado por el asistente, escrito sobre el papel de su respuesta: qué es, en qué va y, justo
 * debajo de los datos, sus botones (`children`). Dice siempre que todavía no pasó nada.
 */
export function MarcoBorrador({ titulo, estado, children }: {
  titulo: string;
  estado: string;
  children: ReactNode;
}) {
  return (
    <View testID="borrador-asistente" style={estilos.marco}>
      <View
        accessible
        accessibilityRole="header"
        accessibilityLabel={`${titulo}. ${estado}`}
        style={estilos.encabezado}
      >
        <Titular nivel="seccion" accessibilityRole="text">
          {titulo}
        </Titular>
        <Text style={estilos.estado}>{estado}</Text>
      </View>
      {children}
    </View>
  );
}

/** Un dato del borrador: qué es y cuánto o cuál, uno debajo del otro para que quepa con letra grande. */
export function DatoBorrador({ nombre, valor, detalle }: {
  nombre: string;
  valor: string;
  detalle?: string;
}) {
  return (
    <View
      accessible
      accessibilityLabel={[nombre, valor, detalle].filter(Boolean).join(', ')}
      style={estilos.dato}
    >
      <Ceja>{nombre}</Ceja>
      <Text style={estilos.valor}>{valor}</Text>
      {detalle ? <Text style={estilosBorrador.nota}>{detalle}</Text> : null}
    </View>
  );
}

export const estilosBorrador = StyleSheet.create({
  nota: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  aviso: { fontFamily: fuentes.negrita, fontSize: 14, lineHeight: 20, color: v5.colores.tinta },
  botones: { gap: 8, marginTop: 4 },
  hoja: { gap: 10 },
});

const estilos = StyleSheet.create({
  marco: { gap: 10 },
  encabezado: { gap: 2 },
  estado: { fontFamily: fuentes.extranegrita, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  dato: { gap: 1 },
  valor: { fontFamily: fuentes.extranegrita, fontSize: 16, lineHeight: 22, color: v5.colores.tinta },
});
