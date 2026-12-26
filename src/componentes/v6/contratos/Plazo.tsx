import { StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, Path, Pattern, Rect } from 'react-native-svg';

import { plazoDeContrato, textoFalta } from '../../../contratos/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { Apoyo } from '../Textos';

const c = v6.colores;

/** Rayas: el tramo en que se puede alargar. Se explica con palabras debajo. */
function Rayas({ id }: { id: string }) {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern id={id} width={8} height={16} patternUnits="userSpaceOnUse">
          <Path d="M-2 16 6 0M6 16 14 0" stroke={c.anterior} strokeWidth={3} />
        </Pattern>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

const pct = (n: number) => `${Math.round(n * 1000) / 10}%` as const;

/** Cuánto va del contrato: de cuándo a cuándo, dónde vamos y desde cuándo se puede alargar. */
export function Plazo({
  inicio,
  fin,
  hoy,
  quienAlarga,
}: {
  inicio: string;
  fin: string;
  hoy: string;
  /** Si quien mira no puede alargarlo (el inquilino), quién sí. */
  quienAlarga?: string;
}) {
  const { avance, desdeAlargar } = plazoDeContrato(inicio, fin, hoy);
  const falta = textoFalta(hoy, fin);
  return (
    <View style={estilos.grupo}>
      <View
        testID="plazo-contrato"
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={`${falta}. Empezó el ${formatearFechaLarga(inicio)} y termina el ${formatearFechaLarga(fin)}`}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(avance * 100) }}
        style={estilos.grupo}
      >
        <Text testID="dias-restantes" style={estilos.falta}>
          {falta}
        </Text>
        <View style={estilos.via}>
          <View style={estilos.pista}>
            <View style={[estilos.rayas, { left: pct(desdeAlargar) }]}>
              <Rayas id="rayas-plazo" />
            </View>
            <View style={[estilos.relleno, { width: pct(avance) }]} />
          </View>
          <View testID="marca-hoy" style={[estilos.bola, { left: pct(avance) }]} />
        </View>
        <View style={estilos.fechas}>
          <View>
            <Apoyo>Empezó</Apoyo>
            <Text style={estilos.fecha}>{formatearFechaLarga(inicio)}</Text>
          </View>
          <View style={estilos.derecha}>
            <Apoyo>Termina</Apoyo>
            <Text style={estilos.fecha}>{formatearFechaLarga(fin)}</Text>
          </View>
        </View>
      </View>
      <View style={estilos.nota}>
        <View style={estilos.muestra}>
          <Rayas id="rayas-muestra" />
        </View>
        <Apoyo style={estilos.textoNota}>
          {quienAlarga
            ? `En los últimos 3 meses ${quienAlarga} puede alargarlo.`
            : 'En los últimos 3 meses puedes alargarlo.'}
        </Apoyo>
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 8 },
  falta: { ...tipografiaV6.fila, textAlign: 'center', color: c.tinta },
  via: { height: 28, justifyContent: 'center' },
  pista: { height: 16, borderRadius: 8, overflow: 'hidden', backgroundColor: c.gris },
  relleno: { ...StyleSheet.absoluteFill, right: undefined, backgroundColor: c.ambar },
  rayas: { position: 'absolute', top: 0, bottom: 0, right: 0 },
  bola: {
    position: 'absolute',
    width: 28,
    height: 28,
    marginLeft: -14,
    borderRadius: 14,
    borderWidth: 6,
    borderColor: c.fondo,
    backgroundColor: c.tinta,
    boxShadow: '0 1px 5px rgba(15,26,23,0.22)',
  },
  fechas: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 12,
  },
  // Si no caben las dos en un renglón, la de abajo se queda debajo del final de la barra.
  derecha: { flexGrow: 1, alignItems: 'flex-end' },
  fecha: { ...tipografiaV6.etiqueta, color: c.tinta },
  nota: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  muestra: { width: 24, height: 16, borderRadius: 4, overflow: 'hidden' },
  textoNota: { flex: 1 },
});
