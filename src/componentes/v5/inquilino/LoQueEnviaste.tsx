// En revisión: la miniatura de lo que se envió, con su monto y cuándo. La URL firmada solo vive en
// memoria; si falla, se pide la lista una vez más.
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { PagoRespuesta } from '../../../api/pagos';
import { v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { formatearFechaCorta } from '../../../utilidades/fechas';
import { Cifra } from '../Cifra';
import { IconoV5 } from '../iconos/IconoV5';
import { estilosInquilino } from './estilos';

export function LoQueEnviaste({
  pago,
  onRenovar,
}: {
  pago: PagoRespuesta;
  onRenovar: () => void;
}) {
  const reintentada = useRef(false);
  const [fallo, setFallo] = useState<string | null>(null);
  const url = pago.comprobante_url;
  const esImagen = pago.comprobante_tipo === 'IMAGEN' && url !== null && fallo !== url;

  function alFallar() {
    setFallo(url);
    if (!reintentada.current) {
      reintentada.current = true;
      onRenovar();
    }
  }

  return (
    <View style={[estilosInquilino.caja, estilos.fila]}>
      {esImagen ? (
        <Image
          source={{ uri: url }}
          contentFit="cover"
          cachePolicy="memory"
          accessible
          accessibilityLabel="Comprobante que enviaste"
          onError={alFallar}
          style={estilos.miniatura}
        />
      ) : (
        <View style={[estilos.miniatura, estilos.sinImagen]}>
          <IconoV5 nombre="documento" tamano={28} />
        </View>
      )}
      <View style={estilos.textos}>
        <Text style={estilosInquilino.nota}>Lo que enviaste</Text>
        <Cifra tamano={18} fuerte>
          {centavosAPesosTexto(pago.monto_centavos)}
        </Cifra>
        <Text style={estilosInquilino.nota}>{`Enviado el ${formatearFechaCorta(pago.creado_en)}`}</Text>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  miniatura: { width: 68, height: 92, borderRadius: 12, backgroundColor: v5.colores.papel },
  sinImagen: { alignItems: 'center', justifyContent: 'center' },
  textos: { flex: 1, minWidth: 0, gap: 4 },
});
