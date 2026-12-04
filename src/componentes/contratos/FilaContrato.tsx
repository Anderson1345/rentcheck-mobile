import { Pressable, StyleSheet, View } from 'react-native';

import type { ContratoResumen } from '../../api/contratos';
import { avanceContrato, esCerrado, estadoDeFila, subtituloDeFila } from '../../contratos/lectura';
import { v2 } from '../../tema';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { formatearFechaCorta } from '../../utilidades/fechas';
import { TextoV2 } from '../v2/TextoV2';

interface Props {
  contrato: ContratoResumen;
  /** Día de hoy en Bogotá (AAAA-MM-DD): da la marca «hoy» de la barra. */
  hoy: string;
  onPress: () => void;
}

/** La mora va en ladrillo; el resto de los estados, en texto sobrio (un color = un significado). */
const colorDelEstado = (alerta: boolean) => (alerta ? v2.colores.ladrilloTexto : v2.colores.textoTer);

/**
 * Fila de contrato v2 (RD3-2), sin tarjeta: la unidad como título, el estado a la derecha, quién la ocupa,
 * una barra fina de avance con la marca de hoy y, abajo, en mono: inicio · canon · fin.
 */
export function FilaContrato({ contrato: c, hoy, onPress }: Props) {
  const estado = estadoDeFila(c);
  const alerta = estado.tono === 'peligro';
  const programado = c.estado === 'PROGRAMADO';
  const cerrado = esCerrado(c);
  const { fraccion } = avanceContrato(c.fecha_inicio, c.fecha_fin, hoy);
  const llena = cerrado ? 1 : programado ? 0 : fraccion;
  return (
    <Pressable
      testID="fila-contrato"
      accessibilityRole="button"
      accessibilityLabel={c.inquilino.nombre}
      accessibilityHint={`${subtituloDeFila(c)}. ${estado.texto}.`}
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, pressed && estilos.presionada]}
    >
      <View style={estilos.encabezado}>
        <View style={estilos.textos}>
          <TextoV2 variante="filaTitulo" numberOfLines={1}>
            {c.unidad.nombre}
          </TextoV2>
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoSec} numberOfLines={1}>
            {c.inquilino.nombre}
          </TextoV2>
        </View>
        <TextoV2 variante="accionFila" color={colorDelEstado(alerta)} testID="estado-fila">
          {estado.texto}
        </TextoV2>
      </View>
      <View
        testID="barra-avance"
        accessible={false}
        style={[estilos.pista, cerrado && estilos.pistaApagada]}
      >
        <View
          style={[
            estilos.relleno,
            { width: `${Math.round(llena * 100)}%` },
            alerta && estilos.rellenoMora,
          ]}
        />
        {!programado && !cerrado ? (
          <View testID="marca-hoy" style={[estilos.marca, { left: `${Math.round(llena * 100)}%` }]} />
        ) : null}
      </View>
      <TextoV2 variante="etiquetaGrupo" color={v2.colores.textoTer} cifras style={estilos.pie}>
        {`${formatearFechaCorta(c.fecha_inicio)} · ${centavosAPesosTexto(c.canon_centavos)} · ${formatearFechaCorta(c.fecha_fin)}`}
      </TextoV2>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    paddingVertical: 14,
    gap: 9,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
    minHeight: v2.medidas.areaTactilMinima,
  },
  presionada: { opacity: 0.7 },
  encabezado: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  pista: {
    height: 6,
    borderRadius: 3,
    backgroundColor: v2.colores.lineaFuerte,
    overflow: 'visible',
  },
  pistaApagada: { opacity: 0.6 },
  relleno: { height: 6, borderRadius: 3, backgroundColor: v2.colores.tinta },
  rellenoMora: { backgroundColor: v2.colores.ladrillo },
  marca: {
    position: 'absolute',
    top: -3,
    width: 2,
    height: 12,
    marginLeft: -1,
    backgroundColor: v2.colores.tinta,
  },
  pie: { fontSize: 11 },
});
