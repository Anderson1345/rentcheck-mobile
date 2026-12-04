import { useEffect, useId, useState } from 'react';
import { Animated, StyleSheet, View, type ViewStyle } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';

import { v2 } from '../../tema';
import { Rayado } from './Rayado';
import { formaVentanaFachada, type VentanaDeFachada } from './ventanasFachada';
import { useReducirMovimiento } from './useReducirMovimiento';

interface Props {
  ancho?: number;
  alto?: number;
  columnas?: number;
  /** Una ventana por unidad, de izquierda a derecha y de arriba abajo. */
  ventanas: readonly VentanaDeFachada[];
  /** Tamaño de cada ventana (por defecto 14 × 18, como en el panel). */
  tamanoVentana?: { ancho: number; alto: number };
  /** Separación entre ventanas: [horizontal, vertical]. */
  separacion?: readonly [number, number];
  /** Relleno del muro: [horizontal, vertical]. */
  relleno?: readonly [number, number];
  radio?: number;
  /** `principal`: ladrillo claro; `lateral`: ladrillo oscuro (edificios de fondo en Acceso). */
  tono?: 'principal' | 'lateral';
  /** Altura de una hilada y de su junta, en px. */
  hilada?: { alto: number; junta: number };
  /** false: las ventanas aparecen encendidas de una vez (pruebas o «reducir movimiento»). */
  animar?: boolean;
  /** Pausa antes de empezar a encender, en milisegundos. */
  retardoInicial?: number;
  accessibilityLabel?: string;
  style?: ViewStyle;
}

const TONOS = {
  principal: { hilada: v2.colores.fachada, junta: v2.colores.fachadaHilada },
  lateral: { hilada: v2.colores.fachadaLateral, junta: v2.colores.fachadaLateralHilada },
} as const;

/**
 * Ilustración de un edificio de ladrillo con una ventana por unidad. Las ventanas «pagado» se encienden de
 * forma escalonada al montar (opacidad del ámbar con brillo); en revisión va rayada, la libre apagada,
 * y sin reportar o en mora con un aro o relleno de brasa. Con «reducir movimiento» aparecen ya encendidas.
 */
export function Fachada({
  ancho = 84,
  alto = 100,
  columnas = 2,
  ventanas,
  tamanoVentana = { ancho: 14, alto: 18 },
  separacion = [8, 9],
  relleno = [16, 12],
  radio = 8,
  tono = 'principal',
  hilada = { alto: 7, junta: 1 },
  animar = true,
  retardoInicial = 100,
  accessibilityLabel,
  style,
}: Props) {
  const reducir = useReducirMovimiento();
  const idPatron = `ladrillo${useId().replace(/\W/g, '')}`;
  const periodo = hilada.alto + hilada.junta;
  const colores = TONOS[tono];
  const filas: VentanaDeFachada[][] = [];
  for (let i = 0; i < ventanas.length; i += columnas) filas.push(ventanas.slice(i, i + columnas));

  return (
    <View
      testID="fachada"
      accessible={accessibilityLabel !== undefined}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityLabel ? 'image' : undefined}
      style={[
        estilos.muro,
        { width: ancho, height: alto, borderTopLeftRadius: radio, borderTopRightRadius: radio },
        style,
      ]}
    >
      <Svg width="100%" height="100%" style={StyleSheet.absoluteFill}>
        <Defs>
          <Pattern
            id={idPatron}
            patternUnits="userSpaceOnUse"
            x={0}
            y={alto % periodo}
            width={periodo}
            height={periodo}
          >
            <Rect x={0} y={0} width={periodo} height={periodo} fill={colores.hilada} />
            <Rect x={0} y={0} width={periodo} height={hilada.junta} fill={colores.junta} />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width="100%" height="100%" fill={`url(#${idPatron})`} />
      </Svg>
      <View style={{ paddingHorizontal: relleno[0], paddingVertical: relleno[1], rowGap: separacion[1] }}>
        {filas.map((fila, f) => (
          <View key={f} style={[estilos.fila, { columnGap: separacion[0] }]}>
            {Array.from({ length: columnas }, (_, c) => {
              const ventana = fila[c];
              return (
                <View key={c} style={estilos.celda}>
                  {ventana ? (
                    <LuzDeVentana
                      ventana={ventana}
                      tamano={tamanoVentana}
                      animar={animar && !reducir}
                      retardo={retardoInicial + (f * columnas + c) * 200}
                    />
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Una ventana de la fachada: apagada de base; si está pagada, el ámbar se enciende con retardo. */
export function LuzDeVentana({
  ventana,
  tamano,
  animar,
  retardo,
}: {
  ventana: VentanaDeFachada;
  tamano: { ancho: number; alto: number };
  animar: boolean;
  retardo: number;
}) {
  const { estado, retardoMs } = typeof ventana === 'string' ? { estado: ventana, retardoMs: undefined } : ventana;
  const forma = formaVentanaFachada(tamano.ancho, tamano.alto);
  const encendida = estado === 'pagado';
  const [opacidad] = useState(() => new Animated.Value(animar && encendida ? 0 : 1));

  useEffect(() => {
    if (!encendida) return undefined;
    if (!animar) {
      opacidad.setValue(1);
      return undefined;
    }
    opacidad.setValue(0);
    const animacion = Animated.timing(opacidad, {
      toValue: 1,
      duration: 700,
      delay: retardoMs ?? retardo,
      useNativeDriver: false,
    });
    animacion.start();
    return () => animacion.stop();
  }, [encendida, animar, retardo, retardoMs, opacidad]);

  if (estado === 'revision') {
    return (
      <View testID="luz-revision" style={forma}>
        <Rayado fondo={v2.colores.ambarSuave} style={forma} />
      </View>
    );
  }
  return (
    <View
      testID={`luz-${estado}`}
      style={[
        forma,
        { backgroundColor: v2.colores.ventanaApagada },
        estado === 'sinReportar' && { boxShadow: `0 0 0 2px ${v2.colores.brasa}` },
        estado === 'mora' && { backgroundColor: v2.colores.brasa, boxShadow: v2.brillos.brasa },
      ]}
    >
      {encendida ? (
        <Animated.View
          testID="luz-encendida"
          style={[StyleSheet.absoluteFill, forma, estilos.luz, { opacity: opacidad }]}
        />
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  muro: { overflow: 'hidden' },
  fila: { flexDirection: 'row' },
  celda: { flex: 1, alignItems: 'center' },
  luz: { backgroundColor: v2.colores.ambar, boxShadow: v2.brillos.ambarFachada },
});
