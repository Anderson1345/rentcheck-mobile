import { Pressable, StyleSheet, Text, View } from 'react-native';

import { v2, v5 } from '../../tema';
import { EtiquetaCampo, PieCampo } from '../CampoTexto';

const ESTRATOS = [1, 2, 3, 4, 5, 6] as const;

interface Props {
  valor: number | null;
  onCambio: (estrato: number) => void;
  error?: string;
}

/**
 * Estrato 1 a 6 en seis celdas iguales que se reparten el ancho (caben en 360 dp) y miden al menos
 * 48 dp de alto: tocar es más rápido y seguro que escribir un número.
 */
export function SelectorEstrato({ valor, onCambio, error }: Props) {
  return (
    <View style={estilos.contenedor}>
      <EtiquetaCampo>Estrato</EtiquetaCampo>
      <View accessibilityRole="radiogroup" accessibilityLabel="Estrato" style={estilos.fila}>
        {ESTRATOS.map((estrato) => {
          const activo = valor === estrato;
          return (
            <Pressable
              key={estrato}
              accessibilityRole="radio"
              accessibilityLabel={`Estrato ${estrato}`}
              accessibilityState={{ selected: activo, checked: activo }}
              onPress={() => onCambio(estrato)}
              style={[estilos.celda, activo && estilos.activa]}
            >
              <Text style={[estilos.texto, activo && estilos.textoActivo]}>{estrato}</Text>
            </Pressable>
          );
        })}
      </View>
      <PieCampo error={error} />
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { gap: 6 },
  fila: { flexDirection: 'row', gap: 6 },
  celda: {
    flex: 1,
    minHeight: v5.medidas.areaTactil,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v5.colores.segmentoFondo,
  },
  activa: { backgroundColor: v5.colores.tinta },
  texto: { fontFamily: v2.fuentes.monoFuerte, fontSize: 17, color: v5.colores.tinta },
  textoActivo: { color: v5.colores.crema },
});
