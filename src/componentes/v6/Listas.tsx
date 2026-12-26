// Filas, pendiente principal, cuadrícula, pasos y avisos.
import type { ReactNode } from 'react';
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Dibujo } from './Dibujo';
import type { NombreDibujo } from './dibujos';
import { Icono } from './Icono';
import { useEspacioJusto } from './useEspacioJusto';

const c = v6.colores;

export type TonoV6 = 'rojo' | 'verde' | 'azul' | 'apoyo';

export const COLOR_TONO: Record<TonoV6, string> = { rojo: c.rojo, verde: c.verde, azul: c.azul, apoyo: c.apoyo };

interface PropsFila {
  titulo: string;
  detalle?: string;
  /** El color del detalle. Siempre acompaña palabras («Hay 1 urgente»). */
  tono?: TonoV6;
  /** Un objeto de la app. */
  dibujo?: NombreDibujo;
  /** O una imagen propia (un `Lugar`). */
  imagen?: ReactNode;
  /** A la derecha del título, en su misma línea (una cifra). */
  valor?: string;
  /** El color de la cifra. También va dicho en palabras. */
  tonoValor?: TonoV6;
  onPress?: () => void;
  accessibilityLabel?: string;
  /** Debajo del texto (una barra de proporción). */
  children?: ReactNode;
  /** Si la fila filtra lo de arriba: si es la que está puesta. */
  elegida?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Imagen, nombre y un dato. Si falta la imagen, el texto no cambia de sangría dentro de la lista. */
export function Fila({
  titulo,
  detalle,
  tono = 'apoyo',
  dibujo,
  imagen,
  valor,
  tonoValor,
  onPress,
  accessibilityLabel,
  children,
  elegida,
  style,
  testID,
}: PropsFila) {
  const contenido = (
    <>
      {imagen ?? (dibujo ? <Dibujo nombre={dibujo} /> : null)}
      <View style={estilos.textos}>
        <View style={estilos.linea}>
          <Text style={estilos.tituloFila}>{titulo}</Text>
          {valor ? (
            <Text numberOfLines={1} style={[estilos.valor, tonoValor && { color: COLOR_TONO[tonoValor] }]}>
              {valor}
            </Text>
          ) : null}
        </View>
        {detalle ? (
          <Text
            style={[
              estilos.detalle,
              { color: COLOR_TONO[tono] },
              tono !== 'apoyo' && estilos.detalleFuerte,
            ]}
          >
            {detalle}
          </Text>
        ) : null}
        {children}
      </View>
    </>
  );
  const etiqueta = accessibilityLabel ?? [titulo, valor, detalle].filter(Boolean).join(', ');
  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={etiqueta} style={[estilos.fila, style]}>
        {contenido}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={elegida === undefined ? undefined : { selected: elegida }}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.fila,
        elegida && estilos.filaElegida,
        pressed && estilos.presionada,
        style,
      ]}
    >
      {contenido}
    </Pressable>
  );
}

interface PropsPendiente {
  titulo: string;
  detalle?: string;
  imagen?: ReactNode;
  /** El botón principal de la pantalla. */
  children: ReactNode;
  testID?: string;
}

/** Lo primero que toca hacer. Una sola vez por pantalla. */
export function PendientePrincipal({ titulo, detalle, imagen, children, testID }: PropsPendiente) {
  return (
    <View testID={testID} style={estilos.pendiente}>
      <View style={estilos.cabezaPendiente}>
        <View style={estilos.textos}>
          <Text style={estilos.tituloPendiente}>{titulo}</Text>
          {detalle ? <Text style={estilos.detallePendiente}>{detalle}</Text> : null}
        </View>
        {imagen}
      </View>
      {children}
    </View>
  );
}

/** Lugares u objetos para escoger, de a `columnas` por fila. Cada hijo es un `Celda`. */
export function Cuadricula({ children, columnas = 2 }: { children: ReactNode[]; columnas?: 2 | 3 }) {
  const porFila = useEspacioJusto() ? 2 : columnas;
  return (
    <View style={estilos.cuadricula}>
      {children.map((hijo, i) => (
        <View key={i} style={{ width: `${100 / porFila}%`, paddingHorizontal: 6 }}>
          {hijo}
        </View>
      ))}
    </View>
  );
}

interface PropsCelda {
  titulo: string;
  detalle?: string;
  tono?: TonoV6;
  dibujo?: NombreDibujo;
  /** O una imagen propia (un `Lugar`), de 118 de alto. */
  imagen?: ReactNode;
  /** El nombre al centro, debajo de la figura (de a tres). */
  centrada?: boolean;
  /** Si se escoge entre varias; sin él, la celda es un botón que abre algo. */
  elegida?: boolean;
  onPress: () => void;
  deshabilitada?: boolean;
  accessibilityLabel?: string;
  /** Una segunda palabra debajo («Debe 3 meses»). */
  senal?: { texto: string; tono: TonoV6 };
  testID?: string;
}

/** El objeto es el botón; el texto va debajo. */
export function Celda({
  titulo,
  detalle,
  tono = 'apoyo',
  dibujo,
  imagen,
  elegida,
  centrada = false,
  onPress,
  deshabilitada = false,
  accessibilityLabel,
  senal,
  testID,
}: PropsCelda) {
  const seElige = elegida !== undefined;
  return (
    <Pressable
      testID={testID}
      accessibilityRole={seElige ? 'radio' : 'button'}
      accessibilityLabel={
        accessibilityLabel ?? [titulo, detalle, senal?.texto].filter(Boolean).join(', ')
      }
      accessibilityState={
        seElige || deshabilitada
          ? { ...(seElige ? { checked: elegida } : null), disabled: deshabilitada }
          : undefined
      }
      disabled={deshabilitada}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.celda,
        pressed && estilos.presionada,
        deshabilitada && estilos.apagado,
      ]}
    >
      <View
        style={[
          estilos.cajaCelda,
          elegida && estilos.celdaElegida,
        ]}
      >
        {imagen ?? (dibujo ? <Dibujo nombre={dibujo} tamano={112} alto={108} /> : null)}
      </View>
      <Text style={[estilos.tituloCelda, centrada && estilos.centrada]}>{titulo}</Text>
      {detalle ? (
        <Text
          style={[
            estilos.detalle,
            { color: COLOR_TONO[tono] },
            tono !== 'apoyo' && estilos.detalleFuerte,
          ]}
        >
          {detalle}
        </Text>
      ) : null}
      {senal ? (
        <Text style={[estilos.detalle, estilos.detalleFuerte, { color: COLOR_TONO[senal.tono] }]}>
          {senal.texto}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** «Agregar unidad»: el último puesto de la cuadrícula, con borde punteado y un más. */
export function CeldaAgregar({
  titulo,
  onPress,
  testID,
}: {
  titulo: string;
  onPress: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={titulo}
      onPress={onPress}
      style={({ pressed }) => [estilos.celda, pressed && estilos.presionada]}
    >
      <View style={[estilos.cajaCelda, estilos.cajaAgregar]}>
        <Icono nombre="mas" tamano={34} />
      </View>
      <Text style={estilos.tituloCelda}>{titulo}</Text>
    </Pressable>
  );
}

export interface PasoV6 {
  dibujo: NombreDibujo;
  /** Cuándo («Hoy», «Primero»). */
  cuando: string;
  que: string;
  /** Todavía no llega. */
  apagado?: boolean;
}

/** Lo que pasa en orden: «Qué va a pasar», «Cómo va». Con `sueltos`, datos sin orden: sin camino entre ellos. */
export function Pasos({
  pasos,
  sueltos = false,
}: {
  pasos: readonly PasoV6[];
  sueltos?: boolean;
}) {
  return (
    <View>
      {pasos.map((p, i) => (
        <View
          key={`${p.cuando}-${p.que}`}
          accessible
          accessibilityLabel={`${p.cuando}: ${p.que}`}
          style={[estilos.paso, p.apagado && estilos.apagado]}
        >
          <View style={estilos.columnaPaso}>
            <Dibujo nombre={p.dibujo} />
            {!sueltos && i < pasos.length - 1 ? <View style={estilos.camino} /> : null}
          </View>
          <View style={[estilos.textos, estilos.textosPaso]}>
            <Text style={estilos.cuando}>{p.cuando}</Text>
            <Text style={estilos.que}>{p.que}</Text>
          </View>
        </View>
      ))}
    </View>
  );
}

interface PropsAviso {
  dibujo: NombreDibujo;
  titulo?: string;
  texto?: string;
  /** Sin tono solo informa, sin color. `rojo` y `ambar` son una advertencia: franja de lado a lado. */
  tono?: 'rojo' | 'ambar';
  children?: ReactNode;
  testID?: string;
}

export function AvisoV6({ dibujo, titulo, texto, tono, children, testID }: PropsAviso) {
  return (
    <View
      testID={testID}
      style={[
        estilos.aviso,
        tono && estilos.franja,
        tono && { backgroundColor: tono === 'rojo' ? c.rojoSuave : c.ambarSuave },
      ]}
    >
      <Dibujo nombre={dibujo} tamano={62} alto={56} />
      <View style={estilos.textos}>
        {titulo ? <Text style={estilos.tituloAviso}>{titulo}</Text> : null}
        {texto ? <Text style={estilos.textoAviso}>{texto}</Text> : null}
        {children}
      </View>
    </View>
  );
}

/** Un dato con su nombre encima. */
export function Dato({ nombre, valor, testID }: { nombre: string; valor: string; testID?: string }) {
  return (
    <View testID={testID} accessible accessibilityLabel={`${nombre}: ${valor}`} style={estilos.dato}>
      <Text style={[estilos.detalle, { color: c.apoyo }]}>{nombre}</Text>
      <Text style={estilos.valorDato}>{valor}</Text>
    </View>
  );
}

/** Una palabra de estado sobre blanco («Debe 3 meses»). */
export function Etiqueta({
  texto,
  tono,
  sobreGris = false,
}: {
  texto: string;
  tono?: TonoV6;
  sobreGris?: boolean;
}) {
  return (
    <View style={[estilos.etiqueta, sobreGris && { backgroundColor: c.relleno }]}>
      <Text style={[estilos.textoEtiqueta, { color: tono ? COLOR_TONO[tono] : c.tinta }]}>{texto}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  presionada: { opacity: 0.6 },
  apagado: { opacity: 0.55 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: v6.medidas.fila,
    paddingVertical: 6,
  },
  filaElegida: {
    marginHorizontal: -10,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: c.relleno,
  },
  linea: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: 10 },
  tituloFila: { ...tipografiaV6.fila, flexShrink: 1, color: c.tinta },
  valor: { ...tipografiaV6.fila, fontVariant: ['tabular-nums'], color: c.tinta },
  detalle: { ...tipografiaV6.apoyo },
  detalleFuerte: { fontFamily: tipografiaV6.fila.fontFamily },
  pendiente: { gap: 14 },
  cabezaPendiente: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  tituloPendiente: { ...tipografiaV6.pendiente, color: c.tinta },
  detallePendiente: { ...tipografiaV6.bajada, color: c.apoyo },
  cuadricula: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 18 },
  celda: { gap: 2 },
  cajaCelda: {
    height: 118,
    marginBottom: 6,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  cajaAgregar: { borderWidth: 2, borderStyle: 'dashed', borderColor: c.bordeControl },
  celdaElegida: { borderWidth: 3, borderColor: c.tinta, backgroundColor: c.ambarSuave },
  centrada: { textAlign: 'center' },
  tituloCelda: { ...tipografiaV6.fila, fontSize: 18, lineHeight: 22, color: c.tinta },
  paso: { flexDirection: 'row', gap: 16 },
  columnaPaso: { alignItems: 'center' },
  camino: { width: 4, flexGrow: 1, minHeight: 18, borderRadius: 2, backgroundColor: c.gris },
  textosPaso: { minHeight: 62, justifyContent: 'center', marginBottom: 18, flexGrow: 1 },
  cuando: { ...tipografiaV6.apoyo, color: c.apoyo },
  que: { ...tipografiaV6.fila, fontSize: 20, color: c.tinta },
  aviso: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  franja: {
    marginHorizontal: -v6.medidas.margen,
    paddingHorizontal: v6.medidas.margen,
    paddingVertical: 16,
  },
  tituloAviso: { ...tipografiaV6.etiqueta, fontSize: 18, lineHeight: 23, color: c.tinta },
  textoAviso: { ...tipografiaV6.bajada, color: c.tinta },
  dato: { paddingVertical: 9, gap: 1 },
  valorDato: { ...tipografiaV6.dato, color: c.tinta },
  etiqueta: { alignSelf: 'flex-start', borderRadius: 9, paddingHorizontal: 9, paddingVertical: 3, backgroundColor: c.fondo },
  textoEtiqueta: { ...tipografiaV6.etiqueta, fontSize: 16, lineHeight: 21 },
});
