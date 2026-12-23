import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fuentes, v2, v5 } from '../../tema';
import { Cifra } from './Cifra';
import { IconoV5, type NombreIconoV5 } from './iconos/IconoV5';

interface Props {
  /** Posición en la cola: se escribe «01», «02». */
  numero: number;
  titulo: string;
  /** Texto (o Text anidados) bajo el título. Si no es una cadena, pasa también `accessibilityLabel`. */
  subtitulo?: ReactNode;
  /** Distintivo tinta con texto ámbar; el diseño solo lo usa para «Urgente». */
  distintivo?: string;
  /** Objeto de 56 px (captura, foto, ventanas). Tiene prioridad sobre `icono`. */
  objeto?: ReactNode;
  /** Icono ámbar sobre un cuadro tinta de 56 px. */
  icono?: NombreIconoV5;
  onPress: () => void;
  accessibilityLabel?: string;
  /** Máximo de líneas a la vista; el lector de pantalla siempre lee el texto completo. */
  lineasTitulo?: number;
  lineasSubtitulo?: number;
  testID?: string;
}

/** Una fila = una tarea. Toda la fila es tocable. */
export function FilaCola({
  numero,
  titulo,
  subtitulo,
  distintivo,
  objeto,
  icono,
  onPress,
  accessibilityLabel,
  lineasTitulo,
  lineasSubtitulo,
  testID,
}: Props) {
  const etiqueta =
    accessibilityLabel ??
    [titulo, distintivo, typeof subtitulo === 'string' ? subtitulo : null]
      .filter(Boolean)
      .join(', ');
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, pressed && estilos.presionada]}
    >
      <Cifra tamano={13} color={v5.colores.textoTer} style={estilos.numero}>
        {String(numero).padStart(2, '0')}
      </Cifra>
      {objeto || icono ? (
        <View style={estilos.objeto}>
          {objeto ??
            (icono ? (
              <View style={estilos.mosaico}>
                <IconoV5 nombre={icono} color={v5.colores.ambar} />
              </View>
            ) : null)}
        </View>
      ) : null}
      <View style={estilos.textos}>
        <Text numberOfLines={lineasTitulo} style={estilos.titulo}>
          {titulo}
        </Text>
        {distintivo ? (
          <View style={estilos.distintivo}>
            <Text style={estilos.textoDistintivo}>{distintivo}</Text>
          </View>
        ) : null}
        {subtitulo ? (
          <Text numberOfLines={lineasSubtitulo} style={estilos.subtitulo}>
            {subtitulo}
          </Text>
        ) : null}
      </View>
      <IconoV5 nombre="adelante" tamano={20} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 88,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  presionada: { opacity: 0.7 },
  numero: { width: 26, alignSelf: 'flex-start', paddingTop: 4 },
  objeto: { width: 56, alignItems: 'center' },
  mosaico: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: v5.colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: { flex: 1, minWidth: 0, gap: 3 },
  titulo: {
    fontFamily: v2.fuentes.tituloFuerte,
    fontSize: 19,
    letterSpacing: -0.4,
    color: v5.colores.tinta,
  },
  distintivo: {
    alignSelf: 'flex-start',
    minHeight: 28,
    justifyContent: 'center',
    paddingHorizontal: 11,
    borderRadius: 14,
    backgroundColor: v5.colores.tinta,
  },
  textoDistintivo: { fontFamily: fuentes.negrita, fontSize: 13, color: v5.colores.ambar },
  subtitulo: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
});
