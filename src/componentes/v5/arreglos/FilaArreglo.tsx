import { Image } from 'expo-image';
import { View } from 'react-native';
import { Icono } from '@/componentes/iconos/Icono';

import type { SolicitudInquilino } from '@/api/mantenimiento';
import { textoHace } from '@/inquilino/miPanel';
import { FilaCola } from '../FilaCola';
import { distintivoArreglo, estadoArreglo } from './textos';

export function FilaArreglo({ solicitud, numero, contexto, onPress }: {
  solicitud: SolicitudInquilino;
  numero: number;
  contexto: string;
  onPress: () => void;
}) {
  const estado = `${estadoArreglo[solicitud.estado]} · ${textoHace(solicitud.creado_en)}`;
  const { descripcion, adjunto_tipo: tipo, adjunto_url: uri } = solicitud;
  const titulo = descripcion.length > 55 ? `${descripcion.slice(0, 54).trimEnd()}…` : descripcion;
  const distintivo = distintivoArreglo(solicitud.urgencia);
  return (
    <FilaCola
      numero={numero}
      titulo={titulo}
      subtitulo={`${contexto}\n${estado}`}
      distintivo={distintivo}
      icono={tipo !== 'IMAGEN' && uri && tipo !== 'VIDEO' ? 'documento' : undefined}
      objeto={tipo === 'VIDEO' ? (
        <View accessible accessibilityLabel="Tiene video"><Icono nombre="video" /></View>
      ) : tipo === 'IMAGEN' && uri ? (
        <Image testID="miniatura-solicitud" source={{ uri }} cachePolicy="memory" contentFit="cover"
          style={{ width: 56, height: 56, borderRadius: 14 }} />
      ) : undefined}
      accessibilityLabel={[descripcion, contexto, estado, distintivo].filter(Boolean).join(', ')}
      onPress={onPress}
    />
  );
}
