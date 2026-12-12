// El marco del contrato nuevo v5: encabezado fijo (salir, seis ventanitas y la pregunta) y pie fijo.

import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '../../../tema';
import { Ventana } from '../../v2/Ventana';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { IconoV5 } from '../iconos/IconoV5';
import { Titular } from '../Titular';
import { NOMBRES_PASO } from './pasos';

export function BotonSalir({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      testID="salir-contrato"
      accessibilityRole="button"
      accessibilityLabel="Salir del contrato"
      onPress={onPress}
      style={estilos.salir}
    >
      <IconoV5 nombre="rechazar" tamano={20} grosor={2.2} />
    </Pressable>
  );
}

/** Hechas en ámbar, la actual en tinta. Solo se mueve el tramo que cambia (600 ms; nada si se pidió). */
function Progreso({ paso }: { paso: number }) {
  return (
    <View
      testID="progreso"
      accessible
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 1, max: NOMBRES_PASO.length, now: paso + 1 }}
      style={estilos.ventanas}
    >
      {NOMBRES_PASO.map((nombre, indice) => (
        <Ventana
          key={nombre}
          estado={indice < paso ? 'pagado' : 'sinReportar'}
          tamano="encabezado"
          marca={indice < paso}
          animarCambio
          style={indice === paso ? estilos.actual : undefined}
        />
      ))}
    </View>
  );
}

export function Encabezado({
  paso,
  pregunta,
  elegido,
  onSalir,
  arriba,
}: {
  paso: number;
  pregunta: string;
  /** Lo ya elegido, en una línea. */
  elegido: string;
  onSalir: () => void;
  /** Área segura superior. */
  arriba: number;
}) {
  return (
    <View style={[estilos.encabezado, { paddingTop: arriba + 8 }]}>
      <View style={estilos.barra}>
        <BotonSalir onPress={onSalir} />
        <Progreso paso={paso} />
      </View>
      <Ceja
        accessibilityRole="header"
        accessibilityLabel={`Paso ${paso + 1} de ${NOMBRES_PASO.length}, ${NOMBRES_PASO[paso]}`}
      >
        {`Paso ${paso + 1} de ${NOMBRES_PASO.length} · ${NOMBRES_PASO[paso]}`}
      </Ceja>
      <Titular tamano={29}>{pregunta}</Titular>
      {elegido ? (
        <Text testID="resumen-elegido" numberOfLines={2} style={estilos.elegido}>
          {elegido}
        </Text>
      ) : null}
    </View>
  );
}

/** «Atrás» y la acción principal; encima, lo que respondió el servidor. */
export function Pie({
  onAtras,
  atrasDeshabilitado,
  titulo,
  onPrincipal,
  cargando,
  tituloCargando,
  error,
  detalles,
  onVerificar,
  abajo,
}: {
  onAtras?: () => void;
  atrasDeshabilitado?: boolean;
  titulo: string;
  onPrincipal: () => void;
  cargando?: boolean;
  tituloCargando?: string;
  error?: string;
  detalles?: string[];
  onVerificar?: () => void;
  /** Área segura inferior (0 con el teclado abierto). */
  abajo: number;
}) {
  return (
    <View testID="accion-fija" style={[estilos.pie, { paddingBottom: abajo + 12 }]}>
      {error ? (
        <View style={estilos.error} accessibilityLiveRegion="polite">
          <Text style={estilos.textoError}>{error}</Text>
          {detalles?.map((d) => (
            <Text key={d} style={estilos.detalleError}>
              {`• ${d}`}
            </Text>
          ))}
        </View>
      ) : null}
      {onVerificar ? (
        <Boton
          titulo="Verificar si se creó"
          variante="linea"
          deshabilitado={cargando}
          onPress={onVerificar}
        />
      ) : null}
      <View style={estilos.botones}>
        {onAtras ? (
          <BotonTexto
            titulo="Atrás"
            icono="atras"
            deshabilitado={atrasDeshabilitado}
            onPress={onAtras}
            style={estilos.atras}
          />
        ) : null}
        <Boton
          titulo={titulo}
          tituloCargando={tituloCargando}
          cargando={cargando}
          onPress={onPrincipal}
          style={estilos.principal}
        />
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  encabezado: { paddingHorizontal: 20, paddingBottom: 10, gap: 4 },
  barra: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  salir: {
    width: v5.medidas.areaTactil,
    height: v5.medidas.areaTactil,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v5.colores.segmentoFondo,
  },
  ventanas: { flexDirection: 'row', gap: 6, alignItems: 'flex-end' },
  actual: { backgroundColor: v5.colores.tinta },
  elegido: { fontFamily: fuentes.seminegrita, fontSize: 14, color: v5.colores.texto },
  pie: {
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
    backgroundColor: v5.colores.crema,
  },
  error: { gap: 2 },
  textoError: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.ladrilloTexto },
  detalleError: { fontFamily: fuentes.media, fontSize: 13, color: v5.colores.texto },
  botones: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  atras: { alignSelf: 'center' },
  principal: { flex: 1 },
});
