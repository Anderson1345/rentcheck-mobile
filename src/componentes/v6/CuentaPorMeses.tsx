// Una cuenta mes por mes: el mes, qué cambia y el valor. Los valores llegan hechos del servidor.
import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { COLOR_TONO, type TonoV6 } from './Listas';

const c = v6.colores;

export interface RenglonDeMes {
  clave: string;
  /** «Enero». */
  mes: string;
  /** «En vez de $1.300.000». */
  cambio?: string;
  /** Ya con formato. */
  valor: string;
  tono?: TonoV6;
}

export function CuentaPorMeses({
  renglones,
  testID = 'cuenta-por-meses',
}: {
  renglones: readonly RenglonDeMes[];
  testID?: string;
}) {
  return (
    <View testID={testID}>
      {renglones.map((r) => (
        <View
          key={r.clave}
          accessible
          accessibilityLabel={[r.mes, r.valor, r.cambio].filter(Boolean).join(', ')}
          style={estilos.renglon}
        >
          <View style={estilos.textos}>
            <Text style={estilos.mes}>{r.mes}</Text>
            {r.cambio ? <Text style={estilos.cambio}>{r.cambio}</Text> : null}
          </View>
          <Text numberOfLines={1} style={[estilos.valor, r.tono && { color: COLOR_TONO[r.tono] }]}>
            {r.valor}
          </Text>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  // Con letra grande o un valor largo, el valor baja a su propio renglón.
  renglon: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    columnGap: 12,
    minHeight: 64,
    paddingVertical: 10,
    borderBottomWidth: 1.5,
    borderBottomColor: c.separador,
  },
  textos: { flexGrow: 1, flexShrink: 1, minWidth: 120 },
  mes: { ...tipografiaV6.etiqueta, fontSize: 18, color: c.tinta },
  cambio: { ...tipografiaV6.apoyo, color: c.apoyo },
  valor: {
    ...tipografiaV6.fila,
    marginLeft: 'auto',
    fontVariant: ['tabular-nums'],
    color: c.tinta,
  },
});
