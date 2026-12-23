import { Pressable, StyleSheet, type StyleProp, Text, type ViewStyle } from 'react-native';

import { fuentes, v5 } from '../tema';
import { Icono, type NombreIcono } from './iconos/Icono';
import { Indicador } from './Indicador';

export type VarianteBoton =
  'primario' | 'acento' | 'secundario' | 'destructivo' | 'confirmarDestructivo' | 'sobreTinta';

const c = v5.colores;

/** Los mismos cuatro botones de v5/Boton (tinta, línea y ladrillo), con los nombres de siempre. */
const APARIENCIAS: Record<VarianteBoton, { fondo: string; texto: string; borde?: string }> = {
  primario: { fondo: c.tinta, texto: c.crema },
  acento: { fondo: c.tinta, texto: c.crema },
  secundario: { fondo: 'transparent', texto: c.tinta, borde: c.tinta },
  destructivo: { fondo: 'transparent', texto: c.ladrilloTexto, borde: c.ladrilloTexto },
  confirmarDestructivo: { fondo: c.ladrillo, texto: c.sobreLadrillo },
  sobreTinta: { fondo: c.crema, texto: c.tinta },
};

interface Props {
  titulo: string;
  onPress: () => void;
  variante?: VarianteBoton;
  /** Icono líder opcional. */
  icono?: NombreIcono;
  deshabilitado?: boolean;
  cargando?: boolean;
  /** Texto mientras carga («Aprobando…»); por defecto, el título. */
  tituloCargando?: string;
  /** Ocupa todo el ancho disponible (o el flex que se pase en `style`). */
  ancho?: 'contenido' | 'completo';
  style?: StyleProp<ViewStyle>;
}

/** Botón de las piezas compartidas. Las pantallas nuevas usan v5/Boton. */
export function Boton({
  titulo,
  onPress,
  variante = 'primario',
  icono,
  deshabilitado = false,
  cargando = false,
  tituloCargando,
  ancho = 'contenido',
  style,
}: Props) {
  const inactivo = deshabilitado || cargando;
  const { fondo, texto, borde } = APARIENCIAS[variante];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.base,
        { backgroundColor: fondo },
        borde ? { borderWidth: 1.5, borderColor: borde } : null,
        ancho === 'completo' && estilos.completo,
        pressed && !inactivo && estilos.presionado,
        deshabilitado && estilos.deshabilitado,
        style,
      ]}
    >
      {cargando ? <Indicador color={texto} colorPista={c.bordeFuera} /> : null}
      {!cargando && icono ? <Icono nombre={icono} tamano={20} color={texto} grosor={2} /> : null}
      <Text style={[estilos.texto, { color: texto }]}>
        {cargando ? (tituloCargando ?? titulo) : titulo}
      </Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    alignSelf: 'flex-start',
    minHeight: v5.medidas.boton,
    borderRadius: v5.medidas.radioBoton,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  completo: { alignSelf: 'stretch' },
  texto: { flexShrink: 1, fontFamily: fuentes.extranegrita, fontSize: 16, textAlign: 'center' },
  presionado: { opacity: 0.8 },
  deshabilitado: { opacity: 0.45 },
});
