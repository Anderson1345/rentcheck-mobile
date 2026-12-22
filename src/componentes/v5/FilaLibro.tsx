import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '../../tema';
import { type EstadoVentana, MEDIDAS_VENTANA, Ventana } from '../v2/Ventana';
import { useReducirMovimiento } from '../v2/useReducirMovimiento';
import { Cifra } from './Cifra';
import { IconoV5 } from './iconos/IconoV5';

interface Props {
  /** Estado de la ventana del margen. */
  ventana: EstadoVentana;
  tamanoVentana?: 'resumen' | 'libro';
  mes: string;
  /** El estado en palabras («Pagado», «En revisión»). */
  estado: string;
  /** Ya formateado en pesos. */
  monto?: string;
  /** Bajo el monto o en su lugar («5 nov», «Recibo»). */
  nota?: string;
  /** Detalle que se abre debajo de la fila. Sin él la fila no es expandible. */
  children?: ReactNode;
  /** Controlada desde fuera (un solo mes abierto a la vez). */
  abierta?: boolean;
  abiertaInicial?: boolean;
  onCambiar?: (abierta: boolean) => void;
  /** Fila de navegación: sin detalle, abre otra pantalla (se anuncia como enlace, no como expandible). */
  onPress?: () => void;
  /** La ventana se rellena al cambiar de estado. */
  animarCambio?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

const COLOR_ESTADO: Partial<Record<EstadoVentana, string>> = {
  pagado: v5.colores.pagadoTexto,
  parcial: v5.colores.pagadoTexto,
  mora: v5.colores.ladrilloTexto,
  rechazado: v5.colores.ladrilloTexto,
};

/** Un renglón del cuaderno de pagos: ventana al margen, mes, estado y monto; se expande en el sitio. */
export function FilaLibro({
  ventana,
  tamanoVentana = 'libro',
  mes,
  estado,
  monto,
  nota,
  children,
  abierta,
  abiertaInicial = false,
  onCambiar,
  onPress,
  animarCambio,
  accessibilityLabel,
  testID,
}: Props) {
  const expandible = children !== undefined && children !== null && children !== false;
  const [abiertaPropia, setAbiertaPropia] = useState(abiertaInicial);
  const estaAbierta = expandible && (abierta ?? abiertaPropia);

  const reducir = useReducirMovimiento();
  const [giro] = useState(() => new Animated.Value(estaAbierta ? 1 : 0));
  const anterior = useRef(estaAbierta);
  useEffect(() => {
    if (anterior.current === estaAbierta) return;
    anterior.current = estaAbierta;
    const destino = estaAbierta ? 1 : 0;
    if (reducir) {
      giro.setValue(destino);
      return;
    }
    Animated.timing(giro, { toValue: destino, duration: 200, useNativeDriver: true }).start();
  }, [estaAbierta, reducir, giro]);

  function alTocar() {
    if (!expandible) {
      onPress?.();
      return;
    }
    if (abierta === undefined) setAbiertaPropia(!estaAbierta);
    onCambiar?.(!estaAbierta);
  }

  const tocable = expandible || onPress !== undefined;
  const etiqueta =
    accessibilityLabel ??
    [estado ? `${mes}: ${estado}` : mes, monto, nota].filter(Boolean).join(', ');
  const contenido = (
    <>
      <Ventana estado={ventana} tamano={tamanoVentana} marca animarCambio={animarCambio} />
      <View style={estilos.textos}>
        <Text style={estilos.mes}>{mes}</Text>
        {estado ? (
          <Text style={[estilos.estado, { color: COLOR_ESTADO[ventana] ?? v5.colores.texto }]}>
            {estado}
          </Text>
        ) : null}
      </View>
      <View style={estilos.derecha}>
        {monto ? (
          <Cifra tamano={15} fuerte>
            {monto}
          </Cifra>
        ) : null}
        {nota ? <Text style={estilos.nota}>{nota}</Text> : null}
      </View>
      {tocable ? (
        <Animated.View
          style={{
            transform: [
              { rotate: giro.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '90deg'] }) },
            ],
          }}
        >
          <IconoV5 nombre="adelante" tamano={18} />
        </Animated.View>
      ) : null}
    </>
  );

  return (
    <View style={estilos.renglon}>
      {tocable ? (
        <Pressable
          testID={testID}
          accessibilityRole={expandible ? 'button' : 'link'}
          accessibilityLabel={etiqueta}
          accessibilityState={expandible ? { expanded: estaAbierta } : undefined}
          onPress={alTocar}
          style={estilos.fila}
        >
          {contenido}
        </Pressable>
      ) : (
        <View testID={testID} accessible accessibilityLabel={etiqueta} style={estilos.fila}>
          {contenido}
        </View>
      )}
      {estaAbierta ? (
        <View
          style={[estilos.detalle, { marginLeft: MEDIDAS_VENTANA[tamanoVentana].ancho + ENTRE }]}
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}

const ENTRE = 14;

const estilos = StyleSheet.create({
  renglon: { borderTopWidth: 1, borderTopColor: v5.colores.divisor },
  fila: { flexDirection: 'row', alignItems: 'center', gap: ENTRE, minHeight: 72, paddingVertical: 10 },
  textos: { flex: 1, minWidth: 0 },
  mes: { fontFamily: fuentes.extranegrita, fontSize: 17, color: v5.colores.tinta },
  estado: { fontFamily: fuentes.negrita, fontSize: 14 },
  derecha: { alignItems: 'flex-end' },
  nota: { fontFamily: fuentes.negrita, fontSize: 13, color: v5.colores.texto },
  detalle: { paddingBottom: 16, gap: 10 },
});
