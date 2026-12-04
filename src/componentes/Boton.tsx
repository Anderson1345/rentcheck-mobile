import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { v2 } from '../tema';
import { Icono, type NombreIcono } from './iconos/Icono';
import { Indicador } from './Indicador';
import { Flecha } from './v2/Flecha';
import { TextoV2 } from './v2/TextoV2';

export type VarianteBoton =
  'primario' | 'acento' | 'secundario' | 'destructivo' | 'confirmarDestructivo' | 'sobreTinta';

interface Apariencia {
  fondo: string;
  texto: string;
  borde?: string;
  /** Con flecha a la derecha (acción principal). */
  flecha: boolean;
  subrayado?: boolean;
}

const c = v2.colores;

/**
 * Apariencias v2 (RD3): la acción principal es la barra de tinta con texto yeso y flecha; la secundaria es
 * texto subrayado; lo destructivo, texto con borde de ladrillo; confirmar lo destructivo, barra de ladrillo.
 */
const APARIENCIAS: Record<VarianteBoton, Apariencia> = {
  primario: { fondo: c.tinta, texto: c.yeso, flecha: true },
  acento: { fondo: c.tinta, texto: c.yeso, flecha: true },
  secundario: { fondo: 'transparent', texto: c.tinta, flecha: false, subrayado: true },
  destructivo: { fondo: 'transparent', texto: c.ladrilloTexto, borde: c.ladrilloTexto, flecha: false },
  confirmarDestructivo: { fondo: c.ladrillo, texto: c.yeso, flecha: true },
  sobreTinta: { fondo: c.yeso, texto: c.tinta, flecha: true },
};

const DESHABILITADO: Apariencia = {
  fondo: c.lineaFuerte,
  texto: c.textoTer,
  flecha: false,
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
  const apariencia = deshabilitado ? DESHABILITADO : APARIENCIAS[variante];
  const barra = apariencia.flecha || deshabilitado;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.base,
        barra ? estilos.barra : estilos.texto,
        { backgroundColor: apariencia.fondo },
        apariencia.borde ? { borderWidth: v2.medidas.lineaGruesa, borderColor: apariencia.borde } : null,
        ancho === 'completo' && estilos.completo,
        pressed && !inactivo && estilos.presionado,
        style,
      ]}
    >
      {cargando ? <Indicador color={apariencia.texto} colorPista={c.lineaFuerte} /> : null}
      {!cargando && icono ? <Icono nombre={icono} tamano={20} color={apariencia.texto} grosor={2} /> : null}
      <TextoV2
        variante={barra ? 'accion' : 'enlace'}
        color={apariencia.texto}
        numberOfLines={1}
        style={[barra && ancho === 'completo' && estilos.tituloBarra, apariencia.subrayado && estilos.subrayado]}
      >
        {cargando ? (tituloCargando ?? titulo) : titulo}
      </TextoV2>
      {apariencia.flecha && !cargando && !deshabilitado ? (
        <Flecha color={apariencia.texto} />
      ) : null}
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
  },
  barra: {
    minHeight: v2.medidas.accionPrincipal,
    borderRadius: v2.medidas.radioAccion,
    paddingHorizontal: 20,
  },
  texto: { minHeight: v2.medidas.areaTactilMinima, paddingHorizontal: 4, borderRadius: 12 },
  completo: { alignSelf: 'stretch' },
  tituloBarra: { flex: 1 },
  subrayado: { textDecorationLine: 'underline' },
  presionado: { opacity: 0.8 },
});
