import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FuentePreparada } from '../../../asistente/respuesta';
import { nombreDeFuente } from '../../../asistente/textos';
import { tipografiaV6, v6 } from '../../../tema';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Apoyo } from '../Textos';
import { ErrorBorrador } from './MarcoBorrador';

/** De dónde sale lo que se dijo de la ley. Los datos y el enlace son del servidor; solo se abre un https. */
export function FuentesLegales({ fuentes: lista }: { fuentes: readonly FuentePreparada[] }) {
  const [fallo, setFallo] = useState(false);

  function abrir(url: string) {
    setFallo(false);
    Linking.openURL(url).catch(() => setFallo(true));
  }

  return (
    <View testID="fuentes-legales">
      <Apoyo>{lista.length === 1 ? 'Lo dice esta norma' : 'Lo dicen estas normas'}</Apoyo>
      {lista.map((fuente, i) => (
        <Fuente key={i} fuente={fuente} onAbrir={abrir} />
      ))}
      {fallo ? <ErrorBorrador mensaje="No pudimos abrir la norma. Inténtalo de nuevo." /> : null}
    </View>
  );
}

function Fuente({ fuente, onAbrir }: { fuente: FuentePreparada; onAbrir: (url: string) => void }) {
  const { titulo, url } = fuente;
  const nombre = nombreDeFuente(fuente);
  const verificada = fuente.fecha_verificacion
    ? `Verificada el ${formatearFechaLarga(fuente.fecha_verificacion)}`
    : null;
  const etiqueta = [nombre, titulo, verificada].filter(Boolean).join('. ');
  const contenido = (
    <View style={estilos.textos}>
      <Text style={[estilos.nombre, url ? estilos.abre : null]}>{nombre}</Text>
      {titulo ? <Apoyo>{titulo}</Apoyo> : null}
      {verificada ? <Apoyo>{verificada}</Apoyo> : null}
    </View>
  );
  if (!url) {
    return (
      <View accessible accessibilityLabel={etiqueta} style={estilos.fila}>
        {contenido}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={etiqueta}
      accessibilityHint="Abre la norma en el navegador"
      onPress={() => onAbrir(url)}
      style={({ pressed }) => [estilos.fila, pressed && estilos.presionada]}
    >
      {contenido}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: v6.medidas.areaTactil,
    paddingVertical: 8,
  },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  abre: { textDecorationLine: 'underline', textDecorationColor: v6.colores.subrayado },
  nombre: { ...tipografiaV6.etiqueta, color: v6.colores.tinta },
});
