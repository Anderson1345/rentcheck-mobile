import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { UNIDADES_DE_EDIFICIO, descripcionDeFachada, ventanaDeEstado, type UnidadConEstado } from '../../inmuebles/presentacion';
import { v2 } from '../../tema';
import { Casa } from '../v2/Casa';
import { Fachada } from '../v2/Fachada';

/** Ancho y alto de la miniatura de la lista (maqueta Inmuebles: 76 × 96). */
const ANCHO = 76;
const ALTO = 96;
/** Ventanas que se dibujan como máximo en la miniatura (el resto se cuenta en el texto). */
const VENTANAS_MAXIMAS = 12;

/**
 * La miniatura de un inmueble en la lista: un edificio de ladrillo (3 unidades o más) o una casa, con una
 * ventana por unidad según su estado en el Panel (ámbar al día, brasa en mora, apagada libre o sin dato).
 * Sin unidades, un recuadro punteado con «+». La ilustración reemplaza a la foto de portada, que se sigue
 * viendo y cambiando en el detalle.
 */
export function FachadaInmueble({
  direccion,
  unidades,
  retardoInicial = 100,
}: {
  direccion: string;
  unidades: readonly UnidadConEstado[];
  retardoInicial?: number;
}) {
  if (unidades.length === 0) {
    return (
      <View testID="fachada-vacia" style={[estilos.marco, estilos.vacia]}>
        <Svg width={30} height={30} viewBox="0 0 30 30" fill="none" accessibilityElementsHidden>
          <Path d="M15 7v16M7 15h16" stroke="#8E968F" strokeWidth={2.4} strokeLinecap="round" />
        </Svg>
      </View>
    );
  }
  const ventanas = unidades.slice(0, VENTANAS_MAXIMAS).map((u) => ventanaDeEstado(u.estado));
  const esEdificio = unidades.length >= UNIDADES_DE_EDIFICIO;
  const columnas = ventanas.length > 6 ? 3 : 2;
  const filas = Math.ceil(ventanas.length / columnas);
  // 15 px de ventana, 9 de separación entre filas y 12 de relleno arriba y abajo.
  const alto = Math.max(ALTO - 3, 24 + filas * 15 + (filas - 1) * 9);
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={descripcionDeFachada(direccion, unidades)}
      style={[estilos.marco, estilos.base, { height: Math.max(ALTO, alto + 3) }]}
    >
      {esEdificio ? (
        <Fachada
          ancho={ANCHO}
          alto={alto}
          columnas={columnas}
          ventanas={ventanas}
          tamanoVentana={{ ancho: 12, alto: 15 }}
          separacion={[6, 9]}
          relleno={[14, 12]}
          radio={8}
          retardoInicial={retardoInicial}
        />
      ) : (
        <Casa
          ancho={ANCHO - 14}
          alto={58}
          ventanas={ventanas}
          tamanoVentana={{ ancho: 12, alto: 15 }}
          retardoInicial={retardoInicial}
        />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: { width: ANCHO, height: ALTO, flexShrink: 0 },
  base: {
    alignItems: 'center',
    justifyContent: 'flex-end',
    borderBottomWidth: 3,
    borderBottomColor: v2.colores.tinta,
  },
  vacia: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    borderWidth: v2.medidas.lineaGruesa,
    borderStyle: 'dashed',
    borderColor: '#8E968F',
    borderBottomWidth: 3,
    borderBottomColor: v2.colores.tinta,
  },
});
