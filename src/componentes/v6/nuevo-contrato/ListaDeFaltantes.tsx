import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';

/** Lo que queda por llenar, cada cosa con su círculo vacío. Solo se lee: se llena en el formulario. */
export function ListaDeFaltantes({ cosas }: { cosas: readonly string[] }) {
  return (
    <View style={estilos.lista}>
      {cosas.map((cosa) => (
        <View key={cosa} accessible accessibilityLabel={`Falta: ${cosa}`} style={estilos.cosa}>
          <View style={estilos.circulo} />
          <Text style={estilos.texto}>{cosa}</Text>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: 12 },
  cosa: { flexDirection: 'row', gap: 12 },
  circulo: { width: 24, height: 24, marginTop: 2, borderRadius: 12, borderWidth: 2, borderColor: v6.colores.bordeControl },
  texto: { ...tipografiaV6.cuerpo, flex: 1, fontFamily: tipografiaV6.chica.fontFamily, color: v6.colores.tinta },
});
