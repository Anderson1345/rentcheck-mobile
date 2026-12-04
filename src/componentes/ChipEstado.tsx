import { StyleSheet, View } from 'react-native';

import { colores, conAlfa, fuentes, type TonoEstado, v2 } from '../tema';
import {
  type DefinicionEstado,
  type EstadoContrato,
  type EstadoDatos,
  type EstadoMantenimiento,
  type EstadoPago,
  type EstadoPagoContrato,
  type EstadoPeriodo,
  type EstadoUnidad,
  type EstadoVinculo,
  etiquetaVenceEn,
  type FormaSenal,
  MAPAS_ESTADO,
  type Urgencia,
  URGENCIAS,
} from './estados';
import { Texto } from './Texto';
import { TextoV2 } from './v2/TextoV2';

type Fondo = 'claro' | 'tinta';

export type PropsChipEstado = { sobre?: Fondo } & (
  | { tipo: 'pago'; estado: EstadoPago }
  | { tipo: 'periodo'; estado: EstadoPeriodo }
  | { tipo: 'pagoContrato'; estado: EstadoPagoContrato }
  | { tipo: 'contrato'; estado: EstadoContrato }
  | { tipo: 'vinculo'; estado: EstadoVinculo }
  | { tipo: 'unidad'; estado: EstadoUnidad }
  | { tipo: 'datos'; estado: EstadoDatos }
  | { tipo: 'mantenimiento'; estado: EstadoMantenimiento }
  | { tipo: 'urgencia'; estado: Urgencia }
  | { tipo: 'venceEn'; dias: number }
);

/**
 * Un color = un significado (RD3-4): el ámbar es solo «al día / aprobado» (éxito), el ladrillo solo «mora /
 * peligro»; el resto de los estados va en tinta sobria, sin color propio.
 */
const COLOR_V2: Record<TonoEstado, { senal: string; texto: string }> = {
  exito: { senal: v2.colores.ambar, texto: v2.colores.ambarTexto },
  peligro: { senal: v2.colores.ladrillo, texto: v2.colores.ladrilloTexto },
  advertencia: { senal: v2.colores.textoSec, texto: v2.colores.textoSec },
  informacion: { senal: v2.colores.textoSec, texto: v2.colores.textoSec },
  programado: { senal: v2.colores.textoSec, texto: v2.colores.textoSec },
  neutro: { senal: v2.colores.contornoSuave, texto: v2.colores.textoTer },
  tinta: { senal: v2.colores.tinta, texto: v2.colores.tinta },
};

function Senal({ forma, color, sobre }: { forma: FormaSenal; color: string; sobre: Fondo }) {
  if (forma === 'hueca') {
    return (
      <View
        style={[
          estilos.senal,
          { borderWidth: 1.5, borderColor: sobre === 'tinta' ? colores.sobreTinta : color },
        ]}
      />
    );
  }
  if (forma === 'media') {
    // "Parcial": la mitad de abajo llena, la de arriba tenue.
    return (
      <View style={[estilos.senal, { backgroundColor: conAlfa(color, 0.28) }]}>
        <View style={[estilos.mitad, { backgroundColor: color }]} />
      </View>
    );
  }
  return <View style={[estilos.senal, { backgroundColor: color }]} />;
}

/** Estado en una línea (sin fondo ni degradado): la señal y su nombre en mono, mayúsculas. */
function Cuerpo({
  definicion,
  sobre,
  punteado = false,
}: {
  definicion: Pick<DefinicionEstado, 'etiqueta' | 'tono' | 'senal'>;
  sobre: Fondo;
  punteado?: boolean;
}) {
  const tono = COLOR_V2[definicion.tono];
  // Sobre tinta, el éxito brilla en ámbar y el texto va en yeso.
  const senal = sobre === 'tinta' && definicion.tono === 'exito' ? v2.colores.ambar : tono.senal;

  return (
    <View
      style={[
        estilos.chip,
        punteado && {
          borderWidth: 1.5,
          borderStyle: 'dashed',
          borderColor: conAlfa(tono.senal, 0.7),
          paddingHorizontal: 8,
        },
      ]}
      accessibilityRole="text"
      accessibilityLabel={definicion.etiqueta}
    >
      <Senal forma={definicion.senal} color={senal} sobre={sobre} />
      <TextoV2
        variante="etiquetaGrupo"
        mayusculas
        color={sobre === 'tinta' ? v2.colores.yeso : tono.texto}
        numberOfLines={1}
      >
        {definicion.etiqueta}
      </TextoV2>
    </View>
  );
}

const TONO_URGENCIA: Record<TonoEstado, string> = {
  neutro: COLOR_V2.neutro.texto,
  advertencia: COLOR_V2.advertencia.texto,
  peligro: COLOR_V2.peligro.texto,
  exito: COLOR_V2.exito.texto,
  informacion: COLOR_V2.informacion.texto,
  programado: COLOR_V2.programado.texto,
  tinta: COLOR_V2.tinta.texto,
};

/**
 * Estado con "señal": una luz vertical del color del estado más su nombre. Una sola pieza para
 * todos los estados reales del Contexto. La urgencia se escribe con palabras (no es un estado).
 */
export function ChipEstado(props: PropsChipEstado) {
  const sobre = props.sobre ?? 'claro';

  if (props.tipo === 'urgencia') {
    const urgencia = URGENCIAS[props.estado];
    const colorPalabra = sobre === 'tinta' ? colores.sobreTinta : TONO_URGENCIA[urgencia.tono];
    return (
      <View
        style={estilos.urgencia}
        accessibilityLabel={`Urgencia ${urgencia.etiqueta.toLowerCase()}`}
      >
        <Texto
          variante="secundario"
          color={sobre === 'tinta' ? colores.sobreTinta : colores.textoSecundario}
        >
          Urgencia
        </Texto>
        <Texto variante="etiqueta" color={colorPalabra} style={estilos.palabraUrgencia}>
          {urgencia.etiqueta.toLowerCase()}
        </Texto>
      </View>
    );
  }

  if (props.tipo === 'venceEn') {
    return (
      <Cuerpo
        definicion={{ etiqueta: etiquetaVenceEn(props.dias), tono: 'advertencia', senal: 'llena' }}
        sobre={sobre}
        punteado
      />
    );
  }

  const mapa: Record<string, DefinicionEstado> = MAPAS_ESTADO[props.tipo];
  return <Cuerpo definicion={mapa[props.estado]} sobre={sobre} />;
}

const estilos = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    minHeight: 24,
    borderRadius: 6,
  },
  senal: { width: 4, height: 14, borderRadius: 2, justifyContent: 'flex-end' },
  mitad: { height: 7, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 },
  urgencia: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 30 },
  palabraUrgencia: { fontFamily: fuentes.extranegrita },
});
