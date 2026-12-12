// Comprobante rechazado: el motivo y el mensaje del arrendador, revisar en el banco y enviar otro.
import { Text, View } from 'react-native';

import type { PagoRespuesta } from '../../../api/pagos';
import { textoMotivoRechazo } from '../../../pagos/reglas';
import { Boton } from '../Boton';
import { estilosInquilino } from './estilos';

interface Props {
  pago: PagoRespuesta;
  nombre: string;
  /** Sin él (regla 11) no se ofrece enviar otro. */
  onEnviar?: () => void;
}

export function MotivoRechazo({ pago, nombre, onEnviar }: Props) {
  const { motivo, mensaje } = textoMotivoRechazo(pago.motivo_rechazo, pago.mensaje_rechazo);
  return (
    <>
      {motivo || mensaje ? (
        <View style={estilosInquilino.caja}>
          <Text style={estilosInquilino.nota}>{`Motivo de ${nombre}`}</Text>
          {motivo ? <Text style={estilosInquilino.fuerte}>{motivo}</Text> : null}
          {mensaje ? <Text style={estilosInquilino.parrafo}>{`“${mensaje}”`}</Text> : null}
        </View>
      ) : null}
      <Text style={estilosInquilino.fuerte}>Revisa en tu banco que el dinero salió</Text>
      {onEnviar ? (
        <Boton titulo="Enviar otro comprobante" variante="ambar" onPress={onEnviar} />
      ) : null}
    </>
  );
}
