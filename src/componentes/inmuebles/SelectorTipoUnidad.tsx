import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { TipoUnidad } from '../../api/inmuebles';
import { ETIQUETA_TIPO_UNIDAD } from '../../inmuebles/etiquetas';
import { fuentes, v5 } from '../../tema';
import { EtiquetaCampo } from '../CampoTexto';

const TIPOS: readonly TipoUnidad[] = ['APARTAMENTO', 'CASA', 'LOCAL', 'PARQUEADERO', 'HABITACION'];

interface Props {
  valor: TipoUnidad;
  onCambio: (tipo: TipoUnidad) => void;
}

/** Las cinco opciones a la vista (se acomodan en filas), cada una con área táctil de 48 dp. */
export function SelectorTipoUnidad({ valor, onCambio }: Props) {
  return (
    <View style={estilos.contenedor}>
      <EtiquetaCampo>Tipo de unidad</EtiquetaCampo>
      <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de unidad" style={estilos.fila}>
        {TIPOS.map((tipo) => {
          const activo = tipo === valor;
          return (
            <Pressable
              key={tipo}
              accessibilityRole="radio"
              accessibilityLabel={ETIQUETA_TIPO_UNIDAD[tipo]}
              accessibilityState={{ selected: activo, checked: activo }}
              onPress={() => onCambio(tipo)}
              style={[estilos.opcion, activo && estilos.activa]}
            >
              <Text style={[estilos.texto, activo && estilos.textoActivo]}>
                {ETIQUETA_TIPO_UNIDAD[tipo]}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { gap: 6 },
  fila: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcion: {
    flexGrow: 1,
    minHeight: v5.medidas.areaTactil,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v5.colores.segmentoFondo,
  },
  activa: { backgroundColor: v5.colores.tinta },
  texto: { fontFamily: fuentes.extranegrita, fontSize: 15, color: v5.colores.tinta },
  textoActivo: { color: v5.colores.crema },
});
