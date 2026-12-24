// Una columna por mes, en pesos: lo recibido (azul), la marca del mismo mes del año anterior (gris) y el promedio
// (punteado). Tocar un mes lo elige; arrastrar de lado los recorre sin frenar el desplazamiento de la pantalla.
import { useRef } from 'react';
import {
  type GestureResponderEvent,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewInstance,
} from 'react-native';

import { millonesCortos, pasoDelEje, promedioDeCerrados } from '../../../inicio/ingresos';
import type { MesIngreso } from '../../../panel/ingresos';
import { etiquetaMesCorto, mesYAnio } from '../../../panel/presentacion';
import { tipografiaV6, v6 } from '../../../tema';
import { centavosAPesosTexto } from '../../../utilidades/dinero';

const c = v6.colores;
const ALTO = 236;
const PIE = 30;
/** Con más meses que estos solo cabe la inicial. */
const MESES_CON_NOMBRE = 6;
/** Cuánto hay que mover el dedo de lado para que sea un arrastre y no un toque. */
const UMBRAL = 8;

export interface Columna {
  clave: string;
  /** «ene»: con muchos meses solo se ve la inicial. */
  corto: string;
  centavos: number;
  /** El mismo mes del año anterior; null si no se sabe. */
  anteriorCentavos: number | null;
  /** Lo que lee el lector de pantalla. */
  descripcion: string;
}

interface PropsColumnas {
  columnas: readonly Columna[];
  elegida: string | null;
  /** Tocar la columna ya elegida la suelta (null). */
  onElegir: (clave: string | null) => void;
  /** Qué son la columna y la marca («2026» y «2025»). */
  nombres: { actual: string; anterior: string };
  promedio?: number | null;
  testID?: string;
}

export function ColumnasPorMes({
  columnas,
  elegida,
  onElegir,
  nombres,
  promedio = null,
  testID,
}: PropsColumnas) {
  const zona = useRef<ViewInstance>(null);
  const inicio = useRef({ x: 0, y: 0 });
  const caja = useRef({ x: 0, ancho: 0 });

  const paso = pasoDelEje(
    columnas.map((m) => ({ ingresosCentavos: m.centavos, anteriorCentavos: m.anteriorCentavos })),
  );
  const alto = (centavos: number) => `${(centavos / (paso * 2)) * 100}%` as const;
  const conAnterior = columnas.some((m) => m.anteriorCentavos !== null);
  const cortas = columnas.length > MESES_CON_NOMBRE;

  function elegirEn(pageX: number) {
    const { x, ancho } = caja.current;
    if (ancho <= 0) return;
    const i = Math.floor(((pageX - x) / ancho) * columnas.length);
    const { clave } = columnas[Math.min(columnas.length - 1, Math.max(0, i))];
    if (clave !== elegida) onElegir(clave);
  }

  function esArrastre(e: GestureResponderEvent): boolean {
    const dx = Math.abs(e.nativeEvent.pageX - inicio.current.x);
    const dy = Math.abs(e.nativeEvent.pageY - inicio.current.y);
    return dx > UMBRAL && dx > dy * 1.5;
  }

  return (
    <View testID={testID} style={estilos.grupo}>
      <View style={estilos.marco}>
        <View
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={estilos.ejes}
        >
          {[2, 1, 0].map((n) => (
            <Text
              key={n}
              maxFontSizeMultiplier={1.15}
              numberOfLines={1}
              style={[estilos.eje, { bottom: `${n * 50}%` }]}
            >
              {millonesCortos(paso * n)}
            </Text>
          ))}
        </View>
        <View
          ref={zona}
          testID="zona-grafica"
          onStartShouldSetResponderCapture={(e) => {
            inicio.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY };
            zona.current?.measureInWindow((x, _y, ancho) => {
              caja.current = { x, ancho };
            });
            return false;
          }}
          onMoveShouldSetResponderCapture={esArrastre}
          onResponderGrant={(e) => elegirEn(e.nativeEvent.pageX)}
          onResponderMove={(e) => elegirEn(e.nativeEvent.pageX)}
          onResponderTerminationRequest={() => false}
          style={estilos.zona}
        >
          {[0, 1, 2].map((n) => (
            <View key={n} pointerEvents="none" style={[estilos.guia, { bottom: `${n * 50}%` }]} />
          ))}
          {columnas.map((m) => {
            const sel = m.clave === elegida;
            return (
              <Pressable
                key={m.clave}
                testID="barra-mes"
                accessibilityRole="button"
                accessibilityLabel={m.descripcion}
                accessibilityState={{ selected: sel }}
                onPress={() => onElegir(sel ? null : m.clave)}
                style={estilos.columna}
              >
                <View
                  style={[
                    estilos.barra,
                    { height: alto(m.centavos) },
                    elegida !== null && !sel && estilos.apagada,
                  ]}
                />
                {m.anteriorCentavos ? (
                  <View
                    testID="marca-anterior"
                    style={[estilos.anterior, { bottom: alto(m.anteriorCentavos) }]}
                  />
                ) : null}
                <View style={[estilos.etiqueta, sel && estilos.etiquetaElegida]}>
                  <Text
                    maxFontSizeMultiplier={1.15}
                    numberOfLines={1}
                    style={[estilos.mes, sel && { color: c.sobreTinta }]}
                  >
                    {cortas ? m.corto.charAt(0).toUpperCase() : m.corto}
                  </Text>
                </View>
              </Pressable>
            );
          })}
          {promedio !== null ? (
            <View
              testID="linea-promedio"
              pointerEvents="none"
              style={[estilos.promedio, { bottom: alto(promedio) }]}
            />
          ) : null}
        </View>
      </View>
      <View style={estilos.leyenda}>
        <View style={estilos.clave}>
          <View style={estilos.muestraBarra} />
          <Text style={estilos.textoClave}>{nombres.actual}</Text>
        </View>
        {conAnterior ? (
          <View style={estilos.clave}>
            <View style={estilos.muestraAnterior} />
            <Text style={estilos.textoClave}>{nombres.anterior}</Text>
          </View>
        ) : null}
        {promedio !== null ? (
          <View style={estilos.clave}>
            <View style={estilos.muestraPromedio} />
            <Text style={estilos.textoClave}>{`Promedio ${millonesCortos(promedio)}`}</Text>
          </View>
        ) : null}
      </View>
    </View>
  );
}

interface Props {
  meses: readonly MesIngreso[];
  elegido: string | null;
  /** Tocar el mes ya elegido lo suelta (null). */
  onElegir: (mes: string | null) => void;
}

function descripcion(m: MesIngreso): string {
  const antes =
    m.anteriorCentavos === null
      ? ''
      : `. Hace un año, ${centavosAPesosTexto(m.anteriorCentavos)}`;
  return `${mesYAnio(m.mes)}${m.enCurso ? ', en curso' : ''}: ${centavosAPesosTexto(m.ingresosCentavos)}${antes}`;
}

/** La gráfica de Ingresos, con los meses del Panel. */
export function GraficaMeses({ meses, elegido, onElegir }: Props) {
  const anios = [...new Set(meses.map((m) => m.mes.slice(0, 4)))];
  return (
    <ColumnasPorMes
      testID="grafica-ingresos"
      columnas={meses.map((m) => ({
        clave: m.mes,
        corto: etiquetaMesCorto(m.mes),
        centavos: m.ingresosCentavos,
        anteriorCentavos: m.anteriorCentavos,
        descripcion: descripcion(m),
      }))}
      elegida={elegido}
      onElegir={onElegir}
      promedio={promedioDeCerrados(meses)}
      nombres={
        anios.length === 1
          ? { actual: anios[0], anterior: String(Number(anios[0]) - 1) }
          : { actual: 'Lo recibido', anterior: 'Hace un año' }
      }
    />
  );
}

const estilos = StyleSheet.create({
  grupo: { gap: 14 },
  marco: { flexDirection: 'row', height: ALTO, paddingTop: 12, paddingBottom: PIE },
  ejes: { width: 56 },
  eje: { ...tipografiaV6.chica, position: 'absolute', left: 0, marginBottom: -10, color: c.apoyo },
  zona: { flex: 1, flexDirection: 'row' },
  guia: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: c.guia },
  columna: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  barra: {
    width: '72%',
    maxWidth: 22,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    backgroundColor: c.dato,
  },
  apagada: { opacity: 0.32 },
  anterior: {
    position: 'absolute',
    width: '92%',
    maxWidth: 28,
    height: 6,
    marginBottom: -3,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: c.fondo,
    backgroundColor: c.anterior,
  },
  promedio: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: c.promedio,
  },
  etiqueta: {
    position: 'absolute',
    bottom: -PIE + 2,
    height: 24,
    minWidth: 22,
    paddingHorizontal: 4,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etiquetaElegida: { backgroundColor: c.tinta },
  mes: { ...tipografiaV6.chica, fontFamily: tipografiaV6.etiqueta.fontFamily, color: c.apoyo },
  leyenda: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 18, rowGap: 6 },
  clave: { flexDirection: 'row', alignItems: 'center', gap: 7 },
  textoClave: { ...tipografiaV6.chica, color: c.apoyo },
  muestraBarra: { width: 12, height: 12, borderRadius: 4, backgroundColor: c.dato },
  muestraAnterior: { width: 16, height: 3, borderRadius: 2, backgroundColor: c.anterior },
  muestraPromedio: {
    width: 18,
    borderTopWidth: 2,
    borderStyle: 'dashed',
    borderColor: c.promedio,
  },
});
