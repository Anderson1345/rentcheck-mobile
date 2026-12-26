import { StyleSheet, Text, View } from 'react-native';

import type { FotoInventario } from '../../../api/inventario';
import { tipografiaV6, v6 } from '../../../tema';
import { formatearFechaCorta } from '../../../utilidades/fechas';
import { Enlace } from '../Acciones';
import { PortadaInmueble } from '../../inmuebles/PortadaInmueble';

/** Una foto de inventario o de un acta. */
export type FotoDeZona = Pick<FotoInventario, 'id' | 'zona' | 'creado_en' | 'foto_url'>;

export const textoFotos = (cuantas: number) => (cuantas === 1 ? '1 foto' : `${cuantas} fotos`);

/** Las fotos subidas, por zona, en el orden en que aparece cada zona en la lista del servidor. */
function agruparPorZona(
  fotos: readonly FotoDeZona[],
): { zona: string; fotos: FotoDeZona[] }[] {
  const grupos = new Map<string, FotoDeZona[]>();
  for (const foto of fotos) grupos.set(foto.zona, [...(grupos.get(foto.zona) ?? []), foto]);
  return [...grupos.entries()].map(([zona, deLaZona]) => ({ zona, fotos: deLaZona }));
}

/** Cómo estaba el lugar, zona por zona: cada foto se amplía al tocarla. */
export function FotosPorZona({
  fotos,
  onRenovar,
  onQuitar,
}: {
  /** Solo las que son de quien mira y se pueden borrar. */
  onQuitar?: (foto: FotoDeZona) => void;
  fotos: readonly FotoDeZona[];
  /** La URL firmada venció: se vuelve a pedir la lista. */
  onRenovar: () => void;
}) {
  return agruparPorZona(fotos).map((grupo) => (
    <View
      key={grupo.zona}
      testID="grupo-zona"
      accessibilityLabel={`${grupo.zona}, ${textoFotos(grupo.fotos.length)}`}
      style={estilos.grupoZona}
    >
      <Text accessibilityRole="header" style={estilos.zona}>
        {grupo.zona}
      </Text>
      <View style={estilos.cuadricula}>
        {grupo.fotos.map((foto) => (
          <View key={foto.id} style={estilos.celda}>
            <PortadaInmueble
              url={foto.foto_url}
              variante="cuadro"
              inmuebleId={`inventario:${foto.id}`}
              descripcion={`Foto de inventario: ${foto.zona}`}
              alFallarUrl={onRenovar}
              ampliable
            />
            {/* Más grande no cabe debajo de la foto y se partiría en dos. */}
            <Text numberOfLines={1} maxFontSizeMultiplier={1.25} style={estilos.fecha}>{formatearFechaCorta(foto.creado_en)}</Text>
            {onQuitar ? (
              <Enlace
                alInicio
                testID={`quitar-foto-${foto.id}`}
                titulo="Quitar"
                accessibilityLabel={`Quitar la foto de ${foto.zona}`}
                onPress={() => onQuitar(foto)}
              />
            ) : null}
          </View>
        ))}
      </View>
    </View>
  ));
}

const estilos = StyleSheet.create({
  zona: { ...tipografiaV6.etiqueta, color: v6.colores.tinta },
  grupoZona: { gap: 8 },
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap', columnGap: '2%', rowGap: 12 },
  celda: { width: '32%', gap: 4 },
  fecha: { ...tipografiaV6.chica, color: v6.colores.apoyo },
});
