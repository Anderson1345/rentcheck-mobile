import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { ContratoResumen } from '../../../api/contratos';
import { esCerrado } from '../../../contratos/lectura';
import { fuentes, v5 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';
import { Cifra } from '../Cifra';
import { textoEstadoPago, textoVigencia } from './textos';

interface Props {
  contrato: ContratoResumen;
  /** Dirección del inmueble, si ya se conoce. */
  direccion?: string;
  onPress: () => void;
}

/** Un contrato de la lista: toda la fila se toca. No pide el estado de cuenta. */
export function FilaContratoV5({ contrato: c, direccion, onPress }: Props) {
  const estado = textoEstadoPago(c);
  const lugar = direccion ? `${c.unidad.nombre} · ${direccion}` : c.unidad.nombre;
  const sinEntrar = !c.vinculado && !esCerrado(c);
  const vigencia = textoVigencia(c.fecha_inicio, c.fecha_fin);
  const canon = centavosAPesosTexto(c.canon_centavos);
  return (
    <Pressable
      testID="fila-contrato"
      accessibilityRole="button"
      accessibilityLabel={c.inquilino.nombre}
      accessibilityHint={[
        lugar,
        estado.texto,
        sinEntrar ? 'Aún no entra con su código' : null,
        `Vigencia ${vigencia}`,
        `Canon ${canon}`,
      ]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, pressed && estilos.presionada]}
    >
      <Text style={estilos.nombre}>{c.inquilino.nombre}</Text>
      <Text style={estilos.lugar}>{lugar}</Text>
      <Text testID="estado-fila" style={[estilos.estado, estado.mora && estilos.mora]}>
        {estado.texto}
      </Text>
      {sinEntrar ? <Text style={estilos.lugar}>Aún no entra con su código</Text> : null}
      <View style={estilos.cifras}>
        <Cifra tamano={13} color={v5.colores.texto}>
          {vigencia}
        </Cifra>
        <Cifra tamano={15} fuerte>
          {canon}
        </Cifra>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    minHeight: v5.medidas.areaTactil,
    paddingVertical: 14,
    gap: 2,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  presionada: { opacity: 0.7 },
  nombre: { fontFamily: fuentes.extranegrita, fontSize: 17, color: v5.colores.tinta },
  lugar: { fontFamily: fuentes.media, fontSize: 14, color: v5.colores.texto },
  estado: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.textoTer },
  mora: { color: v5.colores.ladrilloTexto },
  cifras: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    gap: 8,
    marginTop: 6,
  },
});
