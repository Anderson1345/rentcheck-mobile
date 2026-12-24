import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Inmueble } from '../../../api/inmuebles';
import { claveCachePortada } from '../../../inmuebles/claveImagen';
import { type Senal, subtituloDeInmueble } from '../../../inmuebles/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { Dibujo } from '../Dibujo';
import { Etiqueta } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeInmueble, fondoDeDibujo } from '../lugares';
import { useFotoConRelevo } from '../useFotoConRelevo';

interface Props {
  inmueble: Inmueble;
  senal: Senal | null;
  renovarUri: () => Promise<string | null>;
  onPress: () => void;
}

/** Un inmueble en la lista: con su foto, o en una lámina con el dibujo de lo que es. */
export function TarjetaInmueble({ inmueble, senal, renovarUri, onPress }: Props) {
  const { mostrada, alFallar } = useFotoConRelevo(inmueble.foto_portada_url, renovarUri);
  const dibujo = dibujoDeInmueble(inmueble.unidades);
  const detalle = subtituloDeInmueble(inmueble);
  const etiqueta = senal ? <Etiqueta texto={senal.texto} tono={senal.tono} /> : null;
  const textos = (
    <>
      <Text style={estilos.titulo}>{inmueble.direccion}</Text>
      <Text style={[estilos.detalle, !mostrada && estilos.sobreColor]}>{detalle}</Text>
    </>
  );
  return (
    <Pressable
      testID="fila-inmueble"
      accessibilityRole="button"
      accessibilityLabel={[inmueble.direccion, detalle, senal?.texto].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => pressed && estilos.presionada}
    >
      {mostrada ? (
        <View style={estilos.conFoto}>
          <Lugar
            testID="foto-inmueble"
            tamano="tarjeta"
            uri={mostrada}
            dibujo={dibujo}
            renovar={alFallar}
            claveCache={claveCachePortada(inmueble.id, mostrada)}
          >
            {etiqueta}
          </Lugar>
          <View>{textos}</View>
        </View>
      ) : (
        <View style={[estilos.lamina, { backgroundColor: fondoDeDibujo(dibujo) }]}>
          <View style={estilos.textos}>
            {textos}
            {etiqueta ? <View style={estilos.etiqueta}>{etiqueta}</View> : null}
          </View>
          <Dibujo nombre={dibujo} tamano={118} />
        </View>
      )}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  presionada: { opacity: 0.6 },
  conFoto: { gap: 8 },
  lamina: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 150,
    paddingVertical: 16,
    paddingLeft: 18,
    paddingRight: 10,
    borderRadius: 26,
  },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  etiqueta: { marginTop: 8 },
  titulo: { ...tipografiaV6.seccion, color: v6.colores.tinta },
  detalle: { ...tipografiaV6.bajada, color: v6.colores.apoyo },
  sobreColor: { color: v6.colores.tinta },
});
