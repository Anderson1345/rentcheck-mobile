// El último paso: el comprobante salió y queda en revisión. Nunca dice que el mes esté resuelto: eso lo
// decide el arrendador.
import { StyleSheet, Text, View } from 'react-native';

import { Ventana } from '../../v2/Ventana';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { Titular } from '../Titular';
import { estilosInquilino } from './estilos';

interface Props {
  mes: string;
  anio: string;
  nombre: string;
  onVerReporte: () => void;
  onInicio: () => void;
}

export function ComprobanteEnviado({ mes, anio, nombre, onVerReporte, onInicio }: Props) {
  return (
    <View style={estilos.bloque} accessibilityLiveRegion="polite">
      <Ventana estado="revision" tamano="libro" />
      <Ceja>{`${mes} ${anio} · en revisión`}</Ceja>
      <Titular tamano={31}>Comprobante enviado</Titular>
      <Text style={estilosInquilino.parrafo}>
        {`${mes} queda en revisión. Cuando ${nombre} lo apruebe, te llega el recibo aquí. Si lo rechaza, verás el motivo y podrás enviar otro.`}
      </Text>
      <Boton titulo="Ver mi reporte" onPress={onVerReporte} />
      <BotonTexto titulo="Volver al inicio" onPress={onInicio} style={estilos.centrado} />
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: 14 },
  centrado: { alignSelf: 'center' },
});
