import { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { Mensaje } from '../../../api/conversaciones';
import { cualDia, diaDe, horaDe } from '../../../conversacion/horas';
import type { PorEnviar } from '../../../conversacion/memoria';
import { tipografiaV6, v6 } from '../../../tema';
import { Enlace } from '../Acciones';
import { Burbuja } from '../Burbuja';
import { Apoyo, Cuerpo } from '../Textos';

/** Uno del servidor. El lector de pantalla dice de quién es y cuándo llegó. */
export const UnMensaje = memo(function UnMensaje({ mensaje, otra, hoy }: { mensaje: Mensaje; otra: string; hoy: string }) {
  const { mio, texto, borrado, creado_en } = mensaje;
  const cuando = `${cualDia(diaDe(creado_en), hoy)} a las ${horaDe(creado_en)}`.replace(/^./, (l) => l.toLowerCase());
  return (
    <View
      testID={mio ? 'mensaje-mio' : 'mensaje-suyo'}
      accessible
      accessibilityLabel={`${mio ? 'Tú' : otra}, ${cuando}: ${texto}`}
      style={mio ? estilos.mio : estilos.suyo}
    >
      <Burbuja propia={mio}>
        <Cuerpo color={borrado ? v6.colores.apoyo : undefined}>{texto}</Cuerpo>
      </Burbuja>
    </View>
  );
});

/** El día, entre dos mensajes de días distintos. */
export function SeparadorDeDia({ dia, hoy }: { dia: string; hoy: string }) {
  return <Apoyo style={estilos.alCentro}>{cualDia(dia, hoy)}</Apoyo>;
}

/** Uno que todavía no sale, con qué pasó con él. */
export function MensajePorSalir({
  mensaje,
  onReintentar,
  onQuitar,
}: {
  mensaje: PorEnviar;
  /** Sin él no hay nada que repetir: la conversación quedó solo para leer. */
  onReintentar?: () => void;
  onQuitar?: () => void;
}) {
  const { texto, estado, incierto } = mensaje;
  const como = estado === 'enviando' ? 'Enviando…' : estado === 'rechazado' ? 'No se pudo enviar' : incierto ? 'No sabemos si salió' : 'No salió';
  return (
    <View testID={`por-salir-${estado}`}>
      <View accessible accessibilityLabel={`Tú, ${como}: ${texto}`} accessibilityLiveRegion="polite" style={estilos.mio}>
        <Burbuja propia>
          <Cuerpo>{texto}</Cuerpo>
        </Burbuja>
        <Text style={[estilos.como, estado !== 'enviando' && estilos.mal]}>{como}</Text>
      </View>
      {estado === 'fallo' && onReintentar ? (
        <Enlace titulo="Reintentar" accessibilityLabel={`Reintentar: ${texto}`} onPress={onReintentar} style={estilos.accion} />
      ) : null}
      {estado === 'rechazado' && onQuitar ? (
        <Enlace titulo="Quitar" accessibilityLabel={`Quitar: ${texto}`} onPress={onQuitar} style={estilos.accion} />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  suyo: { alignSelf: 'flex-start', maxWidth: '86%' },
  mio: { alignItems: 'flex-end' },
  alCentro: { textAlign: 'center' },
  como: { ...tipografiaV6.apoyo, paddingRight: 6, color: v6.colores.apoyo },
  mal: { fontFamily: tipografiaV6.etiqueta.fontFamily, color: v6.colores.rojo },
  accion: { alignSelf: 'flex-end' },
});
