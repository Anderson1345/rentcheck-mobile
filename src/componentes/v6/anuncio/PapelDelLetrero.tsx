import { StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { tipografiaV6, v6 } from '../../../tema';

interface Props {
  que: string;
  /** null: sin precio. */
  precio: string | null;
  enlace: string;
}

/** Cómo sale la hoja que se imprime: lo mismo que pone el servidor en el PDF, con su código de verdad. */
export function PapelDelLetrero({ que, precio, enlace }: Props) {
  return (
    <View style={estilos.ventana}>
      <View
        testID="papel-del-letrero"
        accessible
        accessibilityLabel={`El letrero dice: Se arrienda. ${que}.${precio ? ` ${precio} al mes.` : ''} Lleva un código para ver las fotos y preguntar.`}
        style={estilos.papel}
      >
        <Text maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit style={estilos.grande}>
          Se arrienda
        </Text>
        <Text maxFontSizeMultiplier={1} style={[estilos.texto, estilos.que]}>
          {que}
        </Text>
        {precio ? (
          <Text maxFontSizeMultiplier={1} numberOfLines={1} adjustsFontSizeToFit style={estilos.precio}>
            {precio}
          </Text>
        ) : null}
        {precio ? (
          <Text maxFontSizeMultiplier={1} style={estilos.texto}>
            al mes
          </Text>
        ) : null}
        <View style={estilos.codigo}>
          <QRCode value={enlace} size={122} color={v6.colores.tinta} backgroundColor={v6.colores.fondo} />
        </View>
        <Text maxFontSizeMultiplier={1} style={estilos.texto}>
          Escanéalo para ver fotos y preguntar
        </Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  ventana: {
    marginHorizontal: -v6.medidas.margen,
    paddingVertical: 28,
    alignItems: 'center',
    backgroundColor: v6.colores.cielo,
  },
  papel: {
    width: 248,
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 18,
    paddingVertical: 22,
    borderRadius: 4,
    backgroundColor: v6.colores.fondo,
    boxShadow: '0 6px 18px rgba(15,26,23,0.22)',
  },
  grande: { ...tipografiaV6.titulo, color: v6.colores.tinta },
  que: { fontFamily: tipografiaV6.fila.fontFamily },
  precio: { ...tipografiaV6.pendiente, color: v6.colores.tinta },
  texto: { ...tipografiaV6.chica, textAlign: 'center', color: v6.colores.tinta },
  codigo: { marginVertical: 12 },
});
