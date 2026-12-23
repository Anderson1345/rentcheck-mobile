import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '../tema';

export interface OpcionSegmento<T extends string> {
  valor: T;
  etiqueta: string;
  /** Contador opcional ("Por validar 3"). */
  contador?: number;
  /** Lo que el lector agrega a la etiqueta ("ordenado por urgencia"), antes del contador. */
  descripcion?: string;
}

interface Props<T extends string> {
  opciones: readonly OpcionSegmento<T>[];
  valor: T;
  onCambio: (valor: T) => void;
}

/** Barra de opciones con la elegida en tinta (el dibujo de v5/Segmento), con contador opcional. */
export function ControlSegmentado<T extends string>({ opciones, valor, onCambio }: Props<T>) {
  return (
    <View accessibilityRole="tablist" style={estilos.contenedor}>
      {opciones.map((opcion) => {
        const activa = opcion.valor === valor;
        return (
          <Pressable
            key={opcion.valor}
            accessibilityRole="tab"
            accessibilityState={{ selected: activa }}
            accessibilityLabel={[
              opcion.etiqueta,
              opcion.descripcion,
              opcion.contador !== undefined ? String(opcion.contador) : undefined,
            ]
              .filter(Boolean)
              .join(', ')}
            onPress={() => onCambio(opcion.valor)}
            style={[estilos.opcion, activa && estilos.activa]}
          >
            <Text style={[estilos.texto, activa && estilos.textoActivo]}>{opcion.etiqueta}</Text>
            {opcion.contador !== undefined ? (
              <Text style={[estilos.texto, estilos.cifras, activa && estilos.textoActivo]}>
                {opcion.contador > 99 ? '99+' : opcion.contador}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 16,
    backgroundColor: v5.colores.segmentoFondo,
  },
  opcion: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: v5.medidas.areaTactil,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
    columnGap: 5,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  activa: { backgroundColor: v5.colores.tinta },
  texto: {
    fontFamily: fuentes.negrita,
    fontSize: 14,
    textAlign: 'center',
    color: v5.colores.sinConexionFondo,
  },
  textoActivo: { color: v5.colores.crema },
  cifras: { fontVariant: ['tabular-nums'] },
});
