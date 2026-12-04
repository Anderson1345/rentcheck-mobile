import { StyleSheet, View } from 'react-native';

import { v2 } from '../../tema';

// Anchos fijos (no aleatorios) para que el esqueleto no cambie en cada render.
const ANCHOS: readonly (readonly [`${number}%`, `${number}%`])[] = [
  ['62%', '40%'],
  ['48%', '56%'],
  ['70%', '34%'],
];

/** Esqueleto v2: filas de líneas en `linea`, sin tarjeta ni animación, con la forma de una lista. */
export function EsqueletoV2({ filas = 3 }: { filas?: number }) {
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Cargando" style={estilos.lista}>
      {Array.from({ length: filas }, (_, i) => {
        const [primera, segunda] = ANCHOS[i % ANCHOS.length];
        return (
          <View key={i} style={estilos.fila}>
            <View style={estilos.ventana} />
            <View style={estilos.lineas}>
              <View style={[estilos.linea, { width: primera }]} />
              <View style={[estilos.linea, estilos.fina, { width: segunda }]} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  lista: { gap: 0 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  ventana: {
    width: 12,
    height: 15,
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: v2.colores.linea,
  },
  lineas: { flex: 1, gap: 8 },
  linea: { height: 12, borderRadius: 4, backgroundColor: v2.colores.linea },
  fina: { height: 9 },
});
