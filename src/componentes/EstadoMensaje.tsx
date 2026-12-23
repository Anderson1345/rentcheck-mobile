import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '../tema';
import { Titular } from './v5/Titular';

interface Props {
  titulo: string;
  mensaje?: string;
  /** Acciones debajo del texto. */
  children?: ReactNode;
}

/** Estado de pantalla completa (no encontrado, no disponible): qué pasa, por qué y qué hacer. */
export function EstadoMensaje({ titulo, mensaje, children }: Props) {
  return (
    <View style={estilos.bloque}>
      <Titular nivel="seccion">{titulo}</Titular>
      {mensaje ? <Text style={estilos.mensaje}>{mensaje}</Text> : null}
      {children ? <View style={estilos.acciones}>{children}</View> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: 8, paddingTop: 8 },
  mensaje: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
  acciones: { marginTop: 8, gap: 8 },
});
