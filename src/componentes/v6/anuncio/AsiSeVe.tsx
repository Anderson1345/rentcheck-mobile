// El anuncio tal como lo ve quien busca, con lo que haya hoy en la ficha. Lo que nadie respondió no sale.
import { ScrollView, StyleSheet, View } from 'react-native';

import type { AnuncioPublico } from '../../../api/portal';
import { nombreDeQuienArrienda } from '../../../portal/anuncio';
import { v6 } from '../../../tema';
import { Etiqueta } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { CuerpoDelAnuncio } from '../portal/CuerpoDelAnuncio';
import { Seccion } from '../Textos';

export function AsiSeVe({ anuncio: a, renovar }: { anuncio: AnuncioPublico; renovar: () => void }) {
  return (
    <>
      {a.fotos.length > 0 ? (
        <ScrollView
          testID="fotos-del-anuncio"
          horizontal
          showsHorizontalScrollIndicator={false}
          style={estilos.fotos}
          contentContainerStyle={estilos.tira}
        >
          {a.fotos.map((foto, i) => (
            <View
              key={i}
              accessible
              accessibilityRole="image"
              accessibilityLabel={foto.espacio ? `Foto de ${foto.espacio}` : `Foto ${i + 1} de ${a.fotos.length}`}
              style={estilos.foto}
            >
              <Lugar
                tamano="tarjeta"
                uri={foto.miniatura_url ?? foto.url}
                dibujo={dibujoDeUnidad(a.tipo)}
                renovar={renovar}
              >
                {foto.espacio ? <Etiqueta texto={foto.espacio} /> : null}
              </Lugar>
            </View>
          ))}
        </ScrollView>
      ) : null}
      <CuerpoDelAnuncio anuncio={a} />
      {nombreDeQuienArrienda(a.arrienda) ? <Seccion>{`Lo arrienda ${a.arrienda}`}</Seccion> : null}
    </>
  );
}

const estilos = StyleSheet.create({
  fotos: { marginHorizontal: -v6.medidas.margen, flexGrow: 0 },
  tira: { gap: 10, paddingHorizontal: v6.medidas.margen },
  foto: { width: 270 },
});
