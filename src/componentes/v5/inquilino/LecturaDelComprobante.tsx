// Lo que respondió el lector con IA, en frases y sin marcas de aprobado: la IA solo lee. Muestra lo que
// comparó el servidor (monto, fecha, referencia); nada sobre destinatario ni nota (G-11).
import { Text, View } from 'react-native';

import type { RespuestaLecturaComprobante } from '../../../api/lectorComprobante';
import {
  filasDeLectura,
  NOTA_PRIVACIDAD_IA,
  NOTA_SOLO_LEE,
  PRESENTACION_SEMAFORO,
  TEXTO_SIN_LECTURA,
} from '../../../pagos/lecturaComprobante';
import { estilosInquilino } from './estilos';

export function LecturaDelComprobante({ resultado }: { resultado: RespuestaLecturaComprobante }) {
  return (
    <View testID="tarjeta-lectura-ia" accessibilityLiveRegion="polite" style={estilosInquilino.caja}>
      <Text accessibilityRole="header" style={estilosInquilino.fuerte}>
        {PRESENTACION_SEMAFORO[resultado.semaforo].titulo}
      </Text>
      {resultado.semaforo === 'SIN_LECTURA' ? (
        <Text style={estilosInquilino.nota}>{TEXTO_SIN_LECTURA}</Text>
      ) : (
        filasDeLectura(resultado).map((fila) => (
          <Text key={fila.campo} style={estilosInquilino.nota}>
            {fila.texto}
          </Text>
        ))
      )}
      <Text style={estilosInquilino.nota}>{NOTA_SOLO_LEE}</Text>
      <Text style={estilosInquilino.nota}>{NOTA_PRIVACIDAD_IA}</Text>
    </View>
  );
}
