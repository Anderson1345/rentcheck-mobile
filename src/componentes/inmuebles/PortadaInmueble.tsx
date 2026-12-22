import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { claveCachePortada } from '../../inmuebles/claveImagen';
import { fuentes, v5 } from '../../tema';
import { Icono, type NombreIcono } from '../iconos/Icono';
import { ImagenAmpliable } from '../VisorImagen';

/** miniatura 56 dp; cuadro: el ancho de su celda, cuadrado (inventario); grande 200 dp de alto. */
export type VariantePortada = 'miniatura' | 'cuadro' | 'grande';

interface Props {
  /** URL firmada de la portada (expira en 1 hora), una imagen local de vista previa o null. */
  url: string | null;
  variante: VariantePortada;
  /** Inmueble de la foto: con él la imagen usa una clave de caché estable (ver claveImagen). */
  inmuebleId?: string;
  /** Documentos sensibles (cédula): 'memory' no guarda la imagen en disco. Por defecto memory-disk. */
  cachePolicy?: 'memory' | 'memory-disk';
  /** Icono del marcador sin foto. */
  icono?: NombreIcono;
  /** Lo que lee el lector de pantalla; sin él la imagen se trata como decorativa. */
  descripcion?: string;
  /**
   * Se llama una vez por pantalla cuando la imagen no carga (lo habitual: la URL firmada expiró)
   * para que la pantalla vuelva a pedir el inmueble y reciba una URL nueva.
   */
  alFallarUrl?: () => void;
  /** Tocar la foto la abre a pantalla completa con zoom (solo si hay foto y se ve). */
  ampliable?: boolean;
  /** Texto bajo el icono del marcador sin foto ("Sin foto"). */
  textoSinFoto?: string;
}

/** Refrescos automáticos permitidos por portada: uno solo, para no entrar en bucle sin red. */
const REFRESCOS_AUTOMATICOS = 1;

/**
 * Foto de un inmueble, una unidad o el inventario. Sin foto, o si la imagen no carga, se ve el marcador
 * con su icono (nunca un cuadro roto). Cuando llega una URL distinta, se vuelve a intentar con la imagen.
 */
export function PortadaInmueble({
  url,
  variante,
  inmuebleId,
  cachePolicy = 'memory-disk',
  icono = 'inmuebles',
  descripcion,
  alFallarUrl,
  ampliable = false,
  textoSinFoto,
}: Props) {
  const [urlFallida, setUrlFallida] = useState<string | null>(null);
  const refrescos = useRef(0);
  const grande = variante !== 'miniatura';
  const mostrarImagen = url !== null && url !== urlFallida;
  const cacheKey = inmuebleId ? claveCachePortada(inmuebleId, url) : null;

  function alFallarImagen() {
    setUrlFallida(url);
    if (alFallarUrl && refrescos.current < REFRESCOS_AUTOMATICOS) {
      refrescos.current += 1;
      alFallarUrl();
    }
  }

  const marco = (
    <View style={[estilos.base, FORMAS[variante]]}>
      {mostrarImagen ? (
        <Image
          source={cacheKey ? { uri: url, cacheKey } : { uri: url }}
          contentFit="cover"
          cachePolicy={cachePolicy}
          transition={150}
          accessibilityLabel={descripcion}
          accessible={descripcion !== undefined}
          onError={alFallarImagen}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <View testID="portada-marcador" style={estilos.marcador}>
          <Icono
            nombre={icono}
            tamano={grande ? 34 : 22}
            color={v5.colores.textoTer}
            grosor={1.7}
          />
          {textoSinFoto ? <Text style={estilos.textoSinFoto}>{textoSinFoto}</Text> : null}
        </View>
      )}
    </View>
  );

  if (!ampliable || !mostrarImagen || url === null) return marco;
  return (
    <ImagenAmpliable
      uri={url}
      descripcion={descripcion ?? 'foto'}
      cachePolicy={cachePolicy}
      onError={alFallarImagen}
      style={grande ? estilos.anchoCompleto : undefined}
    >
      {marco}
    </ImagenAmpliable>
  );
}

const estilos = StyleSheet.create({
  anchoCompleto: { width: '100%' },
  base: { overflow: 'hidden', backgroundColor: v5.colores.segmentoFondo },
  textoSinFoto: {
    marginTop: 6,
    fontFamily: fuentes.seminegrita,
    fontSize: 14,
    color: v5.colores.texto,
  },
  marcador: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center' },
});

const FORMAS: Record<VariantePortada, StyleProp<ViewStyle>> = {
  miniatura: { width: 56, height: 56, borderRadius: 14, flexShrink: 0 },
  cuadro: { width: '100%', aspectRatio: 1, borderRadius: 14 },
  grande: { width: '100%', height: 200, borderRadius: 18 },
};
