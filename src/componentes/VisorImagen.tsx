import { Image } from 'expo-image';
import { type ReactNode, useRef, useState } from 'react';
import {
  type GestureResponderEvent,
  Modal,
  Pressable,
  StyleSheet,
  type StyleProp,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tipografiaV6, v6 } from '../tema';
import {
  alMover,
  alSoltar,
  alTocar,
  ESCALA_MAXIMA,
  ESCALA_MINIMA,
  type EstadoZoom,
  estadoInicial,
  limitarDesplazamiento,
  type Toque,
} from '../utilidades/zoomImagen';
import { Pildora } from './v6/Acciones';
import { useReducirMovimiento } from './v6/useReducirMovimiento';

interface PropsVisor {
  visible: boolean;
  /** Imagen a mostrar; sin ella no se dibuja nada. */
  uri: string | null;
  /** Lo que lee el lector de pantalla ("Comprobante del pago"). */
  descripcion: string;
  onCerrar: () => void;
  /** La imagen no cargó (lo habitual: la URL firmada venció): quien la pidió puede renovarla. */
  onError?: () => void;
  /** Con ella aparece «Descargar» arriba: quien la usa pide el archivo de nuevo y lo comparte. */
  onDescargar?: () => void;
  descargando?: boolean;
  /** Un aviso sobre la imagen («No pudimos descargar…»). */
  aviso?: string | null;
  /** Documentos sensibles (comprobantes, cédulas): 'memory' no guarda la imagen en disco. */
  cachePolicy?: 'memory' | 'memory-disk';
}

function aToques(evento: GestureResponderEvent): Toque[] {
  return evento.nativeEvent.touches.map((t) => ({ x: t.pageX, y: t.pageY }));
}
const marcaDeTiempo = (evento: GestureResponderEvent) => evento.nativeEvent.timestamp || Date.now();

/** Cuánto acercan o alejan los botones + y −: los gestos no son la única manera (WCAG 2.5.1). */
const PASO_ZOOM = 0.5;
/** Por debajo de esto, un zoom de botones vuelve a 1× (igual que al soltar un pellizco). */
const ESCALA_DESPRECIABLE = 1.05;

/** "2.5" para 2,5×; "2" para 2×. */
const textoDeZoom = (escala: number) => `Zoom ${Number(escala.toFixed(1))}×`;

/**
 * Visor de imágenes a pantalla completa (R1): pellizco para acercar, doble toque para acercar o volver,
 * arrastrar para moverse con zoom, y arrastrar hacia abajo (sin zoom) o tocar "Cerrar" para salir. Solo usa
 * eventos táctiles de React Native y expo-image: funciona en Expo Go. La lógica del zoom está en
 * utilidades/zoomImagen.ts.
 *
 * La URL firmada no se guarda aquí: quien lo usa la pasa en `uri` mientras está abierto.
 */
export function VisorImagen({ visible, ...contenido }: PropsVisor) {
  const reducir = useReducirMovimiento();
  return (
    <Modal visible={visible} animationType={reducir ? 'none' : 'fade'} onRequestClose={contenido.onCerrar}>
      {/* El contenido (y su zoom) solo existe mientras está abierto: cada apertura empieza en 1×. */}
      {visible ? <ContenidoVisor {...contenido} /> : null}
    </Modal>
  );
}

function ContenidoVisor({
  uri,
  descripcion,
  onCerrar,
  onError,
  onDescargar,
  descargando = false,
  aviso = null,
  cachePolicy = 'memory',
}: Omit<PropsVisor, 'visible'>) {
  const { top, bottom } = useSafeAreaInsets();
  const caja = useWindowDimensions();
  // La referencia es la fuente de verdad (los eventos llegan muy seguidos); el estado solo dibuja.
  const estadoRef = useRef<EstadoZoom>(estadoInicial);
  const [estado, setEstado] = useState<EstadoZoom>(estadoInicial);

  function fijar(siguiente: EstadoZoom) {
    estadoRef.current = siguiente;
    setEstado(siguiente);
  }

  const medidas = { ancho: caja.width, alto: caja.height };

  /** Acerca (+) o aleja (−) un paso, con un solo toque y sin gestos. El desplazamiento se mantiene dentro. */
  function cambiarZoom(paso: number) {
    const actual = estadoRef.current;
    const pedida = Math.round((actual.escala + paso) * 10) / 10;
    const escala = Math.min(ESCALA_MAXIMA, Math.max(ESCALA_MINIMA, pedida));
    if (escala < ESCALA_DESPRECIABLE) {
      fijar({ ...actual, escala: ESCALA_MINIMA, x: 0, y: 0, cierreDy: 0, gesto: null });
      return;
    }
    fijar({
      ...actual,
      escala,
      ...limitarDesplazamiento(actual.x, actual.y, escala, medidas),
      cierreDy: 0,
      gesto: null,
    });
  }
  const enMinimo = estado.escala <= ESCALA_MINIMA;
  const enMaximo = estado.escala >= ESCALA_MAXIMA;

  return (
    <View
      style={[
        estilos.fondo,
        { paddingTop: top + 12, paddingBottom: bottom + 16 },
      ]}
    >
      <View style={estilos.barra}>
        <Pildora titulo="Cerrar" icono="atras" sobreColor onPress={onCerrar} />
        {onDescargar && uri ? (
          <Pildora
            titulo={descargando ? 'Descargando…' : 'Descargar'}
            sobreColor
            deshabilitado={descargando}
            onPress={onDescargar}
          />
        ) : null}
      </View>
      {aviso ? (
        <Text accessibilityRole="alert" style={estilos.aviso}>
          {aviso}
        </Text>
      ) : null}
      <View
        testID="visor-gestos"
        accessibilityValue={{ text: textoDeZoom(estado.escala) }}
        style={estilos.gestos}
        onTouchStart={(e) => fijar(alTocar(estadoRef.current, aToques(e), marcaDeTiempo(e)))}
        onTouchMove={(e) => fijar(alMover(estadoRef.current, aToques(e), medidas))}
        onTouchEnd={(e) => {
          const { estado: siguiente, cerrar } = alSoltar(
            estadoRef.current,
            aToques(e),
            marcaDeTiempo(e),
            medidas,
          );
          fijar(siguiente);
          if (cerrar) onCerrar();
        }}
        onTouchCancel={() => fijar({ ...estadoRef.current, gesto: null, cierreDy: 0 })}
      >
        {uri ? (
          <Image
            source={{ uri }}
            contentFit="contain"
            cachePolicy={cachePolicy}
            accessibilityLabel={descripcion}
            accessible
            onError={onError}
            style={[
              estilos.imagen,
              {
                opacity: 1 - Math.min(estado.cierreDy / 400, 0.6),
                transform: [
                  { translateX: estado.x },
                  { translateY: estado.y + estado.cierreDy },
                  { scale: estado.escala },
                ],
              },
            ]}
          />
        ) : null}
      </View>
      {uri ? (
        <View style={estilos.zoom}>
          <BotonZoom
            testID="visor-alejar"
            signo="−"
            etiqueta="Alejar"
            deshabilitado={enMinimo}
            onPress={() => cambiarZoom(-PASO_ZOOM)}
          />
          <BotonZoom
            testID="visor-acercar"
            signo="+"
            etiqueta="Acercar"
            deshabilitado={enMaximo}
            onPress={() => cambiarZoom(PASO_ZOOM)}
          />
        </View>
      ) : null}
    </View>
  );
}

function BotonZoom({
  signo,
  etiqueta,
  deshabilitado,
  onPress,
  testID,
}: {
  signo: string;
  etiqueta: string;
  deshabilitado: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={onPress}
      style={[estilos.botonZoom, deshabilitado && estilos.botonZoomApagado]}
    >
      <Text style={estilos.signoZoom}>{signo}</Text>
    </Pressable>
  );
}

interface PropsAmpliable {
  uri: string | null;
  descripcion: string;
  /** La miniatura (o lo que se toca para ampliar). */
  children: ReactNode;
  onError?: () => void;
  cachePolicy?: 'memory' | 'memory-disk';
  /** Estilo del área tocable (p. ej. ancho completo). */
  style?: StyleProp<ViewStyle>;
}

/**
 * Envuelve una imagen: tocarla la abre en el visor. Sin `uri` (no hay foto) deja el contenido tal cual,
 * sin botón y sin ventana.
 */
export function ImagenAmpliable({
  uri,
  descripcion,
  children,
  onError,
  cachePolicy,
  style,
}: PropsAmpliable) {
  const [abierta, setAbierta] = useState(false);
  if (!uri) return <>{children}</>;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Ampliar ${descripcion}`}
        onPress={() => setAbierta(true)}
        style={style}
      >
        {children}
      </Pressable>
      <VisorImagen
        visible={abierta}
        uri={uri}
        descripcion={descripcion}
        onCerrar={() => setAbierta(false)}
        onError={onError}
        cachePolicy={cachePolicy}
      />
    </>
  );
}

const estilos = StyleSheet.create({
  fondo: {
    flex: 1,
    backgroundColor: v6.colores.tinta,
    paddingHorizontal: 16,
    gap: 16,
  },
  barra: { flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  aviso: { ...tipografiaV6.etiqueta, textAlign: 'center', color: v6.colores.sobreTinta },
  gestos: { flex: 1, overflow: 'hidden' },
  zoom: { flexDirection: 'row', justifyContent: 'center', gap: 16 },
  botonZoom: {
    width: 56,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: v6.colores.sobreTinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  botonZoomApagado: { opacity: 0.35 },
  signoZoom: { fontSize: 26, lineHeight: 30, color: v6.colores.sobreTinta },
  imagen: { flex: 1, width: '100%' },
});
