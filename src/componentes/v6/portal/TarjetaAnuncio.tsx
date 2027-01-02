import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { AnuncioPublico } from '../../../api/portal';
import { dondeQueda, letreroDe, resumenDelLugar } from '../../../portal/anuncio';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Etiqueta } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { Apoyo } from '../Textos';
import { Corazon } from './Corazon';

interface Props {
  anuncio: AnuncioPublico;
  /** «AAAA-MM-DD» en Bogotá. */
  hoy: string;
  onPress: () => void;
  /** Sin él no sale: quien arrienda no guarda. */
  corazon?: { guardado: boolean; onPress: () => void };
  /** Las fotos vencieron: se vuelve a pedir la lista. */
  renovar: () => void;
}

/** Un anuncio en una lista: su foto pequeña, cuánto cuesta al mes con todo y lo que lo distingue. */
export function TarjetaAnuncio({ anuncio, hoy, onPress, corazon, renovar }: Props) {
  const letrero = letreroDe(anuncio, hoy);
  const total = centavosAPesosTexto(anuncio.al_mes.total_centavos);
  const donde = dondeQueda(anuncio);
  const resumen = resumenDelLugar(anuncio, hoy);
  return (
    <View>
      <Pressable
        testID={`anuncio-${anuncio.codigo}`}
        accessibilityRole="button"
        accessibilityLabel={[`${total} al mes, con todo`, anuncio.titulo, donde, resumen, letrero].filter(Boolean).join('. ')}
        onPress={onPress}
        style={({ pressed }) => [estilos.tarjeta, pressed && estilos.presionada]}
      >
        <Lugar
          // Con cada dirección nueva empieza otra vez: la siguiente también vence y se puede renovar.
          key={anuncio.fotos[0]?.miniatura_url}
          testID={`foto-${anuncio.codigo}`}
          uri={anuncio.fotos[0]?.miniatura_url}
          dibujo={dibujoDeUnidad(anuncio.tipo)}
          tamano="tarjeta"
          renovar={renovar}
          style={estilos.foto}
        >
          {letrero ? <Etiqueta texto={letrero} /> : null}
        </Lugar>
        <View style={estilos.textos}>
          <Text style={estilos.total}>
            {total}
            <Text style={estilos.alMes}> al mes, con todo</Text>
          </Text>
          <Text style={estilos.titulo}>{anuncio.titulo}</Text>
          <Apoyo>{donde}</Apoyo>
          <Apoyo>{resumen}</Apoyo>
        </View>
      </Pressable>
      {/* Al lado, no adentro: un botón dentro de otro no lo encuentra el lector de pantalla. */}
      {corazon ? (
        <Corazon
          testID={`corazon-${anuncio.codigo}`}
          guardado={corazon.guardado}
          onPress={corazon.onPress}
          que={anuncio.titulo}
          style={estilos.corazon}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { gap: 12 },
  presionada: { opacity: 0.7 },
  foto: { height: 'auto', aspectRatio: 3 / 2 },
  corazon: { position: 'absolute', top: 12, right: 12 },
  textos: { gap: 2 },
  total: { ...tipografiaV6.pendiente, color: v6.colores.tinta },
  alMes: { ...tipografiaV6.bajada, letterSpacing: 0 },
  titulo: { ...tipografiaV6.fila, color: v6.colores.tinta },
});
