import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { PieCampo } from '../CampoTexto';
import { useEsLaPregunta } from '../v6/foco';
import { Seccion } from '../v6/Textos';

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
  const { es } = useEsLaPregunta('Estrato');
  return (
    <View style={estilos.contenedor}>
      {es ? null : <Seccion>Estrato</Seccion>}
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
  contenedor: { gap: 14 },
  // Un poco más ancha que el margen: con 360 dp cada celda queda de 48.
  fila: { flexDirection: 'row', gap: 8, marginHorizontal: -3 },
  celda: {
    flex: 1,
    minHeight: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v6.colores.relleno,
  },
  activa: { backgroundColor: v6.colores.tinta },
  texto: { ...tipografiaV6.fila, color: v6.colores.tinta },
  textoActivo: { color: v6.colores.sobreTinta },
});
