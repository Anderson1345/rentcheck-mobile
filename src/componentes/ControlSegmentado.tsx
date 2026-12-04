import { Pressable, StyleSheet, View } from 'react-native';

import { fuentes, v2 } from '../tema';
import { TextoV2 } from './v2/TextoV2';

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

/**
 * Filtro v2 (RD3): pestañas de texto con la activa en negrita y un subrayado de tinta de 3 px; el contador
 * va después del texto («Por validar · 3»).
 */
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
            <TextoV2
              variante="pestana"
              color={activa ? v2.colores.tinta : v2.colores.textoTer}
              style={activa ? estilos.textoActivo : undefined}
              numberOfLines={1}
            >
              {opcion.etiqueta}
            </TextoV2>
            {opcion.contador !== undefined ? (
              <TextoV2
                variante="pestana"
                cifras
                color={activa ? v2.colores.tinta : v2.colores.textoTer}
                style={activa ? estilos.textoActivo : undefined}
              >
                {opcion.contador > 99 ? '99+' : opcion.contador}
              </TextoV2>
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
    flexWrap: 'wrap',
    columnGap: 20,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.lineaFuerte,
  },
  opcion: {
    minHeight: v2.medidas.areaTactilMinima,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: -1,
    paddingVertical: 10,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  activa: { borderBottomColor: v2.colores.tinta },
  textoActivo: { fontFamily: fuentes.extranegrita },
});
