// Lo que se envió y está por revisar, con la miniatura del comprobante. La URL firmada solo vive en memoria; si la
// imagen no carga (venció), se pide otra una sola vez.
import type { PagoRespuesta } from '../../../api/pagos';
import { Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { diaYMes } from './formato';

export function LoQueEnviaste({
  pago,
  onRenovar,
  onPress,
}: {
  pago: PagoRespuesta;
  onRenovar: () => Promise<string | null>;
  onPress: () => void;
}) {
  const esImagen = pago.comprobante_tipo === 'IMAGEN' && pago.comprobante_url !== null;
  return (
    <Fila
      testID="lo-que-enviaste"
      titulo="Lo que enviaste"
      detalle={`Lo enviaste el ${diaYMes(pago.creado_en)}`}
      dibujo="recibosolo"
      imagen={
        esImagen ? (
          <Lugar
            testID="miniatura-comprobante"
            uri={pago.comprobante_url}
            dibujo="recibosolo"
            renovar={onRenovar}
          />
        ) : undefined
      }
      onPress={onPress}
    />
  );
}
