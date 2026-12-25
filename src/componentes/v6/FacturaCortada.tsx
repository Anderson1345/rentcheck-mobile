// La factura partida en tiras (v6, pantallas 162, 163 y 166): una por parte, y la propia en ámbar.
import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Dibujo } from './Dibujo';

const c = v6.colores;

export interface TiraFactura {
  clave: string;
  nombre: string;
  /** «2 personas», «25 %». */
  peso?: string;
  /** Ya con formato. Sin él, solo se sabe el peso (los demás, para quien vive ahí). */
  valor?: string;
  /** Lo que tenía antes, si cambió. */
  antes?: string;
  propia?: boolean;
}

interface Props {
  titulo: string;
  detalle?: string;
  total: string;
  tiras: readonly TiraFactura[];
}

export function FacturaCortada({ titulo, detalle, total, tiras }: Props) {
  return (
    <View testID="factura-cortada" style={estilos.factura}>
      <View
        accessible
        accessibilityLabel={[titulo, detalle, total].filter(Boolean).join(', ')}
        style={estilos.cabeza}
      >
        <Dibujo nombre="factura" tamano={44} />
        <View style={estilos.textos}>
          <Text style={[estilos.nombre, estilos.claro]}>{titulo}</Text>
          {detalle ? <Text style={[estilos.peso, estilos.claro]}>{detalle}</Text> : null}
        </View>
        <Text style={[estilos.valor, estilos.claro]}>{total}</Text>
      </View>
      {tiras.map((t, i) => (
        <View
          key={t.clave}
          testID={t.propia ? 'tira-propia' : 'tira'}
          accessible
          accessibilityLabel={[t.nombre, t.peso, t.valor, t.antes ? `antes ${t.antes}` : null]
            .filter(Boolean)
            .join(', ')}
          style={[estilos.tira, i > 0 && estilos.corte, t.propia && estilos.propia]}
        >
          <View style={estilos.textos}>
            <Text style={estilos.nombre}>{t.nombre}</Text>
            {t.peso ? <Text style={estilos.peso}>{t.peso}</Text> : null}
          </View>
          {t.antes ? <Text style={estilos.antes}>{t.antes}</Text> : null}
          {t.valor ? <Text style={estilos.valor}>{t.valor}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  factura: {
    borderRadius: 8,
    backgroundColor: c.fondo,
    boxShadow: '0 8px 22px -10px rgba(15,26,23,0.32), 0 0 2px rgba(15,26,23,0.14)',
  },
  cabeza: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderTopLeftRadius: 8,
    borderTopRightRadius: 8,
    backgroundColor: c.edificio,
  },
  claro: { color: c.sobreTinta },
  tira: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  corte: { borderTopWidth: 2.5, borderStyle: 'dashed', borderTopColor: c.bordeCampo },
  // Un poco más ancha que las demás: es la que hay que ver primero.
  propia: { marginHorizontal: -6, paddingHorizontal: 24, borderRadius: 5, backgroundColor: c.ambar },
  textos: { flexGrow: 1, flexShrink: 1, flexBasis: 110, minWidth: 0 },
  nombre: { ...tipografiaV6.fila, fontSize: 18, lineHeight: 23, color: c.tinta },
  peso: { ...tipografiaV6.chica, color: c.tinta },
  valor: { ...tipografiaV6.fila, fontVariant: ['tabular-nums'], color: c.tinta },
  antes: { ...tipografiaV6.apoyo, textDecorationLine: 'line-through', color: c.apoyo },
});
