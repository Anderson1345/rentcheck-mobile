// Algo que propuso uno y tiene que responder el otro (R26): quien lo propuso solo ve que falta y puede retirarlo; la otra
// persona, a dónde ir a responder. Nunca se ofrece aceptar lo propio.
import { conMayuscula } from '../../pagos/presentacion';
import { StyleSheet, View } from 'react-native';

import { v6 } from '../../tema';
import { Aviso } from '../Aviso';
import { Enlace } from './Acciones';
import type { NombreDibujo } from './dibujos';
import { AvisoV6 } from './Listas';

interface Props {
  dibujo: NombreDibujo;
  /** Si lo propuso quien mira. */
  mio: boolean;
  /** Primer nombre de la otra persona. */
  otra: string;
  /** «Pagar $90.000 del arreglo». */
  que: string;
  /** Solo si le toca a quien mira. Sin él, la respuesta está en esa misma pantalla. */
  onResponder?: () => void;
  /** Solo si es de quien mira. */
  onRetirar?: () => void;
  retirando?: boolean;
  error?: string | null;
  testID?: string;
}

export function EsperaRespuesta({
  dibujo,
  mio,
  otra,
  que,
  onResponder,
  onRetirar,
  retirando = false,
  error,
  testID = 'espera-respuesta',
}: Props) {
  return (
    <View testID={testID} style={estilos.franja}>
      <AvisoV6
        dibujo={dibujo}
        titulo={mio ? `Falta que ${otra} responda` : `${conMayuscula(otra)} espera tu respuesta`}
        texto={que}
      >
        {error ? <Aviso mensaje={error} /> : null}
        {mio && onRetirar ? (
          <Enlace
            testID={`${testID}-retirar`}
            alInicio
            titulo={retirando ? 'Retirando…' : 'Retirar'}
            accessibilityLabel={`Retirar: ${que}`}
            deshabilitado={retirando}
            onPress={onRetirar}
          />
        ) : null}
        {!mio && onResponder ? (
          <Enlace testID={`${testID}-responder`} alInicio titulo="Responder" onPress={onResponder} />
        ) : null}
      </AvisoV6>
    </View>
  );
}

const estilos = StyleSheet.create({
  franja: {
    marginHorizontal: -v6.medidas.margen,
    paddingHorizontal: v6.medidas.margen,
    paddingVertical: 8,
    backgroundColor: v6.colores.azulSuave,
  },
});
