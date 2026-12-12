import { StyleSheet, Text, View } from 'react-native';

import type { MesIngreso } from '../../../panel/ingresos';
import { nombreDelMes } from '../../../panel/presentacion';
import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Cifra } from '../Cifra';

/**
 * Un mes en la lista de Ingresos: el renglón del cuaderno (como FilaLibro) sin ventana —los colores de las
 * ventanas dicen el estado de un pago— y con este año y el anterior en columnas de cifras.
 */
export function FilaMesIngreso({ mes }: { mes: MesIngreso }) {
  const nombre = nombreDelMes(mes.mes);
  const titulo = `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)}`;
  const anio = Number(mes.mes.slice(0, 4));
  const actual = centavosAPesosTexto(mes.ingresosCentavos);
  const anterior =
    mes.anteriorCentavos === null ? null : centavosAPesosTexto(mes.anteriorCentavos);
  const etiqueta = `${titulo}${mes.enCurso ? ', en curso' : ''}: ${actual} en ${anio}${
    anterior ? `, ${anterior} en ${anio - 1}` : ''
  }`;
  return (
    <View testID="fila-mes" accessible accessibilityLabel={etiqueta} style={estilos.fila}>
      <View style={estilos.nombre}>
        <Text style={estilos.mes}>{titulo}</Text>
        {mes.enCurso ? <Text style={estilos.nota}>En curso</Text> : null}
      </View>
      <Cifra tamano={15} fuerte style={estilos.columna}>
        {actual}
      </Cifra>
      <Cifra tamano={13} color={v5.colores.texto} style={estilos.columna}>
        {anterior ?? '—'}
      </Cifra>
    </View>
  );
}

/** Los años encima de las dos columnas. */
export function CabeceraMeses({ anio }: { anio: number }) {
  return (
    <View style={estilos.cabecera}>
      <View style={estilos.nombre} />
      <Cifra tamano={13} color={v5.colores.textoTer} style={estilos.columna}>
        {String(anio)}
      </Cifra>
      <Cifra tamano={13} color={v5.colores.textoTer} style={estilos.columna}>
        {String(anio - 1)}
      </Cifra>
    </View>
  );
}

const estilos = StyleSheet.create({
  cabecera: { flexDirection: 'row', gap: 8, paddingBottom: 6 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 60,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  nombre: { flex: 1, minWidth: 0 },
  mes: { fontFamily: fuentes.extranegrita, fontSize: 16, color: v5.colores.tinta },
  nota: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.texto },
  columna: { minWidth: 110, textAlign: 'right' },
});
