import { Pressable, StyleSheet, View } from 'react-native';

import { fuentes, v2 } from '../../tema';
import { TextoV2 } from './TextoV2';

interface Props {
  /** `etiquetaAccesible` (opcional) es lo que lee el lector de pantalla si difiere del texto visible. */
  pestanas: readonly { clave: string; etiqueta: string; etiquetaAccesible?: string }[];
  activa: string;
  onCambio: (clave: string) => void;
}

/** Pestañas de texto: la activa va en negrita con un subrayado de tinta de 3 px sobre la línea fuerte. */
export function PestanasTexto({ pestanas, activa, onCambio }: Props) {
  return (
    <View accessibilityRole="tablist" style={estilos.lista}>
      {pestanas.map((pestana) => {
        const esActiva = pestana.clave === activa;
        return (
          <Pressable
            key={pestana.clave}
            accessibilityRole="tab"
            accessibilityState={{ selected: esActiva }}
            accessibilityLabel={pestana.etiquetaAccesible}
            onPress={() => onCambio(pestana.clave)}
            style={[estilos.pestana, esActiva && estilos.pestanaActiva]}
          >
            <TextoV2
              variante="pestana"
              color={esActiva ? v2.colores.tinta : v2.colores.textoTer}
              style={esActiva ? { fontFamily: fuentes.extranegrita } : undefined}
            >
              {pestana.etiqueta}
            </TextoV2>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: {
    flexDirection: 'row',
    gap: 20,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.lineaFuerte,
  },
  pestana: {
    minHeight: v2.medidas.areaTactilMinima,
    justifyContent: 'center',
    marginBottom: -1,
    paddingVertical: 10,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  pestanaActiva: { borderBottomColor: v2.colores.tinta },
});
