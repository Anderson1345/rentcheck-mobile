import { StyleSheet, View } from 'react-native';

import type { AnuncioPropio } from '../../../api/anuncios';
import type { AnuncioPublico } from '../../../api/portal';
import { zonaEnTexto } from '../../../anuncio/textos';
import { sumaTodo } from '../../../portal/anuncio';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { Apoyo, Cuerpo } from '../Textos';

interface Props {
  anuncio: AnuncioPropio;
  previa: AnuncioPublico;
  mensaje: string;
  enlace: string;
  renovar: () => void;
}

/** Cómo llega al chat de otra persona: la foto y los datos salen solos del enlace; el mensaje es el que se escribe. */
export function MensajeParaMandar({ anuncio, previa, mensaje, enlace, renovar }: Props) {
  const total = `${centavosAPesosTexto(previa.al_mes.total_centavos)} al mes${sumaTodo(previa) ? ', con todo' : ''}`;
  return (
    <View testID="mensaje-para-mandar" style={estilos.fondo}>
      <View style={estilos.mensaje}>
        <Lugar tamano="tarjeta" uri={anuncio.foto?.miniatura_url ?? anuncio.foto?.url} dibujo={dibujoDeUnidad(previa.tipo)} renovar={renovar} />
        <View style={estilos.textos}>
          <Cuerpo style={estilos.titulo}>{previa.titulo}</Cuerpo>
          <Apoyo>{`${zonaEnTexto(previa)}. ${total}`}</Apoyo>
          {mensaje.trim() ? <Cuerpo style={estilos.escrito}>{mensaje.trim()}</Cuerpo> : null}
          <Apoyo selectable>{enlace}</Apoyo>
        </View>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  fondo: { padding: 20, paddingLeft: 32, borderRadius: v6.medidas.radioBanda, backgroundColor: v6.colores.menta },
  mensaje: { padding: 8, borderRadius: 24, borderBottomRightRadius: 6, backgroundColor: v6.colores.fondo },
  textos: { paddingHorizontal: 8, paddingTop: 12, paddingBottom: 8, gap: 3 },
  titulo: { fontFamily: tipografiaV6.fila.fontFamily },
  escrito: { marginTop: 8 },
});
