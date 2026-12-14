// En revisión: cuándo se envió y por cuánto, la miniatura y «Ver lo que envié». La URL firmada caduca y es
// sensible: antes de abrir se vuelve a pedir la lista y se usa la nueva; solo vive en memoria y ningún
// error la repite (las mismas reglas del visor de comprobantes).
import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { PagoRespuesta } from '../../../api/pagos';
import { compartirComprobante } from '../../../pagos/comprobante';
import { v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { VisorImagen } from '../../VisorImagen';
import { BotonTexto } from '../BotonTexto';
import { Cifra } from '../Cifra';
import { estilosInquilino } from './estilos';
import { diaYMes } from './formato';

interface Props {
  pago: PagoRespuesta;
  /** Primer nombre del arrendador, o «Tu arrendador». */
  nombre: string;
  /** Vuelve a pedir mis pagos y entrega este, con la URL nueva. */
  obtenerFresco: () => Promise<PagoRespuesta | undefined>;
}

export function LoEnviadoEnRevision({ pago, nombre, obtenerFresco }: Props) {
  const [url, setUrl] = useState<string | null>(null);
  const [ampliada, setAmpliada] = useState(false);
  const [abriendo, setAbriendo] = useState(false);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const enCurso = useRef(false);
  const reintentada = useRef(false);
  const miniatura = url ?? pago.comprobante_url;

  /** La miniatura no cargó (URL vencida): se pide otra una sola vez. */
  async function renovarMiniatura() {
    if (reintentada.current) return;
    reintentada.current = true;
    try {
      const fresco = await obtenerFresco();
      if (fresco?.comprobante_url) setUrl(fresco.comprobante_url);
    } catch {
      // Sin miniatura nueva: queda el botón para verlo.
    }
  }

  async function ver() {
    if (enCurso.current) return;
    enCurso.current = true;
    setAbriendo(true);
    setMensaje(null);
    try {
      const fresco = await obtenerFresco();
      if (!fresco?.comprobante_url) {
        setMensaje('Comprobante no disponible');
      } else if (fresco.comprobante_tipo === 'IMAGEN') {
        setUrl(fresco.comprobante_url);
        setAmpliada(true);
      } else {
        await compartirComprobante(pago.id, fresco.comprobante_url, fresco.comprobante_tipo);
      }
    } catch {
      setMensaje('No pudimos abrir el comprobante. Inténtalo de nuevo.');
    } finally {
      enCurso.current = false;
      setAbriendo(false);
    }
  }

  return (
    <View style={estilos.fila}>
      {pago.comprobante_tipo === 'IMAGEN' && miniatura ? (
        <Image
          source={{ uri: miniatura }}
          contentFit="cover"
          cachePolicy="memory"
          accessible
          accessibilityLabel="Comprobante que enviaste"
          onError={() => void renovarMiniatura()}
          style={estilos.miniatura}
        />
      ) : null}
      <View style={estilos.textos}>
        <Text style={estilosInquilino.parrafo}>
          {`Lo enviaste el ${diaYMes(pago.creado_en)} por `}
          <Cifra tamano={15} fuerte>
            {centavosAPesosTexto(pago.monto_centavos)}
          </Cifra>
          {`. ${nombre} todavía no lo revisa.`}
        </Text>
        {pago.comprobante_url ? (
          <BotonTexto titulo="Ver lo que envié" deshabilitado={abriendo} onPress={() => void ver()} />
        ) : null}
        {mensaje ? (
          <Text accessibilityRole="alert" style={estilosInquilino.alerta}>
            {mensaje}
          </Text>
        ) : null}
      </View>
      <VisorImagen
        visible={ampliada}
        uri={url}
        descripcion="Comprobante que enviaste"
        cachePolicy="memory"
        onCerrar={() => setAmpliada(false)}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', gap: 14 },
  miniatura: {
    width: 68,
    height: 92,
    borderRadius: 12,
    backgroundColor: v5.colores.papel,
    transform: [{ rotate: '-3deg' }],
  },
  textos: { flex: 1, minWidth: 0, gap: 4 },
});
