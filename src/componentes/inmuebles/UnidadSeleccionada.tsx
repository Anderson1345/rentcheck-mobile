import { Pressable, StyleSheet, View } from 'react-native';

import type { ContratoResumen } from '../../api/contratos';
import type { PanelArrendador } from '../../api/panel';
import { ETIQUETA_TIPO_UNIDAD, ETIQUETA_USO, textoCanon, unidadPorCompletar } from '../../inmuebles/etiquetas';
import { TEXTO_ESTADO, type UnidadConEstado } from '../../inmuebles/presentacion';
import { textoDias } from '../../panel/presentacion';
import { v2 } from '../../tema';
import { centavosAPesosTexto } from '../../utilidades/dinero';
import { TextoV2 } from '../v2/TextoV2';

type Moroso = PanelArrendador['morosos'][number];

const COLOR_ESTADO = {
  AL_DIA: v2.colores.ambarTexto,
  EN_MORA: v2.colores.ladrilloTexto,
  PROGRAMADA: v2.colores.textoTer,
  LIBRE: v2.colores.textoTer,
} as const;

/** «58 m² · 2 hab. · 1 baño», solo con los datos que tiene la unidad. */
function textoMedidas(u: UnidadConEstado['unidad']): string | null {
  const partes: string[] = [];
  if (u.metros_cuadrados !== null && u.metros_cuadrados !== undefined) {
    partes.push(`${Number(u.metros_cuadrados)} m²`);
  }
  if (u.numero_habitaciones !== null && u.numero_habitaciones !== undefined) {
    partes.push(`${u.numero_habitaciones} hab.`);
  }
  if (u.numero_banos !== null && u.numero_banos !== undefined) {
    partes.push(u.numero_banos === 1 ? '1 baño' : `${u.numero_banos} baños`);
  }
  return partes.length > 0 ? partes.join(' · ') : null;
}

/**
 * Lo que dice quién ocupa la unidad y cuánto debe, con lo que ya entrega el servidor: el moroso del Panel
 * (nombre, monto y días) o el contrato vivo de la lista (nombre y canon). Sin ninguno, que está libre.
 */
function lineaDeOcupacion(
  u: UnidadConEstado,
  contrato: ContratoResumen | null,
  moroso: Moroso | null,
): string {
  if (u.estado === 'EN_MORA' && moroso) {
    const quien = moroso.inquilino?.nombre ?? 'Sin nombre';
    return `${quien} · debe ${centavosAPesosTexto(moroso.monto_centavos)} · ${textoDias(moroso.dias_mora)}`;
  }
  if (contrato) {
    const programado = contrato.estado === 'PROGRAMADO' ? 'Programado · ' : '';
    return `${programado}${contrato.inquilino.nombre} · ${centavosAPesosTexto(contrato.canon_centavos)}`;
  }
  if (u.estado === 'LIBRE' || u.estado === 'PROGRAMADA') {
    return `Libre · canon sugerido ${textoCanon(u.unidad.canon_base_centavos)}`;
  }
  return '';
}

/**
 * El bloque bajo la fachada con el detalle de la unidad elegida (línea gruesa de tinta arriba): nombre y
 * estado, quién la ocupa, sus datos (tipo, uso, canon base, medidas y «Por completar») y las acciones: ir
 * a su contrato, crear uno si está libre y abrir su detalle para editarla.
 */
export function UnidadSeleccionada({
  unidad: u,
  contrato,
  moroso,
  onVerContrato,
  onCrearContrato,
  onDetalle,
}: {
  unidad: UnidadConEstado;
  contrato: ContratoResumen | null;
  moroso: Moroso | null;
  onVerContrato: (contratoId: string) => void;
  onCrearContrato: () => void;
  onDetalle: () => void;
}) {
  const ocupacion = lineaDeOcupacion(u, contrato, moroso);
  const medidas = textoMedidas(u.unidad);
  const contratoId = moroso?.contrato_id ?? contrato?.id ?? null;
  return (
    <View testID="unidad-seleccionada" style={estilos.bloque}>
      <View style={estilos.cabecera}>
        <TextoV2 variante="tituloFila" accessibilityRole="header" style={estilos.nombre}>
          {u.unidad.nombre}
        </TextoV2>
        {u.estado ? (
          <TextoV2 variante="accionFila" color={COLOR_ESTADO[u.estado]} style={estilos.estado}>
            {TEXTO_ESTADO[u.estado]}
          </TextoV2>
        ) : null}
      </View>
      {ocupacion ? (
        <TextoV2 variante="cuerpoMedio" color={v2.colores.textoSec} cifras style={estilos.linea}>
          {ocupacion}
        </TextoV2>
      ) : null}
      <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} cifras style={estilos.datos}>
        {`${ETIQUETA_TIPO_UNIDAD[u.unidad.tipo]} · ${ETIQUETA_USO[u.unidad.uso_permitido]} · canon base ${textoCanon(u.unidad.canon_base_centavos)}`}
      </TextoV2>
      {medidas ? (
        <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer} cifras>
          {medidas}
        </TextoV2>
      ) : null}
      {unidadPorCompletar(u.unidad) ? (
        <TextoV2 variante="accionFila" color={v2.colores.textoSec} style={estilos.porCompletar}>
          Por completar
        </TextoV2>
      ) : null}
      <View style={estilos.acciones}>
        {contratoId ? (
          <Accion principal titulo="Ver contrato →" onPress={() => onVerContrato(contratoId)} />
        ) : (
          <Accion principal titulo="Crear contrato →" onPress={onCrearContrato} />
        )}
        <Accion titulo="Detalle de la unidad" onPress={onDetalle} />
      </View>
    </View>
  );
}

function Accion({
  titulo,
  onPress,
  principal = false,
}: {
  titulo: string;
  onPress: () => void;
  principal?: boolean;
}) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={estilos.accion}>
      <TextoV2
        variante={principal ? 'accionFila' : 'enlace'}
        color={principal ? v2.colores.tinta : v2.colores.textoTer}
        style={principal ? estilos.textoPrincipal : estilos.textoSecundaria}
      >
        {titulo}
      </TextoV2>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  bloque: {
    marginTop: 16,
    paddingVertical: 14,
    borderTopWidth: v2.medidas.lineaGruesa,
    borderTopColor: v2.colores.tinta,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  cabecera: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 },
  nombre: { fontSize: 22, flexShrink: 1 },
  estado: { fontSize: 13 },
  linea: { marginTop: 4 },
  datos: { marginTop: 4 },
  porCompletar: { marginTop: 4 },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22, marginTop: 12 },
  accion: { minHeight: v2.medidas.areaTactilMinima, justifyContent: 'center' },
  textoPrincipal: { fontSize: 15 },
  textoSecundaria: { fontSize: 15 },
});
