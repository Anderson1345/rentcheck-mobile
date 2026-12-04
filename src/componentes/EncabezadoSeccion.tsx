import { Pressable, StyleSheet, View } from 'react-native';

import { v2 } from '../tema';
import { EtiquetaGrupo } from './v2/EtiquetaGrupo';
import { TextoV2 } from './v2/TextoV2';

interface Props {
  titulo: string;
  /** Enlace a la derecha («Ver todas»). `etiquetaAccesible` es lo que lee el lector («Agregar unidad»). */
  enlace?: { etiqueta: string; onPress: () => void; etiquetaAccesible?: string };
}

/**
 * Título de grupo v2 (RD3): etiqueta mono en mayúsculas y, opcional, un enlace a la derecha («Ver todas →»).
 * El enlace mide al menos 44 dp de alto para tocarlo bien.
 */
export function EncabezadoSeccion({ titulo, enlace }: Props) {
  return (
    <View style={estilos.fila}>
      <View style={estilos.titulo}>
        <EtiquetaGrupo>{titulo}</EtiquetaGrupo>
      </View>
      {enlace ? (
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={enlace.etiquetaAccesible ?? enlace.etiqueta}
          onPress={enlace.onPress}
          style={estilos.enlace}
        >
          <TextoV2 variante="accionFila">{enlace.etiqueta}</TextoV2>
        </Pressable>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titulo: { flex: 1 },
  enlace: {
    minHeight: v2.medidas.areaTactilMinima,
    justifyContent: 'center',
    paddingLeft: 12,
  },
});
