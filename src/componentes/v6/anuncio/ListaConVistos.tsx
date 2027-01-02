import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';
import { Icono } from '../Icono';
import { useEspacioJusto } from '../useEspacioJusto';

export interface ConVisto {
  texto: string;
  /** false: no lo tiene, en gris y con una equis. */
  si?: boolean;
}

/** Datos ya respondidos, cada uno con su visto. `deADos`: cortos, en dos columnas si caben. */
export function ListaConVistos({ datos, deADos = false }: { datos: readonly ConVisto[]; deADos?: boolean }) {
  const justo = useEspacioJusto();
  const ancho = deADos && !justo ? '50%' : '100%';
  return (
    <View style={estilos.lista}>
      {datos.map(({ texto, si = true }) => (
        <View key={texto} style={[estilos.dato, { width: ancho }]}>
          <Icono nombre={si ? 'visto' : 'cerrar'} color={si ? v6.colores.verde : v6.colores.apoyo} />
          <Text style={[estilos.texto, !si && { color: v6.colores.apoyo }]}>{texto}</Text>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  dato: { flexDirection: 'row', gap: 12, paddingRight: 8 },
  texto: { ...tipografiaV6.cuerpo, flex: 1, fontFamily: tipografiaV6.chica.fontFamily, color: v6.colores.tinta },
});
