import { StyleSheet, View } from 'react-native';

import { v2 } from '../../../tema';
import { Fachada } from '../Fachada';
import type { VentanaDeFachada } from '../ventanasFachada';

const luz = (retardoMs: number): VentanaDeFachada => ({ estado: 'pagado', retardoMs });
const APAGADA: VentanaDeFachada = 'libre';
const BRASA: VentanaDeFachada = 'mora';

/** Ventanas de los tres edificios de la bienvenida y la pausa de cada una (segundos del diseño → ms). */
const IZQUIERDO = [luz(1900), APAGADA, luz(2300), luz(1500), APAGADA, luz(2700)];
const CENTRAL = [
  luz(200), luz(800), APAGADA,
  luz(1100), luz(500), luz(1400),
  APAGADA, luz(1700), luz(900),
  luz(2100), luz(300), BRASA,
];
const DERECHO = [luz(2500), luz(2000), APAGADA, luz(3000)];

/**
 * La ilustración de la bienvenida: tres edificios de ladrillo (92, 150 y 76 px de ancho) sobre una línea
 * de suelo; sus ventanas se encienden una a una al montar y una queda en brasa. Sin «reducir
 * movimiento» (o con `animar={false}`) aparecen ya encendidas.
 */
export function FachadaBienvenida({ animar = true }: { animar?: boolean }) {
  return (
    <View
      testID="fachada-bienvenida"
      accessible
      accessibilityRole="image"
      accessibilityLabel="Tres edificios con las ventanas encendidas"
      style={estilos.escena}
    >
      <Fachada
        tono="lateral"
        ancho={92}
        alto={190}
        columnas={2}
        ventanas={IZQUIERDO}
        tamanoVentana={{ ancho: 18, alto: 24 }}
        separacion={[10, 12]}
        relleno={[14, 18]}
        radio={10}
        hilada={{ alto: 9, junta: 1 }}
        animar={animar}
        style={{ ...estilos.edificio, left: 0 }}
      />
      <Fachada
        ancho={150}
        alto={300}
        columnas={3}
        ventanas={CENTRAL}
        tamanoVentana={{ ancho: 26, alto: 34 }}
        separacion={[10, 18]}
        relleno={[16, 26]}
        radio={12}
        hilada={{ alto: 11, junta: 2 }}
        animar={animar}
        style={{ ...estilos.edificio, left: 104 }}
      />
      <Fachada
        tono="lateral"
        ancho={76}
        alto={150}
        columnas={2}
        ventanas={DERECHO}
        tamanoVentana={{ ancho: 16, alto: 22 }}
        separacion={[8, 12]}
        relleno={[12, 18]}
        radio={10}
        hilada={{ alto: 9, junta: 1 }}
        animar={animar}
        style={{ ...estilos.edificio, left: 266 }}
      />
      <View style={estilos.suelo} />
    </View>
  );
}

const estilos = StyleSheet.create({
  escena: { height: 330, marginTop: 20 },
  edificio: { position: 'absolute', bottom: 0 },
  suelo: {
    position: 'absolute',
    left: -24,
    right: -24,
    bottom: -2,
    height: 2,
    backgroundColor: v2.acceso.borde,
  },
});
