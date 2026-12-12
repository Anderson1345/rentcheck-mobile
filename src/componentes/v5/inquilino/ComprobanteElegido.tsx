// El comprobante en el paso de los datos: grande mientras se lee (con una sola pasada de luz) y en
// miniatura después, con «Ver foto» y «Cambiar foto». La foto es local y no se guarda en disco.
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';

import { conAlfa, v5 } from '../../../tema';
import { type Comprobante, describirTamano } from '../../../utilidades/comprobante';
import { VisorImagen } from '../../VisorImagen';
import { BotonTexto } from '../BotonTexto';
import { IconoV5 } from '../iconos/IconoV5';
import { usePreferenciaMovimiento } from '../usePreferenciaMovimiento';
import { estilosInquilino } from './estilos';

const ALTO_LEYENDO = 300;
const ALTO_LUZ = 56;

interface Props {
  comprobante: Comprobante;
  leyendo: boolean;
  deshabilitado: boolean;
  onCambiarFoto: () => void;
  /** Solo si hay otro mes que elegir. */
  onCambiarMes?: () => void;
}

export function ComprobanteElegido({
  comprobante,
  leyendo,
  deshabilitado,
  onCambiarFoto,
  onCambiarMes,
}: Props) {
  const [ampliada, setAmpliada] = useState(false);
  const esPdf = comprobante.type === 'application/pdf';

  if (leyendo && !esPdf) {
    return (
      <View style={estilos.mesa}>
        <View style={estilos.grande}>
          <Image
            source={{ uri: comprobante.uri }}
            contentFit="contain"
            cachePolicy="memory"
            accessible
            accessibilityLabel="Foto del comprobante"
            style={StyleSheet.absoluteFill}
          />
          <PasadaDeLuz />
        </View>
      </View>
    );
  }

  return (
    <View style={estilos.fila}>
      {esPdf ? (
        <View style={[estilos.miniatura, estilos.centrada]}>
          <IconoV5 nombre="documento" tamano={30} />
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Ampliar foto del comprobante"
          onPress={() => setAmpliada(true)}
        >
          <Image
            source={{ uri: comprobante.uri }}
            contentFit="cover"
            cachePolicy="memory"
            accessible
            accessibilityLabel="Foto del comprobante"
            style={estilos.miniatura}
          />
        </Pressable>
      )}
      <View style={estilos.textos}>
        <Text style={estilosInquilino.fuerte}>Tu comprobante</Text>
        <Text numberOfLines={1} style={estilosInquilino.nota}>
          {comprobante.nombreVisible}
        </Text>
        {comprobante.tamanoBytes !== undefined ? (
          <Text style={estilosInquilino.nota}>{describirTamano(comprobante.tamanoBytes)}</Text>
        ) : null}
        <View style={estilos.acciones}>
          {esPdf ? null : <BotonTexto titulo="Ver foto" onPress={() => setAmpliada(true)} />}
          <BotonTexto
            titulo={esPdf ? 'Cambiar archivo' : 'Cambiar foto'}
            deshabilitado={deshabilitado}
            onPress={onCambiarFoto}
          />
          {onCambiarMes ? (
            <BotonTexto titulo="Cambiar mes" deshabilitado={deshabilitado} onPress={onCambiarMes} />
          ) : null}
        </View>
      </View>
      {esPdf ? null : (
        <VisorImagen
          visible={ampliada}
          uri={comprobante.uri}
          descripcion="foto del comprobante"
          cachePolicy="memory"
          onCerrar={() => setAmpliada(false)}
        />
      )}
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
                outputRange: [-ALTO_LUZ, ALTO_LEYENDO],
              }),
            },
          ],
        },
      ]}
    />
  );
}

const estilos = StyleSheet.create({
  mesa: { padding: 16, borderRadius: 20, backgroundColor: v5.colores.tinta },
  grande: { height: ALTO_LEYENDO, overflow: 'hidden', borderRadius: 14 },
  luz: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: ALTO_LUZ,
    backgroundColor: conAlfa(v5.colores.ambar, 0.35),
  },
  fila: { flexDirection: 'row', gap: 14 },
  miniatura: { width: 76, height: 104, borderRadius: 12, backgroundColor: v5.colores.papel },
  centrada: { alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 },
});
