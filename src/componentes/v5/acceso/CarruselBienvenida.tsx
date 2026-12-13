import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, PanResponder, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { conAlfa, v5 } from '@/tema';
import { Boton } from '../Boton';
import { Ceja } from '../Ceja';
import { Titular } from '../Titular';
import { usePreferenciaMovimiento } from '../usePreferenciaMovimiento';

const FOTOS = [
  {
    fuente: require('../../../../assets/bienvenida/1.jpg'),
    alt: 'Calle con edificios de ladrillo',
    frase: 'Cada mes, en una ventana: pagado, en revisión o vencido.',
  },
  {
    fuente: require('../../../../assets/bienvenida/2.jpg'),
    alt: 'Edificio de apartamentos con balcones',
    frase: 'Tu inquilino sube el comprobante; tú lo apruebas y sale el recibo.',
  },
  {
    fuente: require('../../../../assets/bienvenida/3.jpg'),
    alt: 'Edificio de noche con ventanas encendidas',
    frase: 'El contrato, el código para entrar y los arreglos, en el mismo sitio.',
  },
];
const INTERVALO = 6000;

export function CarruselBienvenida({ children }: { children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const reducir = usePreferenciaMovimiento();
  const [indice, setIndice] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [anterior, setAnterior] = useState<number | null>(null);
  const [fundido] = useState(() => new Animated.Value(1));
  const [acercamiento] = useState(() => new Animated.Value(0));
  const mover = useCallback((direccion: number) => {
    const destino = (indice + direccion + FOTOS.length) % FOTOS.length;
    fundido.setValue(reducir === false && !pausa ? 0 : 1);
    setAnterior(reducir === false && !pausa ? indice : null);
    setIndice(destino);
  }, [fundido, indice, pausa, reducir]);

  // Cada foto recibe un intervalo completo, también después de un gesto o al reanudar.
  useEffect(() => {
    if (reducir !== false || pausa) return;
    const reloj = setTimeout(() => mover(1), INTERVALO);
    return () => clearTimeout(reloj);
  }, [mover, pausa, reducir]);

  useEffect(() => {
    if (reducir !== false || pausa) {
      fundido.setValue(1);
      acercamiento.setValue(0);
      return;
    }
    acercamiento.setValue(0);
    const transicion = Animated.parallel([
      Animated.timing(fundido, { toValue: 1, duration: 480, useNativeDriver: true }),
      Animated.timing(acercamiento, { toValue: 1, duration: INTERVALO, useNativeDriver: true }),
    ]);
    transicion.start();
    return () => transicion.stop();
  }, [acercamiento, fundido, indice, pausa, reducir]);

  const gestos = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, { dx, dy }) => Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.5,
    onPanResponderRelease: (_, { dx }) => {
      if (Math.abs(dx) >= 40) mover(dx < 0 ? 1 : -1);
    },
  }).panHandlers, [mover]);

  return (
    <View style={estilos.marco} {...gestos}>
      {anterior !== null && anterior !== indice ? (
        <Animated.Image source={FOTOS[anterior].fuente} resizeMode="cover"
          accessible={false} style={[StyleSheet.absoluteFill, estilos.imagen]} />
      ) : null}
      <Animated.Image
        key={indice}
        source={FOTOS[indice].fuente}
        resizeMode="cover"
        accessible
        accessibilityRole="image"
        accessibilityLabel={FOTOS[indice].alt}
        accessibilityActions={[{ name: 'increment', label: 'Foto siguiente' }, { name: 'decrement', label: 'Foto anterior' }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'increment') mover(1);
          if (nativeEvent.actionName === 'decrement') mover(-1);
        }}
        style={[StyleSheet.absoluteFill, estilos.imagen, {
          opacity: fundido,
          transform: [{ scale: acercamiento.interpolate({ inputRange: [0, 1], outputRange: [1, 1.055] }) }],
        }]}
      />
      <LinearGradient pointerEvents="none" style={StyleSheet.absoluteFill}
        colors={[conAlfa(v5.colores.tinta, 0.32), conAlfa(v5.colores.tinta, 0.22), v5.colores.tinta]}
        locations={[0, 0.3, 0.72]} />
      <ScrollView contentContainerStyle={[estilos.contenido, { paddingTop: top + 14, paddingBottom: bottom + 14 }]}
        showsVerticalScrollIndicator={false}>
        <View style={estilos.barra}>
          <Titular nivel="seccion" color={v5.colores.crema}>RentCheck</Titular>
          {reducir === false ? (
            <Boton titulo={pausa ? 'Reanudar fotos' : 'Pausar fotos'}
              onPress={() => setPausa((previa) => !previa)} />
          ) : null}
        </View>
        <View style={estilos.historia}>
          <View style={estilos.indicadores} accessible accessibilityLabel={`Foto ${indice + 1} de 3`}>
            {FOTOS.map(({ alt }, posicion) => (
              <View key={alt} style={[estilos.ventana, posicion === indice && estilos.encendida]} />
            ))}
          </View>
          <Ceja sobreTinta>Arriendos en Colombia</Ceja>
          <Titular color={v5.colores.crema}>{FOTOS[indice].frase}</Titular>
          {children}
        </View>
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: { flex: 1, backgroundColor: v5.colores.tinta, overflow: 'hidden' },
  imagen: { width: '100%', height: '100%' },
  contenido: { flexGrow: 1, paddingHorizontal: 22 },
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  historia: { flexGrow: 1, justifyContent: 'flex-end', gap: 12, paddingTop: 160 },
  indicadores: { flexDirection: 'row', gap: 12 },
  ventana: { width: 14, height: 20, borderWidth: 1, borderColor: v5.colores.crema, borderTopLeftRadius: 7, borderTopRightRadius: 7 },
  encendida: { backgroundColor: v5.colores.ambar, borderColor: v5.colores.ambar },
});
