// El papel del cierre de un mes (v6, pantallas 168 y 169): un renglón por cosa y, si cabe, un sello.
import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Dibujo } from './Dibujo';
import type { NombreDibujo } from './dibujos';
import { PapelRecibo } from './PapelRecibo';

const c = v6.colores;

export interface RenglonCierre {
  clave: string;
  dibujo: NombreDibujo;
  nombre: string;
  detalle?: string;
  valor?: string;
}

/** `sello` solo cuando no quedó nada por aclarar ni por pagar. */
export function PapelCierre({
  renglones,
  sello,
}: {
  renglones: readonly RenglonCierre[];
  sello?: string | null;
}) {
  return (
    <PapelRecibo testID="papel-cierre">
      {renglones.map((r) => (
        <View
          key={r.clave}
          testID={`renglon-${r.clave}`}
          accessible
          accessibilityLabel={[r.nombre, r.valor, r.detalle].filter(Boolean).join(', ')}
          style={estilos.renglon}
        >
          <Dibujo nombre={r.dibujo} tamano={40} />
          <View style={estilos.textos}>
            <Text style={estilos.nombre}>{r.nombre}</Text>
            {r.detalle ? <Text style={estilos.detalle}>{r.detalle}</Text> : null}
          </View>
          {r.valor ? <Text style={estilos.valor}>{r.valor}</Text> : null}
        </View>
      ))}
      {sello ? (
        <View testID="sello-cierre" style={estilos.sello}>
          <Text style={estilos.textoSello}>{sello}</Text>
        </View>
      ) : null}
    </PapelRecibo>
  );
}

const estilos = StyleSheet.create({
  renglon: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    paddingVertical: 7,
  },
  textos: { flexGrow: 1, flexShrink: 1, flexBasis: 110, minWidth: 0 },
  nombre: { ...tipografiaV6.etiqueta, fontSize: 18, lineHeight: 23, color: c.tinta },
  detalle: { ...tipografiaV6.chica, color: c.apoyo },
  valor: { ...tipografiaV6.fila, fontVariant: ['tabular-nums'], color: c.tinta },
  sello: {
    alignSelf: 'center',
    marginTop: 14,
    marginBottom: 6,
    paddingHorizontal: 20,
    paddingVertical: 9,
    borderWidth: 3,
    borderRadius: 10,
    borderColor: c.verde,
    transform: [{ rotate: '-4deg' }],
  },
  textoSello: { ...tipografiaV6.seccion, color: c.verde },
});
