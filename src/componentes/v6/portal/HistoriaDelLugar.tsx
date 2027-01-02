import { useRouter } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import type { AnuncioDetalle } from '../../../api/portal';
import { useHistoriaDelLugar } from '../../../consultas/portal';
import { entradasDelLugar, loQueSeSabe, nombreDeQuienArrienda } from '../../../portal/anuncio';
import { rutaAnuncio } from '../../../portal/rutas';
import { tipografiaV6, v6 } from '../../../tema';
import { Enlace } from '../Acciones';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { Icono } from '../Icono';
import { EntradaDeHistoria } from '../LineaHistoria';
import { Grupo } from '../Pantalla';
import { Apoyo, Seccion } from '../Textos';

const A_LA_VISTA = 2;

/** Dentro del anuncio: lo último del lugar y lo que se sabe de quien arrienda. Se pide aparte y sale de los registros. */
export function HistoriaEnElAnuncio({ anuncio }: { anuncio: AnuncioDetalle }) {
  const router = useRouter();
  const { data, error, isPending, refetch } = useHistoriaDelLugar(anuncio.codigo);
  const entradas = data ? entradasDelLugar(data) : [];
  const sabido = data ? loQueSeSabe(data.quien_arrienda) : [];
  const nombre = nombreDeQuienArrienda(anuncio.arrienda);
  const vistas = entradas.slice(0, A_LA_VISTA);
  return (
    <>
      {data === undefined ? (
        <Grupo>
          <Seccion>Historia del lugar</Seccion>
          {isPending ? (
            <Esqueleto filas={2} />
          ) : (
            <ErrorConReintento que="la historia del lugar" error={error} onReintentar={() => void refetch()} />
          )}
        </Grupo>
      ) : vistas.length > 0 ? (
        <View testID="historia-del-lugar" style={estilos.historia}>
          <View style={estilos.titulos}>
            <Seccion>Historia del lugar</Seccion>
            <Apoyo>Sale de los registros de RentCheck.</Apoyo>
          </View>
          <View>
            {vistas.map(({ clave, ...entrada }, i) => (
              <EntradaDeHistoria key={clave} {...entrada} ultima={i === vistas.length - 1} />
            ))}
            <Enlace
              alInicio
              titulo="Ver toda la historia"
              onPress={() => router.push(rutaAnuncio(anuncio.codigo, 'historia'))}
              style={estilos.conSangria}
            />
          </View>
        </View>
      ) : null}
      {nombre || sabido.length > 0 ? (
        <Grupo testID="quien-arrienda">
          <Seccion>{nombre ? `Lo arrienda ${nombre}` : 'Quien lo arrienda'}</Seccion>
          {sabido.map((texto) => (
            <View key={texto} accessible accessibilityLabel={texto} style={estilos.linea}>
              <Icono nombre="visto" color={v6.colores.verde} />
              <Text style={estilos.texto}>{texto}</Text>
            </View>
          ))}
        </Grupo>
      ) : null}
    </>
  );
}

const estilos = StyleSheet.create({
  historia: { gap: 14 },
  titulos: { gap: 2 },
  // Debajo del texto de cada entrada, no de su figura.
  conSangria: { marginLeft: v6.medidas.imagenFila + 16, marginTop: -14 },
  linea: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  texto: { ...tipografiaV6.bajada, flex: 1, fontFamily: tipografiaV6.chica.fontFamily, color: v6.colores.tinta },
});
