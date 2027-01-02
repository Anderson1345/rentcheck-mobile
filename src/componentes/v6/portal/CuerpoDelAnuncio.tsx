// Lo que dice un anuncio: qué es, cuánto se paga, cómo es el lugar y dónde queda. Es la misma pieza para quien busca y para
// quien va a publicarlo («Así lo verán»).
import { StyleSheet, Text, View } from 'react-native';

import type { AnuncioPublico } from '../../../api/portal';
import { dondeQueda, medidasDe, rasgosDe, renglonesDe, sumaTodo, textoLibre, textoRespaldo } from '../../../portal/anuncio';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { hoyBogota } from '../../../utilidades/fechas';
import { Dibujo } from '../Dibujo';
import { Icono } from '../Icono';
import { AvisoV6 } from '../Listas';
import { Grupo } from '../Pantalla';
import { Cuerpo, Monto, Seccion } from '../Textos';
import { useEspacioJusto } from '../useEspacioJusto';

export function CuerpoDelAnuncio({ anuncio }: { anuncio: AnuncioPublico }) {
  return (
    <>
      <CuantoCuesta anuncio={anuncio} />
      {anuncio.sin_deposito === true ? (
        <AvisoV6
          testID="sin-deposito"
          dibujo="balanza"
          titulo="Aquí no te pueden pedir depósito"
          texto="En vivienda la ley no lo permite (Ley 820 de 2003, art. 16)."
        />
      ) : null}
      <ElLugar anuncio={anuncio} />
      <Grupo>
        <Seccion>Dónde queda</Seccion>
        <AvisoV6
          testID="donde-queda"
          dibujo="pin"
          titulo={dondeQueda(anuncio, { conCiudad: true })}
          texto="La dirección te llega al confirmar la visita."
        />
      </Grupo>
    </>
  );
}

/** Qué es, el total que suma el servidor y de dónde sale cada valor (R34). */
function CuantoCuesta({ anuncio }: { anuncio: AnuncioPublico }) {
  const total = centavosAPesosTexto(anuncio.al_mes.total_centavos);
  // Con la ficha a medias, antes de publicar, «con todo» no sería cierto.
  const pagarias = sumaTodo(anuncio) ? 'Pagarías al mes, con todo' : 'Pagarías al mes';
  return (
    <View style={estilos.cuanto}>
      <View style={estilos.titulos}>
        <Text accessibilityRole="header" style={estilos.titulo}>
          {anuncio.titulo}
        </Text>
        <Cuerpo>{`${dondeQueda(anuncio)}. ${textoLibre(anuncio.libre_desde, hoyBogota())}`}</Cuerpo>
      </View>
      <View>
        <View accessible accessibilityLabel={`${pagarias}: ${total}`} style={estilos.total}>
          <Text style={estilos.pagarias}>{pagarias}</Text>
          <Monto testID="total-al-mes">{total}</Monto>
        </View>
        {renglonesDe(anuncio.al_mes, anuncio.arrienda).map((r) => (
          <View
            key={r.clave}
            testID={`renglon-${r.clave}`}
            accessible
            accessibilityLabel={`${r.nombre}: ${r.valor}. ${r.deDonde}`}
            style={estilos.renglon}
          >
            <View style={estilos.nombres}>
              <Text style={estilos.nombre}>{r.nombre}</Text>
              <Text style={estilos.deDonde}>{r.deDonde}</Text>
            </View>
            <Text style={estilos.valor}>{r.valor}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ElLugar({ anuncio }: { anuncio: AnuncioPublico }) {
  const justo = useEspacioJusto();
  const medidas = medidasDe(anuncio);
  const rasgos = rasgosDe(anuncio);
  const respaldo = textoRespaldo(anuncio.respaldo_pedido);
  if (medidas.length === 0 && rasgos.length === 0 && !respaldo && !anuncio.descripcion) return null;
  return (
    <View testID="el-lugar" style={estilos.lugar}>
      <Seccion>El lugar</Seccion>
      {anuncio.descripcion ? <Cuerpo>{anuncio.descripcion}</Cuerpo> : null}
      {medidas.length > 0 ? (
        <View testID="medidas" style={estilos.medidas}>
          {medidas.map((m) => (
            <View key={m.nombre} accessible accessibilityLabel={`${m.nombre}: ${m.valor}`} style={estilos.medida}>
              <Dibujo nombre={m.dibujo} tamano="100%" alto={78} />
              <Text maxFontSizeMultiplier={1.3} style={estilos.cuantoMide}>
                {m.valor}
              </Text>
              {/* «Habitaciones» no se parte en tres columnas. */}
              <Text maxFontSizeMultiplier={1.15} style={estilos.queMide}>
                {m.nombre}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {rasgos.length > 0 ? (
        <View style={estilos.rasgos}>
          {rasgos.map((r) => (
            <View
              key={r.texto}
              accessible
              accessibilityLabel={r.texto}
              style={[estilos.rasgo, { width: justo ? '100%' : '50%' }]}
            >
              <Icono nombre={r.si ? 'visto' : 'cerrar'} color={r.si ? v6.colores.verde : v6.colores.apoyo} />
              <Text style={[estilos.textoRasgo, !r.si && estilos.noTiene]}>{r.texto}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {respaldo ? (
        <Cuerpo>
          <Text style={estilos.fuerte}>Respaldo: </Text>
          {respaldo}
        </Cuerpo>
      ) : null}
    </View>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  cuanto: { gap: 22 },
  titulos: { gap: 4 },
  titulo: { ...tipografiaV6.lugar, color: c.tinta },
  total: { paddingBottom: 12 },
  pagarias: { ...tipografiaV6.bajada, color: c.apoyo },
  renglon: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    paddingVertical: 10,
    borderTopWidth: 1.5,
    borderTopColor: c.separador,
  },
  nombres: { flexShrink: 1, gap: 1 },
  nombre: { ...tipografiaV6.cuerpo, color: c.tinta },
  deDonde: { ...tipografiaV6.apoyo, color: c.apoyo },
  valor: { ...tipografiaV6.fila, fontVariant: ['tabular-nums'], color: c.tinta },
  lugar: { gap: 16 },
  medidas: { flexDirection: 'row', gap: 8 },
  medida: { flex: 1, minWidth: 0, alignItems: 'center' },
  cuantoMide: { ...tipografiaV6.fila, marginTop: 4, textAlign: 'center', color: c.tinta },
  queMide: { ...tipografiaV6.chica, textAlign: 'center', color: c.apoyo },
  rasgos: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  rasgo: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, paddingRight: 8 },
  textoRasgo: { ...tipografiaV6.bajada, flex: 1, fontFamily: tipografiaV6.chica.fontFamily, color: c.tinta },
  noTiene: { color: c.apoyo },
  fuerte: { fontFamily: tipografiaV6.fila.fontFamily },
});
