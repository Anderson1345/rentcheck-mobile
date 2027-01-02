import { Image } from 'expo-image';
import { useState } from 'react';
import {
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';

import type { AnuncioDetalle, FotoPublica } from '../../../api/portal';
import { v6 } from '../../../tema';
import { Barra, useArriba } from '../Cabeceras';
import { Dibujo } from '../Dibujo';
import { Etiqueta } from '../Listas';
import { dibujoDeUnidad } from '../lugares';
import { useFotoConRelevo } from '../useFotoConRelevo';
import { Corazon } from './Corazon';

interface Props {
  anuncio: AnuncioDetalle;
  onVolver: () => void;
  /** Sin él no sale: quien arrienda no guarda. */
  corazon?: { guardado: boolean; onPress: () => void };
  onVerTodas: () => void;
  renovar: () => void;
}

const ALTO = 290;
const ENTRE_FOTOS = 4;
/** Con varias, la siguiente se asoma: se nota que se pueden deslizar. */
const PARTE_DE_LA_PANTALLA = 0.915;

/** Las fotos de lado a lado, que se deslizan, con «Volver» y el corazón encima. */
export function FotosDelAnuncio({ anuncio, onVolver, corazon, onVerTodas, renovar }: Props) {
  const { width } = useWindowDimensions();
  const arriba = useArriba();
  const { fotos } = anuncio;
  const ancho = fotos.length > 1 ? Math.round(width * PARTE_DE_LA_PANTALLA) : width;
  // Cada foto grande baja cuando está por verse, no todas al abrir.
  const [hasta, setHasta] = useState(1);
  const alDeslizar = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
    const puesto = Math.round(nativeEvent.contentOffset.x / (ancho + ENTRE_FOTOS));
    setHasta((antes) => Math.max(antes, puesto + 1));
  };
  return (
    <View>
      {fotos.length === 0 ? (
        <View style={[estilos.foto, { width, paddingTop: arriba }]}>
          <Dibujo nombre={dibujoDeUnidad(anuncio.tipo)} tamano={190} alto={170} />
        </View>
      ) : (
        <ScrollView
          testID="fotos-que-se-deslizan"
          horizontal
          decelerationRate="fast"
          snapToInterval={ancho + ENTRE_FOTOS}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={32}
          onScroll={alDeslizar}
          contentContainerStyle={estilos.fila}
        >
          {fotos.map((foto, i) => (
            <UnaFoto
              key={`${i}-${foto.url}`}
              foto={foto}
              cual={fotos.length > 1 ? `${i + 1} de ${fotos.length}` : null}
              cargar={i <= hasta}
              // La pequeña de la primera ya bajó en la lista: se ve mientras llega la grande.
              antes={i === 0 ? foto.miniatura_url : null}
              ancho={ancho}
              dibujo={dibujoDeUnidad(anuncio.tipo)}
              onPress={onVerTodas}
              renovar={renovar}
            />
          ))}
        </ScrollView>
      )}
      <View pointerEvents="box-none" style={[estilos.encima, { paddingTop: arriba }]}>
        <Barra
          sobreColor
          onVolver={onVolver}
          derecha={corazon ? <Corazon {...corazon} que={anuncio.titulo} /> : undefined}
        />
      </View>
    </View>
  );
}

function UnaFoto({
  foto,
  cual,
  cargar,
  antes,
  ancho,
  dibujo,
  onPress,
  renovar,
}: {
  foto: FotoPublica;
  /** «2 de 5»; null si es la única. */
  cual: string | null;
  cargar: boolean;
  antes: string | null;
  ancho: number;
  dibujo: ReturnType<typeof dibujoDeUnidad>;
  onPress: () => void;
  renovar: () => void;
}) {
  const { mostrada, alFallar } = useFotoConRelevo(foto.url, renovar);
  const nombre = [foto.espacio, cual].filter(Boolean).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${[cual ? `Foto ${cual}` : 'Foto', foto.espacio].filter(Boolean).join(', ')}. ${cual ? 'Ver todas las fotos' : 'Ver más grande'}`}
      onPress={onPress}
      style={[estilos.foto, { width: ancho }]}
    >
      {mostrada === null ? (
        <Dibujo nombre={dibujo} tamano={190} alto={170} />
      ) : cargar ? (
        <Image
          testID="foto-del-anuncio"
          placeholder={antes ? { uri: antes } : undefined}
          placeholderContentFit="cover"
          source={{ uri: mostrada }}
          contentFit="cover"
          cachePolicy="memory"
          accessible={false}
          onError={alFallar}
          style={StyleSheet.absoluteFill}
        />
      ) : null}
      {nombre ? (
        <View style={estilos.letrero}>
          <Etiqueta texto={nombre} />
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: { gap: ENTRE_FOTOS },
  foto: { height: ALTO, alignItems: 'center', justifyContent: 'center', backgroundColor: v6.colores.gris },
  letrero: { position: 'absolute', left: v6.medidas.margen, bottom: 14 },
  encima: { position: 'absolute', top: 0, left: 0, right: 0, paddingHorizontal: v6.medidas.margen },
});
