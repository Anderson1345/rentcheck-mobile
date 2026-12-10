import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { fuentes, v2, v5 } from '../../tema';
import { Rayado } from './Rayado';
import { useReducirMovimiento } from './useReducirMovimiento';

/**
 * Estado que marca el glifo (LEEME §1, «un color = un significado»):
 * - pagado: ámbar (pagado / al día / ocupado);
 * - revision: rayado (en revisión);
 * - sinReportar: solo contorno de tinta (sin reportar / por pagar);
 * - mora: ladrillo (vencido);
 * - libre: contorno tenue (unidad disponible, sin actividad).
 * Nuevos en la v5:
 * - parcial: mitad inferior ámbar (lo aprobado no completa el mes);
 * - fuera: borde punteado (mes fuera del contrato);
 * - rechazado: contorno ladrillo con «×». SOLO en listas de comprobantes: nunca pinta un mes.
 */
export type EstadoVentana =
  | 'pagado'
  | 'revision'
  | 'sinReportar'
  | 'mora'
  | 'libre'
  | 'parcial'
  | 'fuera'
  | 'rechazado';

/**
 * Medidas del glifo: 12×15 en listas, 10×13 en la barra inferior, 14×18 en encabezados, 22×28 en la
 * elección de rol. La v5 suma 22×29 (cuaderno compacto), 30×40 (frase de estado) y 34×46 (cuaderno).
 */
export const MEDIDAS_VENTANA = {
  lista: { ancho: 12, alto: 15 },
  barra: { ancho: 10, alto: 13 },
  encabezado: { ancho: 14, alto: 18 },
  /** Selector de la elección de rol (Acceso): 22×28. */
  seleccion: { ancho: 22, alto: 28 },
  resumen: { ancho: 22, alto: 29 },
  estado: { ancho: 30, alto: 40 },
  libro: { ancho: 34, alto: 46 },
} as const;

export type TamanoVentana = keyof typeof MEDIDAS_VENTANA;

/** Cómo se dice cada estado en voz alta («Diciembre: pagado»). */
export const NOMBRE_ESTADO_VENTANA: Record<EstadoVentana, string> = {
  pagado: 'pagado',
  revision: 'en revisión',
  parcial: 'pago parcial',
  sinReportar: 'por pagar',
  mora: 'vencido',
  fuera: 'fuera del contrato',
  libre: 'disponible',
  rechazado: 'comprobante rechazado',
};

interface Props {
  estado: EstadoVentana;
  tamano?: TamanoVentana;
  /** Brillo ámbar (pestaña activa, ventana recién encendida). Solo tiene efecto con `pagado`. */
  brillo?: boolean;
  /** Dibuja el signo de la v5 dentro: ✓ en `pagado` y «!» en `mora`. */
  marca?: boolean;
  /** Mes o unidad que representa: se lee «Diciembre: pagado». */
  periodo?: string;
  /** Al cambiar de estado, el nuevo relleno sube de abajo arriba (600 ms). */
  animarCambio?: boolean;
  /** Si el glifo dice algo por sí solo (sin texto al lado) se lee con este texto; si no, se oculta. */
  accessibilityLabel?: string;
  style?: ViewStyle;
  testID?: string;
}

/** Forma de la ventana: arco arriba (radio ancho/2) y esquinas casi rectas abajo (2). */
export function formaVentana(ancho: number, alto: number): ViewStyle {
  return {
    width: ancho,
    height: alto,
    borderTopLeftRadius: ancho / 2,
    borderTopRightRadius: ancho / 2,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  };
}

const OCULTA = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

/** Transición en curso: de qué estado venimos y cuánto lleva el relleno. */
interface Cambio {
  estado: EstadoVentana;
  anterior: EstadoVentana | null;
  progreso: Animated.Value | null;
}

/**
 * El glifo de ventana: rectángulo con arco arriba que marca el estado de un pago, unidad, contrato o
 * paso en listas, barra inferior y encabezados. El estado siempre se dice también con texto en la fila
 * que lo acompaña; el glifo es el símbolo, no el único aviso.
 */
export function Ventana({
  estado,
  tamano = 'lista',
  brillo = false,
  marca = false,
  periodo,
  animarCambio = false,
  accessibilityLabel,
  style,
  testID,
}: Props) {
  const { ancho, alto } = MEDIDAS_VENTANA[tamano];
  const reducir = useReducirMovimiento();
  const [cambio, setCambio] = useState<Cambio>({ estado, anterior: null, progreso: null });

  // Ajuste durante el render (sin efecto): así nunca se pinta el estado nuevo antes de empezar a subir.
  if (cambio.estado !== estado) {
    setCambio(
      animarCambio && !reducir
        ? { estado, anterior: cambio.estado, progreso: new Animated.Value(0) }
        : { estado, anterior: null, progreso: null },
    );
  }

  useEffect(() => {
    if (!cambio.progreso) return undefined;
    const animacion = Animated.timing(cambio.progreso, {
      toValue: 1,
      duration: 600,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    animacion.start(({ finished }) => {
      if (finished) setCambio((actual) => ({ ...actual, anterior: null, progreso: null }));
    });
    return () => animacion.stop();
  }, [cambio.progreso]);

  const etiqueta =
    accessibilityLabel ?? (periodo ? `${periodo}: ${NOMBRE_ESTADO_VENTANA[estado]}` : undefined);
  const accesible = etiqueta
    ? ({ accessible: true, accessibilityRole: 'image', accessibilityLabel: etiqueta } as const)
    : OCULTA;
  const medidas = { ancho, alto, brillo, marca };

  const { anterior, progreso } = cambio;
  if (anterior && progreso) {
    // Cada capa va en un recorte que se desplaza y, dentro, se contrarresta el desplazamiento: la
    // ventana no se mueve, solo avanza la línea de llenado (todo con transformaciones nativas).
    const subir = (desde: number, hasta: number) => ({
      transform: [{ translateY: progreso.interpolate({ inputRange: [0, 1], outputRange: [desde, hasta] }) }],
    });
    return (
      <View
        {...accesible}
        testID="ventana-relleno"
        style={[estilos.fijo, { width: ancho, height: alto }, style]}
      >
        <Animated.View style={[StyleSheet.absoluteFill, estilos.recorte, subir(0, -alto)]}>
          <Animated.View style={subir(0, alto)}>
            <Glifo estado={anterior} {...medidas} />
          </Animated.View>
        </Animated.View>
        <Animated.View style={[StyleSheet.absoluteFill, estilos.recorte, subir(alto, 0)]}>
          <Animated.View style={subir(-alto, 0)}>
            <Glifo estado={estado} {...medidas} />
          </Animated.View>
        </Animated.View>
      </View>
    );
  }

  return <Glifo estado={estado} {...medidas} accesible={accesible} style={style} testID={testID} />;
}

interface PropsGlifo {
  estado: EstadoVentana;
  ancho: number;
  alto: number;
  brillo: boolean;
  marca: boolean;
  accesible?: object;
  style?: ViewStyle;
  testID?: string;
}

/** La ventana quieta en un estado. */
function Glifo({
  estado,
  ancho,
  alto,
  brillo,
  marca,
  accesible = OCULTA,
  style,
  testID,
}: PropsGlifo) {
  const forma = formaVentana(ancho, alto);
  const id = testID ?? `ventana-${estado}`;

  if (estado === 'revision') {
    return (
      <View {...accesible} testID={id} style={estilos.fijo}>
        <Rayado style={[forma, style]} />
      </View>
    );
  }

  const signo = estado === 'rechazado' ? SIGNOS.rechazado : marca ? SIGNOS[estado] : undefined;
  const cuerpo = Math.max(8, Math.round(ancho * 0.42));
  return (
    <View
      {...accesible}
      testID={id}
      style={[
        estilos.fijo,
        forma,
        RELLENO[estado],
        estado === 'pagado' && brillo && estilos.brillo,
        signo !== undefined && [estilos.conSigno, { paddingBottom: Math.round(alto * 0.1) }],
        style,
      ]}
    >
      {estado === 'parcial' ? <View testID="ventana-mitad" style={estilos.mitad} /> : null}
      {signo ? (
        <Text
          allowFontScaling={false}
          style={{
            fontFamily: fuentes.extranegrita,
            fontSize: cuerpo,
            lineHeight: cuerpo + 2,
            color: signo.color,
          }}
        >
          {signo.texto}
        </Text>
      ) : null}
    </View>
  );
}

const SIGNOS: Partial<Record<EstadoVentana, { texto: string; color: string }>> & {
  rechazado: { texto: string; color: string };
} = {
  pagado: { texto: '✓', color: v5.colores.pagadoTexto },
  mora: { texto: '!', color: '#FFFFFF' },
  rechazado: { texto: '×', color: v5.colores.ladrilloTexto },
};

const RELLENO: Record<Exclude<EstadoVentana, 'revision'>, ViewStyle> = {
  pagado: { backgroundColor: v2.colores.ambar },
  sinReportar: { borderWidth: v2.medidas.lineaGruesa, borderColor: v2.colores.tinta },
  mora: { backgroundColor: v2.colores.ladrillo },
  libre: { borderWidth: v2.medidas.lineaGruesa, borderColor: v2.colores.contornoSuave },
  parcial: {
    borderWidth: v2.medidas.lineaGruesa,
    borderColor: v5.colores.sello,
    overflow: 'hidden',
  },
  fuera: {
    borderWidth: v2.medidas.lineaGruesa,
    borderStyle: 'dashed',
    borderColor: v5.colores.bordeFuera,
  },
  rechazado: { borderWidth: 2, borderColor: v5.colores.ladrillo },
};

const estilos = StyleSheet.create({
  fijo: { flexShrink: 0 },
  brillo: { boxShadow: v2.brillos.ambar },
  conSigno: { alignItems: 'center', justifyContent: 'flex-end' },
  mitad: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: '50%',
    backgroundColor: v5.colores.ambar,
  },
  recorte: { overflow: 'hidden' },
});
