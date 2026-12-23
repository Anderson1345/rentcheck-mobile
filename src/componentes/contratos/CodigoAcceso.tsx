import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { codigoExpirado } from '../../contratos/lectura';
import { fuentes, v5 } from '../../tema';
import { formatearFechaLarga } from '../../utilidades/fechas';
import { Boton } from '../v5/Boton';
import { TarjetaCodigo } from '../v5/nuevo-contrato/TarjetaCodigo';
import { mensajeDeCodigo } from '../v5/nuevo-contrato/textos';

interface Props {
  acceso: { codigo: string; expira_en: string };
  nombreInquilino: string;
  /** El QR para escanearlo en persona (la pantalla de contrato recién creado no lo lleva). */
  conQr?: boolean;
  /** Junto a la fecha: cuánto dura un código recién creado («7 días»). */
  duracion?: string;
}

/**
 * Código de acceso del inquilino, protagonista de la pantalla: la tarjeta, su vigencia, «Enviar por
 * WhatsApp» (el menú de compartir del sistema), «Copiar código» y el QR (solo el texto RC-XXXX-XXXX, sin
 * enlace). El código no va a logs ni a mensajes de error. Si expiró, lo dice y no ofrece compartirlo.
 */
export function CodigoAcceso({ acceso, nombreInquilino, conQr = true, duracion }: Props) {
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);
  const vence = formatearFechaLarga(acceso.expira_en);

  // Se copia SOLO el texto del código. Si falla, el aviso no repite el código.
  async function copiar() {
    try {
      await Clipboard.setStringAsync(acceso.codigo);
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }

  if (codigoExpirado(acceso.expira_en)) {
    return (
      <View style={estilos.grupo}>
        <Text style={estilos.error}>Este código expiró.</Text>
        <Text style={estilos.texto}>{`Venció el ${vence}`}</Text>
      </View>
    );
  }

  return (
    <View style={estilos.grupo}>
      <TarjetaCodigo codigo={acceso.codigo} />
      <Text style={estilos.texto}>
        {`Sirve hasta el ${vence}${duracion ? ` (${duracion})` : ''}. Con él, ${nombreInquilino} ve su contrato y reporta pagos.`}
      </Text>
      <Boton
        titulo="Enviar por WhatsApp"
        icono="compartir"
        onPress={() =>
          void Share.share({
            message: mensajeDeCodigo(nombreInquilino, acceso.codigo, acceso.expira_en),
          })
        }
      />
      <Boton titulo="Copiar código" icono="copiar" variante="linea" onPress={() => void copiar()} />
      {copia ? (
        <Text
          accessibilityLiveRegion="polite"
          style={copia === 'error' ? estilos.error : estilos.destacado}
        >
          {copia === 'copiado' ? 'Copiado' : 'No pudimos copiar el código.'}
        </Text>
      ) : null}
      {conQr ? (
        <View style={estilos.escanear}>
          <View accessible accessibilityLabel="Código QR del código de acceso" style={estilos.qr}>
            <QRCode value={acceso.codigo} size={112} />
          </View>
          <Text style={[estilos.texto, estilos.notaQr]}>
            Si están juntos, puede escanearlo desde su celular.
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 14 },
  texto: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
  destacado: { fontFamily: fuentes.extranegrita, fontSize: 15, color: v5.colores.tinta },
  error: { fontFamily: fuentes.negrita, fontSize: 15, color: v5.colores.ladrilloTexto },
  escanear: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  // El QR necesita su margen claro para que la cámara lo lea.
  qr: { padding: 10, borderRadius: 12, backgroundColor: v5.colores.papel },
  notaQr: { flex: 1 },
});
