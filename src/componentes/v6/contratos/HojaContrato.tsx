import { StyleSheet, Text, View } from 'react-native';

import type { Clausula } from '../../../contratos/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { Apoyo } from '../Textos';

const c = v6.colores;

interface Props {
  titulo: string;
  clausulas: readonly Clausula[];
  /** Quiénes lo firman: nombre y en qué calidad. */
  partes: readonly { nombre: string; calidad: string }[];
}

/** El contrato en papel: todos sus datos de corrido, como se leen en el documento. */
export function HojaContrato({ titulo, clausulas, partes }: Props) {
  return (
    <View testID="hoja-contrato" style={estilos.papel}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Text>
      {clausulas.map((x) => (
        <View key={x.nombre} testID="clausula" style={estilos.clausula}>
          <Text style={estilos.nombre}>{x.nombre}</Text>
          <Text selectable style={estilos.texto}>
            {x.texto}
          </Text>
        </View>
      ))}
      <View style={estilos.partes}>
        {partes.map((p) => (
          <View key={p.calidad} style={estilos.parte}>
            <Text style={estilos.nombre}>{p.nombre}</Text>
            <Apoyo>{p.calidad}</Apoyo>
          </View>
        ))}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  papel: {
    padding: 20,
    paddingBottom: 26,
    borderRadius: 4,
    backgroundColor: c.fondo,
    boxShadow: '0 8px 26px rgba(15,26,23,0.16)',
  },
  titulo: {
    ...tipografiaV6.seccion,
    paddingBottom: 8,
    borderBottomWidth: 2,
    borderBottomColor: c.tinta,
    color: c.tinta,
  },
  clausula: { paddingVertical: 12, gap: 4, borderBottomWidth: 1, borderBottomColor: c.gris },
  nombre: { ...tipografiaV6.etiqueta, fontSize: 16, color: c.tinta },
  texto: { ...tipografiaV6.bajada, color: c.tinta },
  partes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 44 },
  parte: {
    flexGrow: 1,
    flexBasis: 120,
    paddingTop: 6,
    borderTopWidth: 2,
    borderTopColor: c.tinta,
  },
});
