import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import QRCode from 'react-native-qrcode-svg';

import { codigoExpirado } from '../../contratos/lectura';
import { fuentes, v6 } from '../../tema';
import { formatearFechaLarga } from '../../utilidades/fechas';
import { mensajeDeCodigo, primerNombre } from '../v5/nuevo-contrato/textos';
import { BotonDoble } from '../v6/Acciones';
import { Boton } from '../v6/Boton';
import { AvisoV6 } from '../v6/Listas';
import { Grupo } from '../v6/Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../v6/Textos';

interface Acceso {
  codigo: string;
  expira_en: string;
}

/** «Enviar por WhatsApp»: el menú de compartir del sistema, con el mensaje y el código. */
export function EnviarCodigo({
  acceso,
  nombreInquilino,
}: {
  acceso: Acceso;
  nombreInquilino: string;
}) {
  return (
    <Boton
      titulo="Enviar por WhatsApp"
      icono="compartir"
      onPress={() =>
        void Share.share({
          message: mensajeDeCodigo(nombreInquilino, acceso.codigo, acceso.expira_en),
        })
      }
    />
  );
}

interface Props {
  acceso: Acceso;
  nombreInquilino: string;
  /** El QR para escanearlo en persona (la pantalla de contrato recién creado no lo lleva). */
  conQr?: boolean;
  /** Junto a la fecha: cuánto dura un código recién creado («7 días»). */
  duracion?: string;
  /** Crear otro: el anterior deja de servir. Va al lado de «Copiar». */
  onNuevo?: () => void;
  creando?: boolean;
  /** Falso cuando «Enviar por WhatsApp» ya está en el pie de la pantalla. */
  conEnviar?: boolean;
}

/**
 * El código con que entra el inquilino: grande, hasta cuándo sirve, copiar y el QR (solo el texto RC-XXXX-XXXX,
 * sin enlace). El código no va a logs ni a mensajes de error. Si expiró, lo dice y no ofrece compartirlo.
 */
export function CodigoAcceso({
  acceso,
  nombreInquilino,
  conQr = true,
  duracion,
  onNuevo,
  creando = false,
  conEnviar = true,
}: Props) {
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
      <Grupo>
        <Seccion color={v6.colores.rojo}>Este código expiró.</Seccion>
        <Cuerpo>{`Venció el ${vence}`}</Cuerpo>
      </Grupo>
    );
  }

  const copiarYa = {
    titulo: 'Copiar',
    icono: 'copiar',
    accessibilityLabel: 'Copiar código',
    onPress: () => void copiar(),
  } as const;
  return (
    <Grupo>
      <View testID="tarjeta-codigo" style={estilos.tarjeta}>
        <Text
          selectable
          adjustsFontSizeToFit
          numberOfLines={1}
          minimumFontScale={0.6}
          style={estilos.codigo}
        >
          {acceso.codigo}
        </Text>
        {conQr ? (
          <>
            <View accessible accessibilityLabel="Código QR del código de acceso" style={estilos.qr}>
              <QRCode value={acceso.codigo} size={132} />
            </View>
            <Apoyo color={v6.colores.tinta} style={estilos.centrado}>
              Si están juntos, puede escanearlo.
            </Apoyo>
          </>
        ) : null}
      </View>
      <AvisoV6
        dibujo="reloj"
        titulo={`Sirve hasta el ${vence}${duracion ? ` (${duracion})` : ''}`}
        texto={`Es personal: compártelo solo con ${primerNombre(nombreInquilino)}.`}
      />
      {onNuevo ? (
        <BotonDoble
          mitades={[
            copiarYa,
            {
              titulo: creando ? 'Creando…' : 'Nuevo',
              icono: 'mas',
              accessibilityLabel: 'Crear un código nuevo',
              deshabilitado: creando,
              onPress: onNuevo,
            },
          ]}
        />
      ) : (
        <Boton
          variante="secundario"
          titulo="Copiar código"
          icono="copiar"
          onPress={copiarYa.onPress}
        />
      )}
      {copia ? (
        <Cuerpo
          accessibilityLiveRegion="polite"
          color={copia === 'error' ? v6.colores.rojo : v6.colores.tinta}
        >
          {copia === 'copiado' ? 'Copiado' : 'No pudimos copiar el código.'}
        </Cuerpo>
      ) : null}
      {conEnviar ? <EnviarCodigo acceso={acceso} nombreInquilino={nombreInquilino} /> : null}
    </Grupo>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    alignItems: 'center',
    gap: 14,
    padding: 20,
    borderRadius: 22,
    backgroundColor: v6.colores.relleno,
  },
  codigo: {
    fontFamily: fuentes.extranegrita,
    fontSize: 36,
    lineHeight: 44,
    letterSpacing: 1,
    color: v6.colores.tinta,
  },
  // El QR necesita su margen claro para que la cámara lo lea.
  qr: { padding: 14, borderRadius: 14, backgroundColor: v6.colores.fondo },
  centrado: { textAlign: 'center' },
});
