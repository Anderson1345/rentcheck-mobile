import { StyleSheet, Text, View } from 'react-native';

import { fuentes, v2, v5 } from '../../../tema';
import { Ceja } from '../Ceja';
import { IconoV5 } from '../iconos/IconoV5';

/**
 * El código de acceso como protagonista, con el dibujo de la tarjeta de la llave (TarjetaLlave tiene fija
 * su ceja «Llave Bre-B»). El código no va a logs ni a mensajes.
 */
export function TarjetaCodigo({ codigo }: { codigo: string }) {
  return (
    <View testID="tarjeta-codigo" style={estilos.tarjeta}>
      <View style={estilos.encabezado}>
        <Ceja color={v5.colores.tintaSuave}>Código de inquilino</Ceja>
        <IconoV5 nombre="llave" tamano={19} color={v5.colores.ambar} />
      </View>
      <Text adjustsFontSizeToFit numberOfLines={1} style={estilos.codigo}>
        {codigo}
      </Text>
      <Text style={estilos.nota}>Es personal: compártelo solo con tu inquilino.</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: v5.colores.tinta, borderRadius: 18, padding: 18, gap: 12 },
  encabezado: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  codigo: {
    fontFamily: v2.fuentes.monoFuerte,
    fontSize: 32,
    letterSpacing: 2,
    fontVariant: ['tabular-nums'],
    color: v5.colores.ambar,
  },
  nota: { fontFamily: fuentes.seminegrita, fontSize: 14, color: v5.colores.tintaSuave },
});
