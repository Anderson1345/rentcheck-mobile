import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Inmueble, UnidadInmueble } from '../../../api/inmuebles';
import { claveFotoUnidad } from '../../../consultas/inmuebles';
import { type OcupacionUnidad, textoOcupacion } from '../../../contratos/ocupacion';
import { ETIQUETA_TIPO_UNIDAD } from '../../../inmuebles/etiquetas';
import { fuentes, v5 } from '../../../tema';
import { formatearFechaCorta } from '../../../utilidades/fechas';
import { PortadaInmueble } from '../../inmuebles/PortadaInmueble';
import { Boton } from '../Boton';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';
import { Titular } from '../Titular';
import { estilosPaso, MensajeError, Punto } from '../formulario/Controles';

interface Props {
  unidadId: string | null;
  /** El inmueble con el que se entró va primero. */
  inmuebleId: string | null;
  error?: string;
  inmuebles: Inmueble[];
  ocupacion: Record<string, OcupacionUnidad>;
  onElegirUnidad: (inmueble: Inmueble, unidad: UnidadInmueble) => void;
  onIrAInmuebles: () => void;
  /** Abre el asistente con un ejemplo para editar; sin esto, el enlace no se ofrece. */
  onEscribirEnUnaFrase?: () => void;
}

/** Paso 1: las unidades como respuestas grandes con su foto; aparte, las que ya tienen contrato. */
export function PasoUnidadV5({
  unidadId,
  inmuebleId,
  error,
  inmuebles,
  ocupacion,
  onElegirUnidad,
  onIrAInmuebles,
  onEscribirEnUnaFrase,
}: Props) {
  const ordenados = [
    ...inmuebles.filter((i) => i.id === inmuebleId),
    ...inmuebles.filter((i) => i.id !== inmuebleId),
  ];
  const unidades = ordenados.flatMap((inmueble) =>
    inmueble.unidades.map((unidad) => ({ inmueble, unidad })),
  );
  if (unidades.length === 0) {
    return (
      <View style={estilosPaso.grupo}>
        <Titular nivel="seccion">Aún no tienes unidades para arrendar</Titular>
        <Text style={estilosPaso.detalle}>
          Primero agrega un inmueble con una unidad; después vuelve aquí para crear el contrato.
        </Text>
        <Boton titulo="Ir a Inmuebles" onPress={onIrAInmuebles} />
      </View>
    );
  }

  const grupos = [
    { titulo: 'Libres hoy', filas: unidades.filter((f) => !ocupacion[f.unidad.id]) },
    {
      titulo: 'Con contrato · el nuevo queda programado',
      filas: unidades.filter((f) => ocupacion[f.unidad.id]),
    },
  ].filter((g) => g.filas.length > 0);
  const sugerida = unidadId ? ocupacion[unidadId]?.fechaInicioSugerida : null;

  return (
    <View style={estilosPaso.grupo}>
      {onEscribirEnUnaFrase ? (
        <BotonTexto
          titulo="Escribirlo en una frase"
          icono="flecha"
          iconoAlFinal
          onPress={onEscribirEnUnaFrase}
        />
      ) : null}
      {grupos.map((grupo) => (
        <View key={grupo.titulo} style={estilos.seccion} accessibilityRole="radiogroup">
          <Ceja>{grupo.titulo}</Ceja>
          {grupo.filas.map(({ inmueble, unidad }) => {
            const elegida = unidad.id === unidadId;
            const linea = `${inmueble.direccion} · ${ETIQUETA_TIPO_UNIDAD[unidad.tipo].toLowerCase()}`;
            const info = ocupacion[unidad.id];
            return (
              <View key={unidad.id} testID="unidad-asistente">
                <Pressable
                  accessibilityRole="radio"
                  accessibilityState={{ checked: elegida }}
                  accessibilityLabel={[unidad.nombre, linea, info ? textoOcupacion(info) : null]
                    .filter(Boolean)
                    .join(', ')}
                  onPress={() => onElegirUnidad(inmueble, unidad)}
                  style={[estilos.opcion, elegida && estilos.elegida]}
                >
                  <PortadaInmueble
                    url={unidad.foto_principal_url}
                    variante="miniatura"
                    inmuebleId={claveFotoUnidad(unidad.id)}
                  />
                  <View style={estilos.textos}>
                    <Text style={estilosPaso.titulo}>{unidad.nombre}</Text>
                    <Text style={estilosPaso.detalle}>{linea}</Text>
                    {info ? <Text style={estilos.ocupacion}>{textoOcupacion(info)}</Text> : null}
                  </View>
                  <Punto elegido={elegida} />
                </Pressable>
              </View>
            );
          })}
        </View>
      ))}
      {sugerida ? (
        <Text style={estilos.aviso} accessibilityLiveRegion="polite">
          {`Esta unidad ya tiene un contrato. La fecha de inicio sugerida es el ${formatearFechaCorta(sugerida)}.`}
        </Text>
      ) : null}
      {error ? <MensajeError mensaje={error} /> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  seccion: { gap: 8 },
  opcion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 76,
    padding: 10,
    borderRadius: 18,
    borderWidth: 2.5,
    borderColor: 'transparent',
    backgroundColor: v5.colores.campoFondo,
  },
  elegida: { backgroundColor: v5.colores.resaltado, borderColor: v5.colores.tinta },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  ocupacion: { fontFamily: fuentes.negrita, fontSize: 13, color: v5.colores.tinta },
  aviso: {
    fontFamily: fuentes.seminegrita,
    fontSize: 14,
    lineHeight: 20,
    color: v5.colores.tinta,
    backgroundColor: v5.colores.resaltado,
    borderRadius: 14,
    padding: 12,
  },
});
