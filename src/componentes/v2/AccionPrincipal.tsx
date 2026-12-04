import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';

import { v2 } from '../../tema';
import { Flecha } from './Flecha';
import { TextoV2 } from './TextoV2';

interface Props {
  titulo: string;
  onPress: () => void;
  /** `clara`: sobre fondo tinta (Acceso). Por defecto, barra de tinta con texto yeso. */
  variante?: 'oscura' | 'clara';
  deshabilitado?: boolean;
  cargando?: boolean;
  /** Texto mientras carga («Entrando…»); por defecto, el título. */
  tituloCargando?: string;
  testID?: string;
}

/**
 * La única acción principal de una pantalla: barra de 58 px con el texto a la izquierda y la flecha a la
 * derecha (fondo tinta y texto yeso; la variante clara invierte los colores sobre fondo tinta).
 */
export function AccionPrincipal({
  titulo,
  onPress,
  variante = 'oscura',
  deshabilitado = false,
  cargando = false,
  tituloCargando,
  testID,
}: Props) {
  const clara = variante === 'clara';
  const fondo = clara ? v2.colores.yeso : v2.colores.tinta;
  const texto = clara ? v2.colores.tinta : v2.colores.yeso;
  const bloqueada = deshabilitado || cargando;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityState={{ disabled: bloqueada, busy: cargando }}
      disabled={bloqueada}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.barra,
        { backgroundColor: fondo },
        (deshabilitado || pressed) && estilos.apagada,
      ]}
    >
      <TextoV2 variante="accion" color={texto}>
        {cargando ? (tituloCargando ?? titulo) : titulo}
      </TextoV2>
      {cargando ? <ActivityIndicator color={texto} /> : <Flecha color={texto} />}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  barra: {
    height: v2.medidas.accionPrincipal,
    borderRadius: v2.medidas.radioAccion,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  apagada: { opacity: 0.7 },
});
