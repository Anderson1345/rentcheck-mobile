import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { v2 } from '../../tema';
import { TextoV2 } from './TextoV2';
import { Ventana, type EstadoVentana } from './Ventana';

interface Props {
  /** Estado del glifo de ventana de la izquierda. Si hace falta otro glifo, usa `glifo`. */
  estado?: EstadoVentana;
  glifo?: ReactNode;
  titulo: string;
  subtitulo?: string;
  /** Derecha: un monto («$1.250.000») o una acción («Revisar →»), o un nodo propio. */
  derecha?: ReactNode;
  /** El texto de la derecha es una cifra (ancho fijo). */
  cifrasDerecha?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  /** Sin línea fina de separación abajo (última fila de un grupo). */
  sinSeparador?: boolean;
  testID?: string;
}

/**
 * Fila del sistema v2 (reemplaza a las tarjetas): glifo de ventana a la izquierda, título y subtítulo
 * al centro y un monto o «Acción →» a la derecha, separada de la siguiente por una línea fina.
 */
export function Fila({
  estado,
  glifo,
  titulo,
  subtitulo,
  derecha,
  cifrasDerecha = false,
  onPress,
  accessibilityLabel,
  accessibilityHint,
  sinSeparador = false,
  testID,
}: Props) {
  const contenido = (
    <>
      {glifo ?? (estado ? <Ventana estado={estado} tamano="lista" /> : null)}
      <View style={estilos.centro}>
        <TextoV2 variante="filaTitulo" numberOfLines={2}>
          {titulo}
        </TextoV2>
        {subtitulo ? (
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} cifras>
            {subtitulo}
          </TextoV2>
        ) : null}
      </View>
      {typeof derecha === 'string' ? (
        <TextoV2 variante="accionFila" cifras={cifrasDerecha}>
          {derecha}
        </TextoV2>
      ) : (
        derecha
      )}
    </>
  );
  const estilo = [estilos.fila, !sinSeparador && estilos.separador];
  if (!onPress) {
    return (
      <View testID={testID} accessibilityLabel={accessibilityLabel} style={estilo}>
        {contenido}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={estilo}
    >
      {contenido}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: v2.medidas.areaTactilMinima,
    paddingVertical: 13,
  },
  separador: { borderBottomWidth: 1, borderBottomColor: v2.colores.linea },
  centro: { flex: 1, minWidth: 0 },
});
