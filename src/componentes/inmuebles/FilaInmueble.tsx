import { Pressable, StyleSheet, View } from 'react-native';

import type { Inmueble } from '../../api/inmuebles';
import {
  descripcionDeFachada,
  lineaDeEstadoInmueble,
  subtituloDeInmueble,
  type UnidadConEstado,
  ventanaDeEstado,
} from '../../inmuebles/presentacion';
import { v2 } from '../../tema';
import { TextoV2 } from '../v2/TextoV2';
import { Ventana } from '../v2/Ventana';
import { FachadaInmueble } from './FachadaInmueble';

/**
 * Fila de la lista de inmuebles (maqueta Inmuebles): la fachada a la izquierda; a la derecha la dirección,
 * «Ciudad · N unidades», una ventana por unidad y la línea de estado («1 en mora»; en ladrillo solo la
 * mora). Sin unidades, la invitación «Agregar la primera unidad →». Sin tarjeta: una línea fina separa
 * cada fila.
 */
export function FilaInmueble({
  inmueble,
  unidades,
  indice = 0,
  onPress,
}: {
  inmueble: Inmueble;
  unidades: readonly UnidadConEstado[];
  indice?: number;
  onPress: () => void;
}) {
  const linea = lineaDeEstadoInmueble(unidades);
  const vacio = unidades.length === 0;
  return (
    <Pressable
      testID="fila-inmueble"
      accessibilityRole="button"
      accessibilityLabel={`${inmueble.direccion}, ${inmueble.ciudad}`}
      accessibilityHint={vacio ? 'Sin unidades todavía' : descripcionDeFachada(inmueble.direccion, unidades)}
      onPress={onPress}
      style={estilos.fila}
    >
      <FachadaInmueble
        direccion={inmueble.direccion}
        unidades={unidades}
        retardoInicial={100 + indice * 300}
      />
      <View style={estilos.textos}>
        <TextoV2 variante="tituloFila" numberOfLines={2} style={estilos.titulo}>
          {inmueble.direccion}
        </TextoV2>
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
          {vacio ? 'Sin unidades todavía' : subtituloDeInmueble(inmueble)}
        </TextoV2>
        {vacio ? (
          <TextoV2 variante="accionFila" style={estilos.invitacion}>
            Agregar la primera unidad →
          </TextoV2>
        ) : (
          <>
            <View style={estilos.glifos} accessibilityElementsHidden>
              {unidades.map((u) => (
                <Ventana key={u.unidad.id} estado={ventanaDeEstado(u.estado)} tamano="lista" />
              ))}
            </View>
            {linea ? (
              <TextoV2
                variante="accionFila"
                color={linea.alerta ? v2.colores.ladrilloTexto : v2.colores.textoSec}
                style={estilos.linea}
              >
                {linea.texto}
              </TextoV2>
            ) : null}
          </>
        )}
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    gap: 16,
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  textos: { flex: 1, minWidth: 0 },
  titulo: { fontSize: 20, letterSpacing: -0.4 },
  glifos: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 10, alignItems: 'center' },
  linea: { marginTop: 8 },
  invitacion: { marginTop: 12 },
});
