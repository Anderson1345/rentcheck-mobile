// Escoger: barra (opciones cortas en una fila), opciones sueltas, lista con círculo, interruptor y casilla.
import type { ReactNode } from 'react';
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ViewStyle,
} from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { cabenEnBarra, cabenLasPalabras } from './cabenEnBarra';
import { usePrimeraOpcion } from './foco';
import { Icono } from './Icono';
import { useEspacioJusto } from './useEspacioJusto';

const c = v6.colores;

export interface OpcionBarra<C extends string> {
  clave: C;
  etiqueta: string;
  /** Si el texto visible lleva símbolos («Por revisar · 2»), lo que se lee en voz alta. */
  etiquetaAccesible?: string;
}

interface PropsBarra<C extends string> {
  opciones: readonly OpcionBarra<C>[];
  /** null: todavía no hay ninguna (una pregunta sin responder). */
  activa: C | null;
  onCambiar: (clave: C) => void;
  /** `tab`: cambia lo que se ve. `radio`: elige un valor. */
  rol?: 'tab' | 'radio';
  /** Qué se está eligiendo («Ver pagos»). */
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Opciones cortas en una sola fila. Si alguna no cabe, se vuelven opciones sueltas: nunca se parte una palabra. */
export function BarraOpciones<C extends string>({
  opciones,
  activa,
  onCambiar,
  rol = 'tab',
  accessibilityLabel,
  style,
  testID = 'segmento',
}: PropsBarra<C>) {
  const { width, fontScale } = useWindowDimensions();
  const primera = usePrimeraOpcion();
  const enFila = cabenEnBarra(
    opciones.map((o) => o.etiqueta),
    width - v6.medidas.margen * 2,
    fontScale,
  );
  return (
    <View
      testID={testID}
      accessibilityRole={rol === 'tab' ? 'tablist' : 'radiogroup'}
      accessibilityLabel={accessibilityLabel}
      style={[enFila ? estilos.barra : estilos.sueltas, style]}
    >
      {opciones.map((opcion, i) => {
        const elegida = opcion.clave === activa;
        return (
          <Pressable
            key={opcion.clave}
            ref={i === 0 ? primera : undefined}
            testID={`${testID}-${opcion.clave}`}
            accessibilityRole={rol}
            accessibilityLabel={opcion.etiquetaAccesible ?? opcion.etiqueta}
            accessibilityState={rol === 'tab' ? { selected: elegida } : { checked: elegida }}
            onPress={() => onCambiar(opcion.clave)}
            style={
              enFila
                ? [estilos.parte, elegida && estilos.parteElegida]
                : [estilos.suelta, elegida && estilos.sueltaElegida]
            }
          >
            <Text
              numberOfLines={enFila ? 1 : undefined}
              style={[
                estilos.textoParte,
                elegida && { color: enFila ? c.tinta : c.sobreTinta },
              ]}
            >
              {opcion.etiqueta}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Con los 8 de separación, lo que ocupa cada una para que quepan justas en la fila. */
const BASE_COLUMNA = { 1: '100%', 2: '45%', 3: '30%', 4: '21%' } as const;

interface PropsOpciones<C extends string> {
  opciones: readonly {
    clave: C;
    etiqueta: string;
    detalle?: string;
    /** Lo que se lee en voz alta cuando la etiqueta sola no alcanza («Día 5»). */
    etiquetaAccesible?: string;
  }[];
  elegida: C | null;
  onElegir: (clave: C) => void;
  /** Qué se está eligiendo («¿Cuánto tiempo más?»). */
  accessibilityLabel: string;
  /** Cuántas por fila: dos si llevan explicación, tres o cuatro si son cortas. */
  columnas?: 2 | 3 | 4;
  testID?: string;
}

/** Pocas opciones, de a dos por fila si no se dice otra cosa; cada una puede explicarse en una segunda línea. */
export function Opciones<C extends string>({
  opciones,
  elegida,
  onElegir,
  accessibilityLabel,
  columnas = 2,
  testID = 'opciones',
}: PropsOpciones<C>) {
  const { width, fontScale } = useWindowDimensions();
  const primera = usePrimeraOpcion();
  const etiquetas = opciones.map((o) => o.etiqueta);
  /** ¿Cabe la palabra más larga con tantas por fila? Las angostas llevan menos relleno. */
  const cabenDeA = (n: 2 | 3 | 4) =>
    cabenLasPalabras(
      etiquetas,
      (width - v6.medidas.margen * 2 - 8 * (n - 1)) / n - (n > 2 ? 12 : 32),
      fontScale,
    );
  // Con la letra de siempre, al menos dos por fila; con la grande, una palabra larga pide su propia fila.
  const porFila =
    columnas > 2 && cabenDeA(columnas) ? columnas : fontScale <= 1 || cabenDeA(2) ? 2 : 1;
  return (
    <View
      testID={testID}
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={estilos.sueltas}
    >
      {opciones.map((o, i) => {
        const activa = o.clave === elegida;
        return (
          <Pressable
            key={o.clave}
            ref={i === 0 ? primera : undefined}
            testID={`${testID}-${o.clave}`}
            accessibilityRole="radio"
            accessibilityLabel={o.etiquetaAccesible ?? o.etiqueta}
            accessibilityHint={o.detalle}
            accessibilityState={{ checked: activa }}
            onPress={() => onElegir(o.clave)}
            style={[
              estilos.suelta,
              { flexBasis: BASE_COLUMNA[porFila] },
              porFila > 2 && estilos.angosta,
              activa && estilos.sueltaElegida,
            ]}
          >
            <Text style={[estilos.textoParte, activa && { color: c.sobreTinta }]}>{o.etiqueta}</Text>
            {o.detalle ? (
              <Text style={[estilos.detalleOpcion, activa && { color: c.sobreTinta }]}>
                {o.detalle}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

interface PropsRadio {
  titulo: string;
  detalle?: string;
  elegida: boolean;
  onElegir: () => void;
  deshabilitada?: boolean;
  accessibilityLabel?: string;
  /** Una imagen entre el círculo y el texto (la foto o el dibujo de una unidad). */
  imagen?: ReactNode;
  testID?: string;
}

/** Una opción de una lista: un solo círculo, el nombre y, si ayuda, una explicación. */
export function OpcionConCirculo({
  titulo,
  detalle,
  elegida,
  onElegir,
  deshabilitada = false,
  accessibilityLabel,
  imagen,
  testID,
}: PropsRadio) {
  const primera = usePrimeraOpcion();
  return (
    <Pressable
      ref={primera}
      testID={testID}
      accessibilityRole="radio"
      accessibilityLabel={accessibilityLabel ?? [titulo, detalle].filter(Boolean).join(', ')}
      accessibilityState={{ checked: elegida, disabled: deshabilitada }}
      disabled={deshabilitada}
      onPress={onElegir}
      style={[estilos.radio, elegida && estilos.radioElegido, deshabilitada && estilos.apagada]}
    >
      <View style={[estilos.circulo, elegida && estilos.circuloElegido]}>
        {elegida ? <View style={estilos.centro} /> : null}
      </View>
      {imagen}
      <View style={estilos.textos}>
        <Text style={estilos.tituloRadio}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
      </View>
    </Pressable>
  );
}

interface PropsSiNo {
  /** Un objeto a la izquierda (solo el interruptor). */
  imagen?: ReactNode;
  titulo: string;
  detalle?: string;
  valor: boolean;
  onCambiar: (valor: boolean) => void;
  deshabilitado?: boolean;
  accessibilityLabel?: string;
  testID?: string;
}

/** Encender o apagar algo que rige desde ya. */
export function Interruptor({
  imagen,
  titulo,
  detalle,
  valor,
  onCambiar,
  deshabilitado = false,
  accessibilityLabel,
  testID,
}: PropsSiNo) {
  const justo = useEspacioJusto();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={accessibilityLabel ?? titulo}
      accessibilityHint={detalle}
      accessibilityState={{ checked: valor, disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={() => onCambiar(!valor)}
      style={[estilos.interruptor, deshabilitado && estilos.apagada]}
    >
      {/* Con letra grande la figura cede su puesto: «comprobantes» no se parte. */}
      {justo ? null : imagen}
      <View style={estilos.textos}>
        <Text style={estilos.tituloRadio}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
      </View>
      <View style={[estilos.pista, valor && estilos.pistaEncendida]}>
        <View style={estilos.bola} />
      </View>
    </Pressable>
  );
}

/** «Entiendo lo que esto significa»: se marca antes de algo con efecto legal. */
export function Casilla({
  titulo,
  detalle,
  valor,
  onCambiar,
  deshabilitado = false,
  accessibilityLabel,
  testID,
}: PropsSiNo) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel ?? titulo}
      accessibilityHint={detalle}
      accessibilityState={{ checked: valor, disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={() => onCambiar(!valor)}
      style={[estilos.casilla, deshabilitado && estilos.apagada]}
    >
      <View style={[estilos.cuadro, valor && estilos.cuadroMarcado]}>
        {valor ? <Icono nombre="visto" color={c.sobreTinta} /> : null}
      </View>
      <View style={estilos.textos}>
        <Text style={estilos.tituloRadio}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  barra: { flexDirection: 'row', padding: 5, borderRadius: 29, backgroundColor: c.gris },
  parte: {
    flex: 1,
    minHeight: v6.medidas.areaTactil,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  parteElegida: { backgroundColor: c.fondo, boxShadow: '0 1px 5px rgba(15,26,23,0.22)' },
  sueltas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  suelta: {
    flexGrow: 1,
    minHeight: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: c.relleno,
  },
  angosta: { paddingHorizontal: 6 },
  detalleOpcion: { ...tipografiaV6.chica, textAlign: 'center', color: c.apoyo },
  sueltaElegida: { backgroundColor: c.tinta },
  textoParte: { ...tipografiaV6.etiqueta, textAlign: 'center', color: '#3C4743' },
  radio: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 15,
    // Entre una opción y la siguiente quedan 8 sin tocar.
    minHeight: 56,
    marginVertical: 4,
    paddingVertical: 8,
    paddingLeft: 10,
    paddingRight: 14,
    borderRadius: 18,
  },
  radioElegido: { backgroundColor: c.relleno },
  apagada: { opacity: 0.45 },
  circulo: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2.5,
    borderColor: c.bordeControl,
    backgroundColor: c.fondo,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circuloElegido: { borderWidth: 0, backgroundColor: c.tinta },
  centro: { width: 12, height: 12, borderRadius: 6, backgroundColor: c.ambar },
  textos: { flex: 1, minWidth: 0 },
  tituloRadio: { ...tipografiaV6.etiqueta, fontSize: 18, lineHeight: 23, color: c.tinta },
  detalle: { ...tipografiaV6.apoyo, color: c.apoyo },
  interruptor: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 64, paddingVertical: 6 },
  pista: {
    width: 58,
    height: 34,
    borderRadius: 17,
    padding: 4,
    alignItems: 'flex-start',
    backgroundColor: c.subrayado,
  },
  pistaEncendida: { alignItems: 'flex-end', backgroundColor: c.verde },
  bola: { width: 26, height: 26, borderRadius: 13, backgroundColor: c.fondo },
  casilla: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56, paddingVertical: 6 },
  cuadro: {
    width: 34,
    height: 34,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: c.bordeControl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cuadroMarcado: { backgroundColor: c.tinta, borderColor: c.tinta },
});
