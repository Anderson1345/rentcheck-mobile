import * as Linking from 'expo-linking';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { FuentePreparada } from '@/asistente/respuesta';
import { nombreDeFuente } from '@/asistente/textos';
import { Aviso } from '@/componentes/Aviso';
import { fuentes, v5 } from '@/tema';
import { formatearFechaLarga } from '@/utilidades/fechas';

import { Ceja } from '../Ceja';
import { IconoV5 } from '../iconos/IconoV5';

/** De dónde sale lo que se dijo de la ley. Los datos y el enlace son del servidor; solo se abre un https. */
export function FuentesLegales({ fuentes: lista }: { fuentes: readonly FuentePreparada[] }) {
  const [fallo, setFallo] = useState(false);

  function abrir(url: string) {
    setFallo(false);
    Linking.openURL(url).catch(() => setFallo(true));
  }

  return (
    <View testID="fuentes-legales">
      <Ceja>{lista.length === 1 ? 'Fuente legal' : 'Fuentes legales'}</Ceja>
      {lista.map((fuente, i) => (
        <Fuente key={i} fuente={fuente} onAbrir={abrir} />
      ))}
      {fallo ? <Aviso mensaje="No pudimos abrir la norma. Inténtalo de nuevo." /> : null}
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
      <Text style={estilos.nombre}>{nombre}</Text>
      {titulo ? <Text style={estilos.detalle}>{titulo}</Text> : null}
      {verificada ? <Text style={estilos.detalle}>{verificada}</Text> : null}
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
      <IconoV5 nombre="flecha" tamano={18} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    minHeight: v5.medidas.areaTactil,
    paddingVertical: 8,
  },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  nombre: { fontFamily: fuentes.negrita, fontSize: 14, lineHeight: 20, color: v5.colores.tinta },
  detalle: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
});
