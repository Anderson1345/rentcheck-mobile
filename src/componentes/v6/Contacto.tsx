import { useState } from 'react';
import { Linking, View } from 'react-native';

import { numeroWhatsApp } from '../../cobro/whatsapp';
import { v6 } from '../../tema';
import { BotonDoble, type MitadDoble } from './Acciones';
import { Boton, type IconoDeBoton } from './Boton';
import { Apoyo } from './Textos';

interface Props {
  nombre: string;
  telefono: string | null | undefined;
  /** Si debe, escribirle pasa por Cobrar (horario y una vez al día); si no, se abre WhatsApp sin mensaje. */
  onEscribir?: () => void;
}

/** Llamar / Escribir. Solo abre el teléfono o WhatsApp: nunca dice que se envió algo. Sin número, no se ve. */
export function Contacto({ nombre, telefono, onEscribir }: Props) {
  const [error, setError] = useState(false);
  const limpio = telefono?.trim().replace(/[\s().-]/g, '') ?? '';
  const puedeLlamar = /^\+?\d{7,15}$/.test(limpio);
  const whatsapp = numeroWhatsApp(telefono);
  if (!puedeLlamar && !whatsapp) return null;

  const abrir = (url: string) => {
    setError(false);
    void Linking.openURL(url).catch(() => setError(true));
  };
  const llamar: MitadDoble & { icono: IconoDeBoton } = {
    titulo: 'Llamar',
    icono: 'telefono',
    accessibilityLabel: `Llamar a ${nombre}`,
    onPress: () => abrir(`tel:${limpio}`),
  };
  const escribir: MitadDoble & { icono: IconoDeBoton } = {
    titulo: 'Escribir',
    icono: 'whatsapp',
    accessibilityLabel: `Escribir a ${nombre} por WhatsApp`,
    onPress: onEscribir ?? (() => abrir(`https://wa.me/${whatsapp}`)),
  };
  const unica = puedeLlamar ? llamar : escribir;
  return (
    <View style={{ gap: 8 }}>
      {puedeLlamar && whatsapp ? (
        <BotonDoble mitades={[llamar, escribir]} />
      ) : (
        <Boton
          variante="secundario"
          titulo={unica.titulo}
          icono={unica.icono}
          accessibilityLabel={unica.accessibilityLabel}
          onPress={unica.onPress}
        />
      )}
      {error ? (
        <Apoyo accessibilityLiveRegion="polite" color={v6.colores.rojo}>
          No se pudo abrir el contacto.
        </Apoyo>
      ) : null}
    </View>
  );
}
