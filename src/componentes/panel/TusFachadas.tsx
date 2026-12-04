import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { OcupacionPanel } from '../../api/panel';
import {
  agruparPorInmueble,
  descripcionDeInmueble,
  plural,
  textoOcupadasDe,
  ventanaDeUnidad,
  type GrupoOcupacion,
} from '../../panel/presentacion';
import { v2 } from '../../tema';
import { AccionTexto } from '../v2/AccionTexto';
import { Casa } from '../v2/Casa';
import { EtiquetaGrupo } from '../v2/EtiquetaGrupo';
import { Fachada } from '../v2/Fachada';
import { TextoV2 } from '../v2/TextoV2';

/** Desde cuántas unidades un inmueble se dibuja como edificio; por debajo, como casa. */
const UNIDADES_DE_EDIFICIO = 3;
/** Ventanas que se dibujan como máximo en un edificio (el resto se cuenta en el texto). */
const VENTANAS_MAXIMAS = 12;

function Inmueble({ grupo, indice }: { grupo: GrupoOcupacion; indice: number }) {
  const router = useRouter();
  const ventanas = grupo.unidades.map((u) => ventanaDeUnidad(u.estado));
  const esEdificio = grupo.unidades.length >= UNIDADES_DE_EDIFICIO;
  const descripcion = descripcionDeInmueble(grupo.direccion, grupo.unidades);
  const columnas = ventanas.length > 6 ? 3 : 2;
  const visibles = ventanas.slice(0, VENTANAS_MAXIMAS);
  const filas = Math.ceil(visibles.length / columnas);
  // 18 px de ventana + 9 de separación entre filas + 12 de relleno arriba y abajo.
  const alto = Math.max(64, 24 + filas * 18 + (filas - 1) * 9);
  return (
    <Pressable
      testID="fachada-inmueble"
      accessibilityRole="button"
      accessibilityLabel={descripcion}
      onPress={() =>
        router.push({ pathname: '/inmueble/[id]', params: { id: grupo.inmuebleId } })
      }
      style={estilos.inmueble}
    >
      {esEdificio ? (
        <Fachada
          ancho={columnas === 3 ? 104 : 84}
          alto={alto}
          columnas={columnas}
          ventanas={visibles}
          retardoInicial={100 + indice * 400}
        />
      ) : (
        <Casa ancho={70} alto={64} ventanas={visibles} retardoInicial={100 + indice * 400} />
      )}
      <View style={estilos.textos}>
        <TextoV2 variante="accionFila" numberOfLines={2}>
          {grupo.direccion}
        </TextoV2>
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} style={estilos.cuantas}>
          {`${grupo.unidades.length} ${plural(grupo.unidades.length, 'unidad', 'unidades')}`}
        </TextoV2>
      </View>
    </Pressable>
  );
}

/**
 * «Tus fachadas · 7 de 8 ocupadas»: un edificio (3 unidades o más) o una casa por inmueble, con una
 * ventana por unidad: encendida en ámbar si está al día, de brasa si está en mora y apagada si está libre
 * o programada. Todo sale de la ocupación del servidor. Cada una abre su inmueble; «Todas →» abre la pestaña
 * Inmuebles.
 */
export function TusFachadas({ ocupacion }: { ocupacion: OcupacionPanel }) {
  const router = useRouter();
  const grupos = agruparPorInmueble(ocupacion.unidades_detalle);
  return (
    <View testID="ocupacion" style={estilos.seccion}>
      <View style={estilos.titulo}>
        <EtiquetaGrupo style={estilos.etiqueta}>
          {ocupacion.unidades === 0 ? 'Tus fachadas' : `Tus fachadas · ${textoOcupadasDe(ocupacion)}`}
        </EtiquetaGrupo>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel="Ver todos los inmuebles"
          onPress={() => router.push('/inmuebles')}
          hitSlop={8}
          style={estilos.todas}
        >
          <TextoV2 variante="accionFila">Todas →</TextoV2>
        </Pressable>
      </View>
      {grupos.length === 0 ? (
        <View>
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
            Aún no tienes unidades
          </TextoV2>
          <AccionTexto
            titulo="Agregar un inmueble"
            onPress={() => router.push('/inmueble/nuevo')}
          />
        </View>
      ) : (
        <View style={estilos.inmuebles}>
          {grupos.map((grupo, indice) => (
            <Inmueble key={grupo.inmuebleId} grupo={grupo} indice={indice} />
          ))}
        </View>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  seccion: { marginTop: 20 },
  titulo: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 },
  etiqueta: { flex: 1 },
  todas: { minHeight: v2.medidas.areaTactilMinima, justifyContent: 'center' },
  inmuebles: { flexDirection: 'row', flexWrap: 'wrap', gap: 16, marginTop: 4, alignItems: 'flex-end' },
  inmueble: { flexDirection: 'row', alignItems: 'flex-end', gap: 10, maxWidth: '100%' },
  textos: { flexShrink: 1, maxWidth: 120 },
  cuantas: { fontSize: 12 },
});
