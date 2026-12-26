// Un acuerdo de pago en una mirada: cada cuota es un escalón y cada escalón es más bajo, porque falta menos. Los estados
// los trae el servidor; el color siempre va dicho en palabras.
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import type { CuotaConEstado } from '../../api/contratos';
import { tipografiaV6, v6 } from '../../tema';
import { Icono } from './Icono';

const c = v6.colores;

export interface Escalon {
  clave: string;
  /** «ene». */
  etiqueta: string;
  /** Lo que se dice en voz alta: «Cuota 1, $550.000, el 5 de enero». */
  descripcion: string;
  /** Sin él, es una propuesta: todavía no se paga nada. */
  estado?: CuotaConEstado['estado'];
}

const ASPECTO: Record<CuotaConEstado['estado'], { fondo: string; texto: string }> = {
  PAGADO: { fondo: c.verde, texto: 'pagada' },
  EN_REVISION: { fondo: c.datoSuave, texto: 'por revisar' },
  PENDIENTE: { fondo: c.dato, texto: 'por pagar' },
  PARCIAL: { fondo: c.dato, texto: 'pagada en parte' },
  VENCIDO: { fondo: c.rojo, texto: 'vencida' },
};

/** Más que estas por fila y los nombres no caben: siguen en otra. */
const POR_FILA = 6;
const ALTO = { mayor: 100, menor: 26 } as const;

export function EscaleraDeCuotas({ cuotas }: { cuotas: readonly Escalon[] }) {
  const { fontScale } = useWindowDimensions();
  if (cuotas.length === 0) return null;
  const porFila = fontScale > 1.25 ? 4 : POR_FILA;
  // Con muchas cuotas, escalones más bajos: que se vea completa sin llenar la pantalla.
  const mayor = cuotas.length > porFila * 2 ? 60 : ALTO.mayor;
  const paso = cuotas.length > 1 ? (mayor - ALTO.menor) / (cuotas.length - 1) : 0;
  const filas = Array.from({ length: Math.ceil(cuotas.length / porFila) }, (_, i) =>
    cuotas.slice(i * porFila, (i + 1) * porFila),
  );
  return (
    <View testID="escalera-cuotas" style={estilos.escalera}>
      {filas.map((fila, f) => (
        <View key={fila[0].clave} style={estilos.fila}>
          {fila.map((e, i) => {
            const aspecto = e.estado ? ASPECTO[e.estado] : null;
            const puesto = f * porFila + i;
            return (
              <View
                key={e.clave}
                testID={`escalon-${puesto + 1}`}
                accessible
                accessibilityLabel={[e.descripcion, aspecto?.texto].filter(Boolean).join(', ')}
                style={estilos.puesto}
              >
                <View
                  style={[
                    estilos.escalon,
                    { height: mayor - paso * puesto, backgroundColor: aspecto?.fondo ?? c.dato },
                  ]}
                >
                  {e.estado === 'PAGADO' ? (
                    <Icono nombre="visto" tamano={20} color={c.sobreTinta} />
                  ) : null}
                </View>
                <Text numberOfLines={1} maxFontSizeMultiplier={1.6} style={estilos.nombre}>
                  {e.etiqueta}
                </Text>
              </View>
            );
          })}
          {/* Los puestos que faltan: los escalones no cambian de ancho en la última fila. */}
          {filas.length > 1
            ? Array.from({ length: porFila - fila.length }, (_, i) => (
                <View key={`hueco-${i}`} style={estilos.puesto} />
              ))
            : null}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  escalera: { gap: 14 },
  fila: { flexDirection: 'row', alignItems: 'flex-end', gap: 6 },
  puesto: { flex: 1, minWidth: 0, gap: 6 },
  escalon: {
    alignItems: 'center',
    justifyContent: 'center',
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    borderRadius: 3,
  },
  nombre: { ...tipografiaV6.chica, textAlign: 'center', color: c.tinta },
});
