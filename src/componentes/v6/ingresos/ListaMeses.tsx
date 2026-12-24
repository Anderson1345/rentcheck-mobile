import { StyleSheet, Text, View } from 'react-native';

import type { MesIngreso } from '../../../panel/ingresos';
import { mesYAnio, nombreDelMes } from '../../../panel/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';

const c = v6.colores;

/** Lo mismo que la gráfica, en renglones: del mes más nuevo al más antiguo, con lo de hace un año si se sabe. */
export function ListaMeses({ meses }: { meses: readonly MesIngreso[] }) {
  const unAnio = new Set(meses.map((m) => m.mes.slice(0, 4))).size === 1;
  return (
    <View testID="ingresos-lista">
      {[...meses].reverse().map((m) => {
        const nombre = nombreDelMes(m.mes);
        const titulo = unAnio
          ? `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}`
          : mesYAnio(m.mes);
        const actual = centavosAPesosTexto(m.ingresosCentavos);
        const antes =
          m.anteriorCentavos === null
            ? null
            : `${centavosAPesosTexto(m.anteriorCentavos)} en ${Number(m.mes.slice(0, 4)) - 1}`;
        return (
          <View
            key={m.mes}
            testID="fila-mes"
            accessible
            accessibilityLabel={`${titulo}${m.enCurso ? ', en curso' : ''}: ${actual}${antes ? `; ${antes}` : ''}`}
            style={estilos.fila}
          >
            <View style={estilos.linea}>
              <Text style={estilos.mes}>{titulo}</Text>
              <Text numberOfLines={1} style={estilos.valor}>
                {actual}
              </Text>
            </View>
            {antes || m.enCurso ? (
              <View style={estilos.linea}>
                <Text style={estilos.nota}>{m.enCurso ? 'Va en curso' : ''}</Text>
                <Text style={estilos.nota}>{antes ?? ''}</Text>
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { paddingVertical: 10, borderTopWidth: 1, borderTopColor: c.guia },
  linea: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    columnGap: 12,
  },
  mes: { ...tipografiaV6.cuerpo, color: c.tinta },
  valor: { ...tipografiaV6.fila, fontVariant: ['tabular-nums'], color: c.tinta },
  nota: { ...tipografiaV6.chica, fontVariant: ['tabular-nums'], color: c.apoyo },
});
