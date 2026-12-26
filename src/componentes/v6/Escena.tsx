// El edificio de los pagos: cada ventana es un mes y la luz dice cómo va. Es un calendario, no el retrato del
// inmueble: siempre es el mismo edificio. Las ventanas son decorativas; el estado va escrito en cada etiqueta.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { EstadoPeriodoApi } from '../../api/contratos';
import { tipografiaV6, v6 } from '../../tema';

const c = v6.colores;

export type ClaseVentana = 'pago' | 'debe' | 'revision' | 'futuro';

/** Cómo se ve cada estado del servidor (LEEME §3). `PARCIAL` se ve como lo que es: una deuda. */
export const VENTANA_DE_ESTADO: Record<EstadoPeriodoApi, ClaseVentana> = {
  PAGADO: 'pago',
  VENCIDO: 'debe',
  PARCIAL: 'debe',
  EN_REVISION: 'revision',
  PENDIENTE: 'futuro',
};

export const TEXTO_VENTANA: Record<ClaseVentana, string> = {
  pago: 'Pagó',
  debe: 'Debe',
  revision: 'Por revisar',
  futuro: 'Aún no toca',
};

const IMAGEN: Record<ClaseVentana, number> = {
  pago: require('../../../assets/v6/v_pago.webp'),
  debe: require('../../../assets/v6/v_debe.webp'),
  revision: require('../../../assets/v6/v_revision.webp'),
  futuro: require('../../../assets/v6/v_futuro.webp'),
};
const AZOTEA: number = require('../../../assets/v6/azotea.webp');

/** Un mes. Sin `clase` (fuera del contrato) queda el hueco vacío, para que los meses no se corran. */
export function VentanaMes({ clase, alto = 64 }: { clase: ClaseVentana | null; alto?: number }) {
  return (
    <View
      testID={clase ? `ventana-${clase}` : 'ventana-fuera'}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ height: alto, width: Math.round(alto * 0.85), maxWidth: '100%' }}
    >
      {clase ? (
        <Image source={IMAGEN[clase]} contentFit="contain" style={StyleSheet.absoluteFill} />
      ) : null}
    </View>
  );
}

const ORDEN: readonly ClaseVentana[] = ['pago', 'revision', 'debe', 'futuro'];

/** Qué significa cada ventana. `textos` cambia las palabras para el inquilino; `clases`, las que salen. */
export function LeyendaVentanas({
  textos = TEXTO_VENTANA,
  clases = ORDEN,
}: {
  textos?: Record<ClaseVentana, string>;
  clases?: readonly ClaseVentana[];
}) {
  return (
    <View testID="leyenda-ventanas" style={estilos.leyenda}>
      {ORDEN.filter((clase) => clases.includes(clase)).map((clase) => (
        <View key={clase} style={estilos.itemLeyenda}>
          <VentanaMes clase={clase} alto={32} />
          <Text style={estilos.textoLeyenda}>{textos[clase]}</Text>
        </View>
      ))}
    </View>
  );
}

/** El cielo, la azotea, el muro con lo que lleve adentro y el andén. Va de lado a lado. */
export function Edificio({ children, testID = 'edificio' }: { children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={estilos.cielo}>
      <Image
        source={AZOTEA}
        accessible={false}
        contentFit="fill"
        style={estilos.azotea}
      />
      <View style={estilos.muro}>
        <LinearGradient
          pointerEvents="none"
          colors={['rgba(0,0,0,0.12)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.14)']}
          locations={[0, 0.09, 0.91, 1]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={StyleSheet.absoluteFill}
        />
        {children}
      </View>
      <View style={estilos.anden} />
    </View>
  );
}

const estilos = StyleSheet.create({
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  itemLeyenda: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoLeyenda: { ...tipografiaV6.chica, flexShrink: 1, color: c.tinta },
  cielo: {
    marginHorizontal: -v6.medidas.margen,
    paddingHorizontal: v6.medidas.margen,
    paddingTop: 22,
    backgroundColor: c.cielo,
  },
  // El techo sobresale 7 a cada lado del muro y lo pisa 9 (medidas de la maqueta).
  azotea: { marginHorizontal: -7, marginBottom: -9, aspectRatio: 856 / 250, zIndex: 1 },
  muro: { paddingTop: 16, backgroundColor: c.edificio },
  anden: { height: 16, marginHorizontal: -v6.medidas.margen, backgroundColor: c.anden },
});
