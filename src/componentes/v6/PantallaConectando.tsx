import { useEffect, useState } from 'react';
import { Animated, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { v6 } from '../../tema';
import { Apoyo, Seccion } from './Textos';
import { usePreferenciaMovimiento } from './usePreferenciaMovimiento';

interface Props {
  titulo?: string;
  detalle?: string;
  style?: StyleProp<ViewStyle>;
}

// Un edificio de 7 columnas, con algunas ventanas que se quedan apagadas.
const FACHADA = ['LLLLL-L', '-LLL-LL', '-L--L--'];

/** Pausa entre una ventana y la siguiente. */
const PASO = 160;

/**
 * Espera tranquila mientras Render despierta (la primera petición puede tardar ~60 s): las ventanas se
 * encienden una a una, una sola vez. El cliente de API corta a los 60 s y la pantalla que la usa muestra el
 * error con «Reintentar». Con «reducir movimiento» aparecen ya encendidas.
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
            {[...fila].map((hueco, i) => (
              <VentanaDeEspera
                key={i}
                seEnciende={hueco === 'L'}
                retardo={hueco === 'L' ? encendidas++ * PASO : 0}
                reducir={reducir}
              />
            ))}
          </View>
        ))}
      </View>
      <Seccion accessibilityRole="text">{titulo}</Seccion>
      <Apoyo color={v6.colores.tinta}>{detalle}</Apoyo>
    </View>
  );
}

function VentanaDeEspera({
  seEnciende,
  retardo,
  reducir,
}: {
  seEnciende: boolean;
  retardo: number;
  /** null: aún no se sabe la preferencia. */
  reducir: boolean | null;
}) {
  const [luz] = useState(() => new Animated.Value(0));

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

  return (
    <View style={estilos.ventana}>
      {seEnciende ? (
        <Animated.View
          style={[StyleSheet.absoluteFill, estilos.luz, { opacity: reducir ? 1 : luz }]}
        />
      ) : null}
    </View>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  caja: { gap: 4, padding: 20, borderRadius: 24, backgroundColor: c.cielo },
  fachada: { gap: 7, alignSelf: 'flex-start', marginBottom: 12, padding: 12, borderRadius: 10, backgroundColor: c.edificio },
  fila: { flexDirection: 'row', gap: 7 },
  ventana: { width: 18, height: 22, overflow: 'hidden', borderRadius: 4, backgroundColor: 'rgba(15,26,23,0.35)' },
  luz: { backgroundColor: c.ambar },
});
