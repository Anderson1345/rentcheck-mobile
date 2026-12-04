import { Pressable, StyleSheet, View } from 'react-native';

import type { TipoUnidad } from '../../api/inmuebles';
import { ETIQUETA_TIPO_UNIDAD } from '../../inmuebles/etiquetas';
import { espaciado, v2 } from '../../tema';
import { Texto } from '../Texto';
import { TextoV2 } from '../v2/TextoV2';

const TIPOS: readonly TipoUnidad[] = ['APARTAMENTO', 'CASA', 'LOCAL', 'PARQUEADERO', 'HABITACION'];

interface Props {
  valor: TipoUnidad;
  onCambio: (tipo: TipoUnidad) => void;
}

/** Las cinco opciones a la vista (se acomodan en filas), cada una con área táctil de 48 dp. */
export function SelectorTipoUnidad({ valor, onCambio }: Props) {
  return (
    <View style={estilos.contenedor}>
      <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.colores.textoTer}>
        Tipo de unidad
      </TextoV2>
      <View accessibilityRole="radiogroup" style={estilos.fila}>
        {TIPOS.map((tipo) => {
          const activo = tipo === valor;
          return (
            <Pressable
              key={tipo}
              accessibilityRole="radio"
              accessibilityLabel={ETIQUETA_TIPO_UNIDAD[tipo]}
              accessibilityState={{ selected: activo }}
              onPress={() => onCambio(tipo)}
              style={[estilos.opcion, activo && estilos.activa]}
            >
              <Texto variante="etiqueta" color={activo ? v2.colores.yeso : v2.colores.tinta}>
                {ETIQUETA_TIPO_UNIDAD[tipo]}
              </Texto>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { gap: espaciado.xs },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: espaciado.xs },
  opcion: {
    minHeight: 48,
    paddingHorizontal: espaciado.md,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: v2.medidas.lineaGruesa,
    borderColor: v2.colores.lineaFuerte,
  },
  activa: { backgroundColor: v2.colores.tinta, borderColor: v2.colores.tinta },
});
