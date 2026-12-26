import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { v6 } from '../../tema';
import { ContextoMarco, useMarcoConexion } from './MarcoConexion';
import { BarraConexion, MensajeConexion } from './MensajeConexion';
import { useSolapamientoTeclado } from './useSolapamientoTeclado';

interface Props {
  /** Una de las cabeceras de la v6: va de lado a lado y se desplaza con el contenido. */
  cabecera: ReactNode;
  children?: ReactNode;
  /** La acción principal, fija abajo y siempre encima del teclado. */
  pie?: ReactNode;
  /** Arrastrar para refrescar. */
  refrescando?: boolean;
  onRefrescar?: () => void;
  /** Dentro de las pestañas la barra inferior ya deja el espacio de abajo. */
  enPestana?: boolean;
  testID?: string;
}

/**
 * Marco de toda pantalla v6: cabecera, contenido con el mismo margen y, si hay, pie fijo. También es la única que dice
 * cómo va la conexión: en el centro si todavía no hay nada que mostrar, o en una barra arriba de lo que ya se ve.
 */
export function Pantalla({
  cabecera,
  children,
  pie,
  refrescando = false,
  onRefrescar,
  enPestana = false,
  testID,
}: Props) {
  const { bottom } = useSafeAreaInsets();
  const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
  const abajo = enPestana ? 0 : bottom;
  const { marco, ve, reintentar } = useMarcoConexion();
  const alCentro = ve.modo === 'conectando' || ve.modo === 'no-cargo';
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
        refreshControl={
          onRefrescar ? <RefreshControl refreshing={refrescando} onRefresh={onRefrescar} /> : undefined
        }
        contentContainerStyle={{ flexGrow: 1, paddingBottom: pie ? 24 : abajo + 30 }}
      >
        {cabecera}
        {alCentro ? (
          <View style={estilos.alCentro}>
            <MensajeConexion
              estado={ve.modo === 'conectando' ? 'conectando' : 'no-cargo'}
              que={ve.que}
              onReintentar={reintentar}
            />
          </View>
        ) : null}
        {/* Sigue montado: conserva lo escrito y sabe cuándo cargó. */}
        {children ? (
          <View style={[estilos.contenido, alCentro && estilos.oculto]}>
            <BarraConexion ve={ve} onReintentar={reintentar} />
            <ContextoMarco.Provider value={marco}>{children}</ContextoMarco.Provider>
          </View>
        ) : null}
      </ScrollView>
      {pie && !alCentro ? (
        <View
          testID="accion-fija"
          style={[estilos.pie, { paddingBottom: solapamiento > 0 ? 12 : Math.max(abajo, 14) + 4 }]}
        >
          {pie}
        </View>
      ) : null}
    </View>
  );
}

/** Un grupo con su título: 12 entre lo de adentro, 28 entre grupos (lo pone la pantalla). */
export function Grupo({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={estilos.grupo}>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v6.colores.fondo },
  lista: { flex: 1 },
  contenido: { paddingTop: 26, paddingHorizontal: v6.medidas.margen, gap: 28 },
  alCentro: { flexGrow: 1, paddingHorizontal: v6.medidas.margen },
  oculto: { display: 'none' },
  pie: {
    paddingTop: 12,
    paddingHorizontal: v6.medidas.margen,
    gap: 8,
    backgroundColor: v6.colores.fondo,
  },
  grupo: { gap: 12 },
});
