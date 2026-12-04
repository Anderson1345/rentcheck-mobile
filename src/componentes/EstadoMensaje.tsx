import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { v2 } from '../tema';
import { TextoV2 } from './v2/TextoV2';

interface Props {
  titulo: string;
  mensaje?: string;
  /** Acciones debajo del texto. */
  children?: ReactNode;
}

/**
 * Estado de pantalla completa (lista vacía, no encontrado, «Próximamente») en el sistema v2: una línea
 * gruesa de tinta, el título, el mensaje y, si hace falta, las acciones. Sin bloque de color ni tarjeta.
 */
export function EstadoMensaje({ titulo, mensaje, children }: Props) {
  return (
    <View style={estilos.bloque}>
      <TextoV2 variante="tituloFila" accessibilityRole="header">
        {titulo}
      </TextoV2>
      {mensaje ? (
        <TextoV2 variante="cuerpo" color={v2.colores.textoSec}>
          {mensaje}
        </TextoV2>
      ) : null}
      {children ? <View style={estilos.acciones}>{children}</View> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: {
    gap: 8,
    paddingTop: 16,
    borderTopWidth: v2.medidas.lineaGruesa,
    borderTopColor: v2.colores.tinta,
  },
  acciones: { marginTop: 8, gap: 8 },
});
