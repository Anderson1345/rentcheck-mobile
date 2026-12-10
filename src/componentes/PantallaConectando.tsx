import { useEffect, useState } from 'react';
import { Animated, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { fuentes, v2, v5 } from '../tema';
import { Rayado } from './v2/Rayado';
import { formaVentanaFachada } from './v2/ventanasFachada';
import { usePreferenciaMovimiento } from './v5/usePreferenciaMovimiento';

interface Props {
  titulo?: string;
  detalle?: string;
  style?: StyleProp<ViewStyle>;
}

type Hueco = 'luz' | 'apagada' | 'revision';

// La fachada de la hoja de sistema: 7 columnas, con algunas ventanas que se quedan apagadas.
const L: Hueco = 'luz';
const A: Hueco = 'apagada';
const R: Hueco = 'revision';
const FACHADA: readonly (readonly Hueco[])[] = [
  [L, L, L, L, L, A, L],
  [R, L, L, L, A, L, L],
  [A, L, A, A, L, A, A],
];

/** Pausa entre una ventana y la siguiente. */
const PASO = 160;

/**
 * Espera tranquila mientras Render despierta (la primera petición puede tardar ~60 s): las ventanas se
 * encienden una a una. No es un spinner infinito: el cliente de API corta a los 60 s y la pantalla que
 * la usa muestra el error con "Reintentar". Con «reducir movimiento» aparecen ya encendidas.
 */
export function PantallaConectando({
  titulo = 'Conectando con el servidor…',
  detalle = 'Despertando el servidor. Puede tardar hasta un minuto',
  style,
}: Props) {
  const reducir = usePreferenciaMovimiento();
  let encendidas = 0;
  return (
    <View style={[estilos.caja, style]} accessibilityRole="progressbar" accessibilityLabel={titulo}>
      <View
        testID="fachada-conectando"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={estilos.fachada}
      >
        {FACHADA.map((fila, f) => (
          <View key={f} style={estilos.fila}>
            {fila.map((hueco, c) => (
              <VentanaDeEspera
                key={c}
                hueco={hueco}
                retardo={hueco === 'luz' ? encendidas++ * PASO : 0}
                reducir={reducir}
              />
            ))}
          </View>
        ))}
      </View>
      <Text style={estilos.titulo}>{titulo}</Text>
      <Text style={estilos.detalle}>{detalle}</Text>
    </View>
  );
}

const FORMA = formaVentanaFachada(14, 17);

function VentanaDeEspera({
  hueco,
  retardo,
  reducir,
}: {
  hueco: Hueco;
  retardo: number;
  /** null: aún no se sabe la preferencia. */
  reducir: boolean | null;
}) {
  const [luz] = useState(() => new Animated.Value(0));
  const seEnciende = hueco === 'luz';

  useEffect(() => {
    if (!seEnciende || reducir !== false) return undefined;
    const encendido = Animated.timing(luz, {
      toValue: 1,
      duration: 420,
      delay: retardo,
      useNativeDriver: true,
    });
    encendido.start();
    return () => encendido.stop();
  }, [seEnciende, reducir, retardo, luz]);

  if (hueco === 'revision') {
    return <Rayado fondo={v5.colores.tinta} trazo={v5.colores.crema} style={FORMA} />;
  }
  return (
    <View style={[FORMA, estilos.apagada]}>
      {seEnciende ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, FORMA, estilos.luz, { opacity: reducir ? 1 : luz }]}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    minHeight: 200,
    borderRadius: 22,
    backgroundColor: v5.colores.tinta,
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingVertical: 22,
    overflow: 'hidden',
  },
  fachada: { gap: 7, marginBottom: 16 },
  fila: { flexDirection: 'row', gap: 7 },
  apagada: { backgroundColor: v5.colores.ventanaApagada },
  luz: { backgroundColor: v5.colores.ambar },
  titulo: {
    fontFamily: v2.fuentes.tituloFuerte,
    fontSize: 20,
    letterSpacing: -0.4,
    color: v5.colores.crema,
  },
  detalle: {
    fontFamily: fuentes.media,
    fontSize: 14,
    lineHeight: 20,
    color: v5.colores.tintaSuave,
    marginTop: 4,
  },
});
