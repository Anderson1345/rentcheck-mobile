import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { Clausula } from '../../../contratos/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { Enlace } from '../Acciones';
import { Apoyo } from '../Textos';

const c = v6.colores;

/** En el contrato que se está armando, cada cláusula se puede cambiar. */
export interface ClausulaEditable extends Clausula {
  testID?: string;
  onCambiar?: () => void;
  /** La que se acaba de cambiar. */
  resaltada?: boolean;
}

interface Props {
  titulo: string;
  clausulas: readonly ClausulaEditable[];
  /** Quiénes lo firman: nombre y en qué calidad. */
  partes: readonly { nombre: string; calidad: string }[];
}

/** El contrato en papel: todos sus datos de corrido, como se leen en el documento. */
export function HojaContrato({ titulo, clausulas, partes }: Props) {
  // «Arrendatario» no se parte: con la letra grande, una firma debajo de la otra.
  const anchoDeFirma = 120 * Math.max(1, useWindowDimensions().fontScale);
  return (
    <View testID="hoja-contrato" style={estilos.papel}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Text>
      {clausulas.map((x) => (
        <View
          key={x.nombre}
          testID={x.testID ?? 'clausula'}
          style={[estilos.clausula, x.resaltada && estilos.resaltada]}
        >
          <View style={estilos.cabeza}>
            <Text style={estilos.nombre}>{x.nombre}</Text>
            {x.onCambiar ? (
              <Enlace
                titulo="Cambiar"
                accessibilityLabel={`Cambiar ${x.nombre.toLowerCase()}`}
                onPress={x.onCambiar}
                style={estilos.cambiar}
              />
            ) : null}
          </View>
          <Text selectable style={estilos.texto}>
            {x.texto}
          </Text>
        </View>
      ))}
      {partes.length > 0 ? (
        <View style={estilos.partes}>
          {partes.map((p) => (
            <View key={p.calidad} style={[estilos.parte, { flexBasis: anchoDeFirma }]}>
              <Text style={estilos.nombre}>{p.nombre}</Text>
              <Apoyo>{p.calidad}</Apoyo>
            </View>
          ))}
        </View>
      ) : null}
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
  resaltada: { marginHorizontal: -8, paddingHorizontal: 8, backgroundColor: c.ambarSuave },
  cabeza: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  // El renglón no crece, pero se toca en 48.
  cambiar: { minHeight: 48, marginVertical: -12 },
  nombre: { ...tipografiaV6.etiqueta, fontSize: 16, color: c.tinta },
  texto: { ...tipografiaV6.bajada, color: c.tinta },
  partes: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 44 },
  parte: {
    flexGrow: 1,
    paddingTop: 6,
    borderTopWidth: 2,
    borderTopColor: c.tinta,
  },
});
