import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';
import { Apoyo, Seccion } from '../Textos';

const c = v6.colores;

/**
 * Un borrador preparado por el asistente: una hoja con qué es, en qué va y sus datos, y debajo lo que se puede hacer
 * con él (`children`). Dice siempre que todavía no pasó nada.
 */
export function MarcoBorrador({
  titulo,
  estado,
  datos,
  children,
}: {
  titulo: string;
  estado: string;
  datos: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View testID="borrador-asistente" style={estilos.marco}>
      <View style={estilos.mesa}>
        <View style={estilos.hoja}>
          <View accessible accessibilityRole="header" accessibilityLabel={`${titulo}. ${estado}`}>
            <Seccion accessibilityRole="text">{titulo}</Seccion>
            <Apoyo>{estado}</Apoyo>
          </View>
          {datos}
        </View>
      </View>
      {children}
    </View>
  );
}

/** Un dato del borrador: qué es y cuánto o cuál, uno debajo del otro para que quepa con letra grande. */
export function DatoBorrador({
  nombre,
  valor,
  detalle,
}: {
  nombre: string;
  valor: string;
  detalle?: string;
}) {
  return (
    <View accessible accessibilityLabel={[nombre, valor, detalle].filter(Boolean).join(', ')}>
      <Apoyo>{nombre}</Apoyo>
      <Text style={estilos.valor}>{valor}</Text>
      {detalle ? <Apoyo>{detalle}</Apoyo> : null}
    </View>
  );
}

/** Algo que la persona debe saber antes de seguir. */
export function Ojo({ children }: { children: string }) {
  return <Text style={estilos.ojo}>{children}</Text>;
}

/** Lo que no salió bien, junto a lo que se acaba de tocar. */
export function ErrorBorrador({ mensaje }: { mensaje: string }) {
  return (
    <Text accessibilityLiveRegion="polite" style={[estilos.ojo, { color: c.rojo }]}>
      {mensaje}
    </Text>
  );
}

const estilos = StyleSheet.create({
  marco: { gap: 12 },
  mesa: { padding: 12, borderRadius: 24, backgroundColor: c.ambarSuave },
  hoja: { gap: 12, padding: 18, borderRadius: 6, backgroundColor: c.fondo },
  valor: { ...tipografiaV6.dato, color: c.tinta },
  ojo: { ...tipografiaV6.etiqueta, color: c.tinta },
});
