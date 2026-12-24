// El comprobante que se va a enviar, en su caja (v6, pantalla 71). Mientras se lee, una sola pasada de luz. La foto
// es local y no se guarda en disco.
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import { conAlfa, tipografiaV6, v6 } from '../../../tema';
import { type Comprobante, describirTamano } from '../../../utilidades/comprobante';
import { VisorImagen } from '../../VisorImagen';
import { usePreferenciaMovimiento } from '../../v5/usePreferenciaMovimiento';
import { Pildora } from '../Acciones';
import { Dibujo } from '../Dibujo';
import { Apoyo } from '../Textos';

const ALTO = 250;
const ALTO_LUZ = 56;

export function ComprobanteElegido({
  comprobante,
  leyendo,
}: {
  comprobante: Comprobante;
  leyendo: boolean;
}) {
  const [ampliada, setAmpliada] = useState(false);
  const esPdf = comprobante.type === 'application/pdf';
  const peso =
    comprobante.tamanoBytes !== undefined ? describirTamano(comprobante.tamanoBytes) : null;

  if (esPdf) {
    return (
      <View testID="comprobante-elegido" style={[estilos.caja, estilos.pdf]}>
        <Dibujo nombre="recibosolo" tamano={100} />
        <Text numberOfLines={2} style={estilos.nombre}>
          {comprobante.nombreVisible}
        </Text>
        {peso ? <Apoyo color={v6.colores.tinta}>{peso}</Apoyo> : null}
      </View>
    );
  }
  return (
    <View testID="comprobante-elegido" style={estilos.caja}>
      <View style={estilos.hoja}>
        <Image
          source={{ uri: comprobante.uri }}
          contentFit="contain"
          cachePolicy="memory"
          accessible
          accessibilityLabel="Foto del comprobante"
          style={StyleSheet.absoluteFill}
        />
        {leyendo ? <PasadaDeLuz /> : null}
      </View>
      {leyendo ? null : (
        <Pildora
          titulo="Ver foto"
          icono="ver"
          sobreColor
          accessibilityLabel="Ampliar foto del comprobante"
          onPress={() => setAmpliada(true)}
          style={estilos.ver}
        />
      )}
      <VisorImagen
        visible={ampliada}
        uri={comprobante.uri}
        descripcion="foto del comprobante"
        cachePolicy="memory"
        onCerrar={() => setAmpliada(false)}
      />
    </View>
  );
}

/** Una sola pasada al empezar a leer; nada si la persona pidió quitar animaciones. */
function PasadaDeLuz() {
  const reducir = usePreferenciaMovimiento();
  const [progreso] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (reducir !== false) return undefined;
    const pasada = Animated.timing(progreso, {
      toValue: 1,
      duration: 1400,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: true,
    });
    pasada.start();
    return () => pasada.stop();
  }, [reducir, progreso]);

  if (reducir !== false) return null;
  return (
    <Animated.View
      testID="pasada-de-luz"
      pointerEvents="none"
      style={[
        estilos.luz,
        {
          transform: [
            {
              translateY: progreso.interpolate({
                inputRange: [0, 1],
                outputRange: [-ALTO_LUZ, ALTO],
              }),
            },
          ],
        },
      ]}
    />
  );
}

const estilos = StyleSheet.create({
  caja: { padding: 14, borderRadius: 26, backgroundColor: v6.colores.cielo },
  pdf: { alignItems: 'center', justifyContent: 'center', gap: 4, minHeight: 190 },
  nombre: { ...tipografiaV6.etiqueta, textAlign: 'center', color: v6.colores.tinta },
  hoja: { height: ALTO, overflow: 'hidden', borderRadius: 14 },
  ver: { position: 'absolute', right: 12, bottom: 12 },
  luz: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: ALTO_LUZ,
    backgroundColor: conAlfa(v6.colores.ambar, 0.35),
  },
});
