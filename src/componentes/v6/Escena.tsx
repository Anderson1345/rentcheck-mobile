// El edificio de los pagos: cada ventana es un mes y la luz dice cómo va. Es un calendario, no el retrato del
// inmueble: siempre es el mismo edificio. En Pagos cada ventana es una persona. El estado va dicho en cada etiqueta.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { EstadoPeriodoApi } from '../../api/contratos';
import { tipografiaV6, v6 } from '../../tema';
import { useEspacioJusto } from './useEspacioJusto';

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
const MURO: number = require('../../../assets/v6/muro.webp');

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

/** El ladrillo mide siempre lo mismo (216 por 150), sin estirarse. `resizeMode="repeat"` no respeta la densidad en Android. */
const LADRILLO = { ancho: 216, alto: 150 } as const;

function Ladrillo() {
  const [{ ancho, alto }, setMedida] = useState({ ancho: 0, alto: 0 });
  const columnas = Math.ceil(ancho / LADRILLO.ancho);
  const filas = Math.ceil(alto / LADRILLO.alto);
  return (
    <View
      testID="ladrillo"
      pointerEvents="none"
      style={estilos.ladrillo}
      onLayout={({ nativeEvent: { layout } }) => setMedida({ ancho: layout.width, alto: layout.height })}
    >
      {Array.from({ length: columnas * filas }, (_, i) => (
        <Image
          key={i}
          source={MURO}
          accessible={false}
          contentFit="fill"
          style={{
            position: 'absolute',
            left: (i % columnas) * LADRILLO.ancho,
            top: Math.floor(i / columnas) * LADRILLO.alto,
            width: LADRILLO.ancho,
            height: LADRILLO.alto,
          }}
        />
      ))}
      <LinearGradient
        colors={['rgba(0,0,0,0.16)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.2)']}
        locations={[0, 0.07, 0.93, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={StyleSheet.absoluteFill}
      />
    </View>
  );
}

/** El cielo, la azotea, el muro de ladrillo con lo que lleve adentro y el andén. Va de lado a lado. */
export function Edificio({ children, testID = 'edificio' }: { children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={estilos.cielo}>
      <Image source={AZOTEA} accessible={false} contentFit="fill" style={estilos.azotea} />
      <View style={estilos.muro}>
        <Ladrillo />
        {children}
      </View>
      <View style={estilos.anden} />
    </View>
  );
}

/** Un vistazo a varios meses: las ventanas pequeñas sobre el muro, de a seis. Lo que se lee va debajo, en palabras. */
export function FranjaDeVentanas({
  ventanas,
}: {
  ventanas: readonly { clave: string; clase: ClaseVentana; etiqueta: string }[];
}) {
  if (ventanas.length === 0) return null;
  return (
    <View testID="franja-ventanas" style={estilos.franja}>
      <Ladrillo />
      {ventanas.map((v) => (
        <View key={v.clave} accessible accessibilityLabel={v.etiqueta} style={estilos.enFranja}>
          <VentanaMes clase={v.clase} alto={50} />
        </View>
      ))}
    </View>
  );
}

export interface VentanaDeFachada {
  clave: string;
  /** «octubre», «Julián». Va en la losa. */
  nombre: string;
  clase: ClaseVentana;
  /** Debajo del nombre («Debe 3 meses»). Si no va, el estado se dice solo en voz alta. */
  estado?: string;
  /** Lo que se dice en voz alta si el nombre de la losa va recortado. */
  etiqueta?: string;
}

interface PropsFachada {
  ventanas: readonly VentanaDeFachada[];
  /** Con él, cada ventana es un botón. */
  onElegir?: (clave: string) => void;
  /** La que está puesta: su losa va en ámbar. */
  elegida?: string;
  /** Cómo se dice cada estado; quien vive ahí lo lee en segunda persona. */
  textos?: Record<ClaseVentana, string>;
  /** El comienzo del testID de cada ventana. */
  prefijo?: string;
  /** Lo que sigue, solo para completar la fila (los meses que no han llegado). `null`: ya no hay más. */
  siguientes?: (i: number) => string | null;
}

const TONO_VENTANA: Record<ClaseVentana, string> = {
  pago: c.verde,
  debe: c.rojo,
  revision: c.azul,
  futuro: c.apoyo,
};

/** El edificio con una ventana por persona o por mes, y debajo la losa con los nombres. De a tres; de a dos con letra grande. */
export function Fachada({ ventanas, onElegir, elegida, textos = TEXTO_VENTANA, prefijo = 'mes', siguientes }: PropsFachada) {
  const porFila = useEspacioJusto() ? 2 : 3;
  const faltan = (porFila - (ventanas.length % porFila)) % porFila;
  const relleno = siguientes
    ? Array.from({ length: faltan }, (_, i) => siguientes(i)).filter((n): n is string => n !== null)
    : [];
  const todas: (VentanaDeFachada & { relleno?: boolean })[] = [
    ...ventanas,
    ...relleno.map((nombre) => ({ clave: `sigue-${nombre}`, nombre, clase: 'futuro' as const, relleno: true })),
  ];
  const filas = Array.from({ length: Math.ceil(todas.length / porFila) }, (_, i) =>
    todas.slice(i * porFila, (i + 1) * porFila),
  );
  return (
    <Edificio>
      <View testID="fachada" style={estilos.fachada}>
        {filas.map((fila) => (
          <View key={fila[0].clave} style={estilos.piso}>
            {fila.map((v) => {
              const puesta = v.clave === elegida;
              const etiqueta = v.etiqueta ?? (v.estado ? `${v.nombre}, ${v.estado}` : `${v.nombre}: ${textos[v.clase]}`);
              const contenido = (
                <>
                  <VentanaMes clase={v.clase} alto={102} />
                  <LinearGradient
                    colors={puesta ? ['#FFD36F', c.ambar] : [c.losa, c.losaSombra]}
                    style={estilos.losa}
                  >
                    <Text maxFontSizeMultiplier={1.6} style={estilos.nombre}>
                      {v.nombre}
                    </Text>
                    {v.estado ? (
                      <Text style={[estilos.estado, { color: TONO_VENTANA[v.clase] }]}>{v.estado}</Text>
                    ) : null}
                  </LinearGradient>
                </>
              );
              return onElegir && !v.relleno ? (
                <Pressable
                  key={v.clave}
                  testID={`${prefijo}-${v.clave}`}
                  accessibilityRole="button"
                  accessibilityLabel={etiqueta}
                  accessibilityState={elegida === undefined ? undefined : { selected: puesta }}
                  onPress={() => onElegir(v.clave)}
                  style={({ pressed }) => [estilos.ventana, pressed && estilos.presionada]}
                >
                  {contenido}
                </Pressable>
              ) : (
                <View key={v.clave} accessible accessibilityLabel={etiqueta} style={estilos.ventana}>
                  {contenido}
                </View>
              );
            })}
            {/* La losa sigue hasta el final del muro aunque falten ventanas. */}
            {Array.from({ length: porFila - fila.length }, (_, i) => (
              <View key={`hueco-${i}`} style={[estilos.ventana, estilos.hueco]}>
                <LinearGradient colors={[c.losa, c.losaSombra]} style={estilos.losaVacia} />
              </View>
            ))}
          </View>
        ))}
      </View>
    </Edificio>
  );
}

const estilos = StyleSheet.create({
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 8 },
  itemLeyenda: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 6 },
  textoLeyenda: { ...tipografiaV6.chica, flexShrink: 1, color: c.tinta },
  cielo: {
    marginHorizontal: -v6.medidas.margen,
    paddingHorizontal: v6.medidas.margen,
    paddingTop: 6,
    backgroundColor: c.cielo,
  },
  // El techo sobresale 8 a cada lado del muro y lo pisa 3.
  azotea: { marginHorizontal: -8, marginBottom: -3, aspectRatio: 1263 / 290, zIndex: 1 },
  muro: { backgroundColor: '#8A4A35' },
  franja: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 10,
    paddingVertical: 14,
    paddingHorizontal: 8,
    borderRadius: 18,
    overflow: 'hidden',
    backgroundColor: '#8A4A35',
  },
  enFranja: { width: '16.66%', alignItems: 'center' },
  ladrillo: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  anden: { height: 14, marginHorizontal: -v6.medidas.margen, backgroundColor: '#B0ABA0' },
  fachada: {},
  piso: { flexDirection: 'row' },
  ventana: { flex: 1, minWidth: 0, alignItems: 'center', paddingTop: 12 },
  hueco: { justifyContent: 'flex-end' },
  presionada: { opacity: 0.7 },
  losa: {
    flexGrow: 1,
    alignSelf: 'stretch',
    justifyContent: 'center',
    minHeight: 36,
    marginTop: 2,
    paddingHorizontal: 3,
    paddingTop: 6,
    paddingBottom: 7,
    boxShadow: '0 5px 5px -2px rgba(0,0,0,0.42)',
  },
  losaVacia: { alignSelf: 'stretch', height: 36 },
  nombre: { ...tipografiaV6.etiqueta, lineHeight: 21, textAlign: 'center', color: c.tinta },
  estado: { ...tipografiaV6.chica, lineHeight: 18, marginTop: 1, textAlign: 'center', fontFamily: tipografiaV6.etiqueta.fontFamily },
});
