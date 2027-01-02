import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PASOS, type PasoDeCharla } from '../../../conversacion/charla';
import { tipografiaV6, v6 } from '../../../tema';
import { Icono } from '../Icono';
import type { NombreIconoV6 } from '../trazos';

const c = v6.colores;

interface Props {
  nombre: string;
  lugar: string;
  /** La inicial de quien preguntó o la foto del lugar. */
  imagen: ReactNode;
  paso: PasoDeCharla;
  /** Los pasos que ya abren algo. */
  abre: Partial<Record<PasoDeCharla, () => void>>;
  onVolver: () => void;
  onMenu: () => void;
}

/** Con quién se habla, de qué lugar y en cuál de los tres pasos va. */
export function CabeceraDeCharla({ nombre, lugar, imagen, paso, abre, onVolver, onMenu }: Props) {
  const { top } = useSafeAreaInsets();
  const va = PASOS.findIndex((p) => p.clave === paso);
  return (
    <View style={[estilos.cabecera, { paddingTop: top + 12 }]}>
      <View style={estilos.fila}>
        <Redondo icono="atras" etiqueta="Volver" onPress={onVolver} />
        {imagen}
        <View accessible accessibilityRole="header" accessibilityLabel={`${nombre}, ${lugar}`} style={estilos.textos}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={estilos.nombre}>
            {nombre}
          </Text>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.3} style={estilos.lugar}>
            {lugar}
          </Text>
        </View>
        <Redondo icono="puntos" etiqueta="Más opciones" testID="menu-charla" onPress={onMenu} />
      </View>
      <View style={estilos.pasos}>
        {PASOS.map(({ clave, nombre: cual }, i) => {
          const abrir = abre[clave];
          const contenido = (
            <>
              <View style={[estilos.barra, i <= va && estilos.hecho]} />
              <Text numberOfLines={1} maxFontSizeMultiplier={1.15} style={[estilos.paso, i === va && estilos.actual]}>
                {cual}
              </Text>
            </>
          );
          const etiqueta = `Paso ${i + 1} de ${PASOS.length}: ${cual}${i === va ? ', aquí van' : ''}`;
          return abrir ? (
            <Pressable
              key={clave}
              testID={`paso-${clave}`}
              accessibilityRole="button"
              accessibilityLabel={etiqueta}
              accessibilityState={{ selected: i === va }}
              onPress={abrir}
              style={({ pressed }) => [estilos.columna, pressed && estilos.presionado]}
            >
              {contenido}
            </Pressable>
          ) : (
            <View key={clave} testID={`paso-${clave}`} accessible accessibilityLabel={etiqueta} style={estilos.columna}>
              {contenido}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function Redondo({ icono, etiqueta, onPress, testID }: { icono: NombreIconoV6; etiqueta: string; onPress: () => void; testID?: string }) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [estilos.redondo, pressed && estilos.presionado]}
    >
      <Icono nombre={icono} tamano={24} />
    </Pressable>
  );
}

const TACTIL = v6.medidas.areaTactil;
const estilos = StyleSheet.create({
  cabecera: { paddingHorizontal: 12, gap: 12, backgroundColor: c.fondo, borderBottomWidth: 1, borderBottomColor: c.separador },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  redondo: {
    width: TACTIL,
    height: TACTIL,
    borderRadius: TACTIL / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.relleno,
  },
  presionado: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0 },
  nombre: { ...tipografiaV6.fila, color: c.tinta },
  lugar: { ...tipografiaV6.apoyo, color: c.apoyo },
  pasos: { flexDirection: 'row', gap: 6, paddingHorizontal: 2 },
  columna: { flex: 1, alignItems: 'center', gap: 6, minHeight: 44 },
  barra: { alignSelf: 'stretch', height: 6, borderRadius: 3, backgroundColor: c.gris },
  hecho: { backgroundColor: c.ambar },
  paso: { ...tipografiaV6.apoyo, color: c.apoyo },
  actual: { fontFamily: tipografiaV6.etiqueta.fontFamily, color: c.tinta },
});
