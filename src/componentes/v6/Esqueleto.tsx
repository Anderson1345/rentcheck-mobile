import { StyleSheet, View } from 'react-native';

import { conexionDeLaApp } from '../../api/conexion';
import { useConectando, useSinInternet } from '../../consultas/conexion';
import { v6 } from '../../tema';
import { useBloque } from './MarcoConexion';
import { MensajeConexion } from './MensajeConexion';

// Anchos fijos (no aleatorios) para que el esqueleto no cambie en cada render.
const ANCHOS: readonly (readonly [`${number}%`, `${number}%`])[] = [
  ['62%', '40%'],
  ['48%', '56%'],
  ['70%', '34%'],
];

/**
 * Mientras carga: filas quietas con la forma de una lista (imagen de 62 y dos líneas). Si el servidor está despertando,
 * en su lugar va el mensaje de la pantalla.
 */
export function Esqueleto({ filas = 3 }: { filas?: number }) {
  const ve = useBloque({ clase: 'esperando' });
  const conectando = useConectando();
  const sinInternet = useSinInternet();
  if (ve === null && conectando) {
    return (
      <MensajeConexion
        estado={sinInternet ? 'sin-internet' : 'conectando'}
        onReintentar={conexionDeLaApp.insistir}
      />
    );
  }
  if (ve?.modo === 'conectando' || ve?.modo === 'sin-internet') return null;
  return (
    <View accessibilityRole="progressbar" accessibilityLabel="Cargando">
      {Array.from({ length: filas }, (_, i) => {
        const [primera, segunda] = ANCHOS[i % ANCHOS.length];
        return (
          <View key={i} style={estilos.fila}>
            <View style={estilos.imagen} />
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
  fila: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: v6.medidas.fila },
  imagen: { width: 62, height: 62, borderRadius: 17, backgroundColor: v6.colores.relleno },
  lineas: { flex: 1, gap: 10 },
  linea: { height: 16, borderRadius: 6, backgroundColor: v6.colores.gris },
  fina: { height: 12, backgroundColor: v6.colores.relleno },
});
