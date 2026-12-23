import { type Href, useRouter } from 'expo-router';
import type { ReactElement, ReactNode } from 'react';
import { type RefreshControlProps, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { v5 } from '../../tema';
import { useSolapamientoTeclado } from '../v2/useSolapamientoTeclado';
import { Ceja } from './Ceja';
import { BotonAtras } from './inicio/BotonAtras';
import { Titular } from './Titular';

/** Vuelve a la pantalla anterior o, si se llegó por un enlace directo, a `respaldo`. */
export function useVolver(respaldo: Href) {
  const router = useRouter();
  return () => {
    if (router.canGoBack()) router.back();
    else router.replace(respaldo);
  };
}

interface PropsCabecera {
  titulo: string;
  /** La línea mono sobre el titular (la unidad, el contrato). */
  ceja?: string;
  /** A dónde lleva «Volver» si no hay pantalla anterior. */
  respaldo: Href;
  /** A la derecha de «Volver» (una acción de texto). */
  accion?: ReactNode;
}

/** «Volver», la ceja y el titular: la cabecera de las pantallas de la pila. */
export function CabeceraPantalla({ titulo, ceja, respaldo, accion }: PropsCabecera) {
  const volver = useVolver(respaldo);
  return (
    <View style={estilos.cabecera}>
      <View style={estilos.barra}>
        <BotonAtras onPress={volver} />
        {accion}
      </View>
      {ceja ? <Ceja>{ceja}</Ceja> : null}
      <Titular tamano={32}>{titulo}</Titular>
    </View>
  );
}

interface Props extends PropsCabecera {
  children: ReactNode;
  /** La acción principal, fija abajo y siempre encima del teclado. */
  pie?: ReactNode;
  refreshControl?: ReactElement<RefreshControlProps>;
  testID?: string;
}

/**
 * Marco de las pantallas v5 que viven en la pila: cabecera propia (el layout oculta la nativa), contenido
 * que se desplaza y pie fijo.
 */
export function PantallaV5({ children, pie, refreshControl, testID, ...cabecera }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={alMedir}
      testID={testID}
      style={[estilos.pantalla, { paddingBottom: solapamiento }]}
    >
      <ScrollView
        style={estilos.lista}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        refreshControl={refreshControl}
        contentContainerStyle={[
          estilos.contenido,
          { paddingTop: top + 8, paddingBottom: pie ? 24 : bottom + 32 },
        ]}
      >
        <CabeceraPantalla {...cabecera} />
        {children}
      </ScrollView>
      {pie ? (
        <View
          testID="accion-fija"
          style={[estilos.pie, { paddingBottom: solapamiento > 0 ? 12 : Math.max(bottom, 12) + 4 }]}
        >
          {pie}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  lista: { flex: 1 },
  contenido: { flexGrow: 1, paddingHorizontal: 22, gap: 20 },
  cabecera: { gap: 6 },
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 6 },
  pie: {
    paddingTop: 10,
    paddingHorizontal: 22,
    gap: 8,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
    backgroundColor: v5.colores.crema,
  },
});
